import { http, HttpResponse, type HttpHandler } from 'msw';
import type { components } from '../api/generated/monolith';

type Schemas = components['schemas'];
type WorkspaceResource = Schemas['WorkspaceResource'];
type MemberResource = Schemas['MemberResource'];
type TaskResource = Schemas['TaskResource'];
type TaskStatus = Schemas['TaskStatus'];

const jsonapi = { version: '1.1' };
const notFound = { jsonapi, errors: [{ status: '404', detail: 'Not Found.' }] };

export function workspaceOf(number: number, name: string): WorkspaceResource {
  const id = `0195f2f7-1f0a-7db2-b6f6-${String(number).padStart(12, '0')}`;
  return {
    type: 'workspaces',
    id,
    attributes: {
      name,
      role: 'owner',
      permissions: ['view', 'manage_workspace', 'work_on_tasks', 'delete_tasks'],
      created_at: '2026-12-01T09:00:00+00:00',
    },
    links: { self: `/api/v1/workspaces/${id}`, members: `/api/v1/workspaces/${id}/members` },
  };
}

export const harborStudio = workspaceOf(1, 'Harbor Studio');
export const personal = workspaceOf(2, 'Personal');

export function memberOf(workspaceId: string, userId: string, name?: string): MemberResource {
  return {
    type: 'workspace_members',
    id: `1${userId}`,
    attributes: {
      ...(name !== undefined && { name }),
      role: 'member',
      joined_at: '2026-12-01T09:00:00+00:00',
    },
    relationships: {
      user: { data: { type: 'users', id: userId } },
      workspace: { data: { type: 'workspaces', id: workspaceId } },
    },
    links: { self: `/api/v1/workspaces/${workspaceId}/members/${userId}` },
  };
}

type TaskFacts = {
  title: string;
  status?: TaskStatus;
  description?: string;
  dueDate?: string;
  assigneeId?: string;
  blockReason?: string;
  cancellationReason?: string;
  workspaceId?: string;
};

let lastTask = 0;

export function taskOf(facts: TaskFacts): TaskResource {
  lastTask += 1;
  const id = `01a2b71b-2049-75e8-b876-${String(lastTask).padStart(12, '0')}`;
  return {
    type: 'tasks',
    id,
    attributes: {
      title: facts.title,
      description: facts.description ?? null,
      status: facts.status ?? 'todo',
      cancellation_reason: facts.cancellationReason ?? null,
      block_reason: facts.blockReason ?? null,
      due_date: facts.dueDate ?? null,
      created_at: '2026-12-01T09:00:00+00:00',
      updated_at: '2026-12-01T09:00:00+00:00',
    },
    relationships: {
      workspace: { data: { type: 'workspaces', id: facts.workspaceId ?? harborStudio.id } },
      creator: { data: { type: 'users', id: '7' } },
      assignee: {
        data: facts.assigneeId === undefined ? null : { type: 'users', id: facts.assigneeId },
      },
    },
    links: { self: `/api/v1/tasks/${id}` },
  };
}

/** What the monolith keeps about workspaces, and how it answers about them. */
export class PlayedWorkspaces {
  workspaces = [harborStudio, personal];
  members = [
    memberOf(harborStudio.id, '7', 'Marta Müller'),
    memberOf(harborStudio.id, '8', 'Jonas Weiß'),
  ];
  tasks: TaskResource[] = [];
  answers: 'served' | 'unavailable' = 'served';
  membersAnswer: 'served' | 'unavailable' = 'served';
  taskAnswer: 'served' | 'unavailable' = 'served';
  /** The status whose tasks are answered with a failure. */
  failingStatus: TaskStatus | undefined;
  /** Lists of tasks and a single task are answered once this is settled. */
  tasksHeldUntil: Promise<void> = Promise.resolve();
  readonly taskLists: string[] = [];
}

const unavailable = () => new HttpResponse('<html>502 Bad Gateway</html>', { status: 502 });

export function workspaceHandlers(
  played: PlayedWorkspaces,
  api: (path: string) => string,
  refuseSignedOut: () => Response | undefined,
): HttpHandler[] {
  const refused = () =>
    refuseSignedOut() ?? (played.answers === 'unavailable' ? unavailable() : undefined);
  const isMember = (id: unknown) => played.workspaces.some((workspace) => workspace.id === id);

  return [
    http.get(api('/workspaces'), () => {
      const body: Schemas['WorkspaceCollectionResponseSchema'] = {
        jsonapi,
        links: { self: '/api/v1/workspaces' },
        data: played.workspaces,
      };
      return refused() ?? HttpResponse.json(body);
    }),
    http.get(api('/workspaces/:id/members'), ({ params }) => {
      if (played.membersAnswer === 'unavailable') {
        return unavailable();
      }
      const data = played.members.filter(
        ({ relationships }) => relationships.workspace.data.id === params['id'],
      );
      const body: Schemas['MemberCollectionResponseSchema'] = {
        jsonapi,
        links: { self: `/api/v1/workspaces/${String(params['id'])}/members` },
        data,
      };
      return (
        refused() ??
        (isMember(params['id'])
          ? HttpResponse.json(body)
          : HttpResponse.json(notFound, { status: 404 }))
      );
    }),
    http.get(api('/workspaces/:id/tasks'), async ({ params, request }) => {
      const query = new URL(request.url).searchParams;
      played.taskLists.push(decodeURIComponent(new URL(request.url).search));
      await played.tasksHeldUntil;
      const answer = refused();
      if (answer !== undefined) {
        return answer;
      }
      if (query.get('filter[status]') === played.failingStatus) {
        return unavailable();
      }
      if (!isMember(params['id'])) {
        return HttpResponse.json(notFound, { status: 404 });
      }
      const found = played.tasks
        .filter(({ relationships }) => relationships.workspace.data.id === params['id'])
        .filter((task) => matches(task, query));
      const direction = query.get('direction') === 'asc' ? 1 : -1;
      const sorted = found.toSorted((one, other) => {
        if (query.get('sort') === 'due_date') {
          return direction * compareDueDates(one, other);
        }
        return direction * one.id.localeCompare(other.id);
      });
      const number = Number(query.get('page[number]') ?? 1);
      const size = Number(query.get('page[size]') ?? 20);
      const last = Math.max(1, Math.ceil(sorted.length / size));
      const self = `/api/v1/workspaces/${String(params['id'])}/tasks`;
      const body: Schemas['TaskCollectionResponseSchema'] = {
        jsonapi,
        links: { first: self, last: self, prev: null, next: null },
        data: sorted.slice((number - 1) * size, number * size),
        meta: { page: { current: number, size, total: sorted.length, last } },
      };
      return HttpResponse.json(body);
    }),
    http.get(api('/tasks/:id'), async ({ params }) => {
      await played.tasksHeldUntil;
      const answer = refused();
      if (answer !== undefined) {
        return answer;
      }
      if (played.taskAnswer === 'unavailable') {
        return unavailable();
      }
      const data = played.tasks.find(({ id }) => id === params['id']);
      if (data === undefined || !isMember(data.relationships.workspace.data.id)) {
        return HttpResponse.json(notFound, { status: 404 });
      }
      const body: Schemas['TaskResponseSchema'] = { jsonapi, data };
      return HttpResponse.json(body);
    }),
  ];
}

/** Dates in order and no date last, as PostgreSQL puts them. */
function compareDueDates(one: TaskResource, other: TaskResource): number {
  const last = '9999-12-31';
  return (one.attributes.due_date ?? last).localeCompare(other.attributes.due_date ?? last);
}

/** A search finds whole words, as the monolith's does, though without its word stems. */
function matches({ attributes, relationships }: TaskResource, query: URLSearchParams): boolean {
  const status = query.get('filter[status]');
  const assignee = query.get('filter[assignee]');
  const words = (query.get('filter[search]') ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${attributes.title} ${attributes.description ?? ''}`.toLowerCase().split(/\W+/);
  const assigneeId = relationships.assignee.data?.id;
  if (status !== null && attributes.status !== status) {
    return false;
  }
  if (assignee === 'none' && assigneeId !== undefined) {
    return false;
  }
  if (assignee !== null && assignee !== 'none') {
    const wanted = assignee === 'me' ? '7' : assignee;
    if (assigneeId !== wanted) {
      return false;
    }
  }
  return words.every((word) => text.includes(word));
}

import {
  http,
  HttpResponse,
  type DefaultBodyType,
  type HttpHandler,
  type PathParams,
  type StrictRequest,
} from 'msw';
import type { components } from '../api/generated/monolith';
import { managesWorkspace, MARTA, refusal, unavailable } from './played-answers';
import {
  invitationHandlers,
  type InvitationResource,
  type SendingRefusal,
} from './played-invitations';

type Schemas = components['schemas'];
type WorkspaceResource = Schemas['WorkspaceResource'];
type MemberResource = Schemas['MemberResource'];
type TaskResource = Schemas['TaskResource'];
type TaskStatus = Schemas['TaskStatus'];
type Invalid = components['responses']['ValidationError']['content']['application/vnd.api+json'];
type AuditLogEntry = Schemas['TaskAuditLogEntrySchema'];
type AttributeChanges = AuditLogEntry['attributes']['attribute_changes'];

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
      permissions: ['view', 'manage_workspace', 'work_on_tasks', 'delete_tasks', 'host_meetings'],
      created_at: '2026-12-01T09:00:00+00:00',
    },
    links: { self: `/api/v1/workspaces/${id}`, members: `/api/v1/workspaces/${id}/members` },
  };
}

export const harborStudio = workspaceOf(1, 'Harbor Studio');
export const personal = workspaceOf(2, 'Personal');

export function memberOf(
  workspaceId: string,
  userId: string,
  name?: string,
  role: Schemas['WorkspaceRole'] = 'member',
): MemberResource {
  return {
    type: 'workspace_members',
    id: `1${userId}`,
    attributes: {
      ...(name !== undefined && { name }),
      role,
      joined_at: '2026-12-01T09:00:00+00:00',
    },
    relationships: {
      user: { data: { type: 'users', id: userId } },
      workspace: { data: { type: 'workspaces', id: workspaceId } },
    },
    links: { self: `/api/v1/workspaces/${workspaceId}/members/${userId}` },
  };
}

/** What the monolith shows of the email to an owner, and to everyone their own. */
const EMAILS: Record<string, string> = { '7': 'marta@example.com', '8': 'jonas@example.com' };

let lastEntry = 0;

/** An entry of a task's audit log, as the monolith writes it: by Marta, unless said otherwise. */
export function entryOf(
  taskId: string,
  {
    action = 'updated',
    changes = null,
    actorId = MARTA,
    at = '2026-12-20T10:00:00+00:00',
  }: {
    action?: AuditLogEntry['attributes']['action'];
    changes?: AttributeChanges;
    actorId?: string | null;
    at?: string;
  },
): AuditLogEntry {
  lastEntry += 1;
  return {
    type: 'audit_logs',
    id: String(lastEntry),
    attributes: {
      action,
      message: `${action} task`,
      attribute_changes: changes,
      metadata: null,
      created_at: at,
    },
    relationships: {
      user: { data: actorId === null ? null : { type: 'users', id: actorId } },
      entity: { data: { type: 'tasks', id: taskId } },
    },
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
  origin?: TaskResource['attributes']['origin'];
};

let lastTask = 0;

type Links = TaskResource['links'];
type Transition = Exclude<keyof Links, 'self'>;

const TRANSITIONS: Record<Transition, { from: TaskStatus[]; to: TaskStatus }> = {
  start: { from: ['todo'], to: 'in_progress' },
  submit_for_review: { from: ['in_progress'], to: 'in_review' },
  complete: { from: ['in_review'], to: 'completed' },
  request_changes: { from: ['in_review'], to: 'in_progress' },
  block: { from: ['in_progress'], to: 'blocked' },
  unblock: { from: ['blocked'], to: 'in_progress' },
  cancel: { from: ['todo', 'in_progress', 'blocked', 'in_review'], to: 'cancelled' },
};

function linksOf(id: string, status: TaskStatus): Links {
  const self = `/api/v1/tasks/${id}`;
  const link = (name: Transition) =>
    TRANSITIONS[name].from.includes(status) && {
      [name]: `${self}/${name.replaceAll('_', '-')}`,
    };
  return {
    self,
    ...link('start'),
    ...link('submit_for_review'),
    ...link('complete'),
    ...link('request_changes'),
    ...link('block'),
    ...link('unblock'),
    ...link('cancel'),
  };
}

export function taskOf(facts: TaskFacts): TaskResource {
  lastTask += 1;
  const id = `01a2b71b-2049-75e8-b876-${String(lastTask).padStart(12, '0')}`;
  const status = facts.status ?? 'todo';
  return {
    type: 'tasks',
    id,
    attributes: {
      title: facts.title,
      description: facts.description ?? null,
      status,
      cancellation_reason: facts.cancellationReason ?? null,
      block_reason: facts.blockReason ?? null,
      due_date: facts.dueDate ?? null,
      origin: facts.origin ?? null,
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
    links: linksOf(id, status),
  };
}

/** What the monolith keeps about workspaces, and how it answers about them. */
export class PlayedWorkspaces {
  workspaces = [harborStudio, personal];
  members = [
    memberOf(harborStudio.id, '7', 'Marta Müller', 'owner'),
    memberOf(harborStudio.id, '8', 'Jonas Weiß'),
  ];
  /** The invitations of all workspaces, the latest first. */
  invitations: InvitationResource[] = [];
  invitationsAnswer: 'served' | 'unavailable' = 'served';
  /** Invitations are answered once this is settled. */
  invitationsHeldUntil: Promise<void> = Promise.resolve();
  /** Why no invitation is sent, or sent again. */
  sendingRefusal: SendingRefusal | undefined;
  tasks: TaskResource[] = [];
  /** Each task's audit log, oldest first, as the monolith answers it. */
  auditLogs = new Map<string, AuditLogEntry[]>();
  auditLogAnswer: 'served' | 'unavailable' = 'served';
  /** Audit logs are answered once this is settled. */
  auditLogsHeldUntil: Promise<void> = Promise.resolve();
  answers: 'served' | 'unavailable' = 'served';
  /** The list of workspaces is answered once this is settled, as it was when asked for. */
  workspacesHeldUntil: Promise<void> = Promise.resolve();
  membersAnswer: 'served' | 'unavailable' = 'served';
  /** Members are answered once this is settled. */
  membersHeldUntil: Promise<void> = Promise.resolve();
  /** How many times the members were asked for. */
  memberLists = 0;
  taskAnswer: 'served' | 'unavailable' = 'served';
  /** The status whose tasks are answered with a failure. */
  failingStatus: TaskStatus | undefined;
  /** Lists of tasks and a single task are answered once this is settled. */
  tasksHeldUntil: Promise<void> = Promise.resolve();
  /** The tasks created from words in a meeting. */
  meetingTasksAnswer: 'served' | 'unavailable' = 'served';
  readonly taskLists: string[] = [];
  changesAnswer: 'served' | 'unavailable' | 'unreachable' = 'served';
  /** The field that a change of a task is refused for, and the reason. */
  refusedField: { pointer: string; detail: string } | undefined;
  /** Changes of tasks are answered once this is settled. */
  changesHeldUntil: Promise<void> = Promise.resolve();
  /** The changes asked for, as `POST start`. */
  readonly changes: string[] = [];
  creationAnswer: 'served' | 'over-the-plan' | 'unavailable' | 'unreachable' = 'served';
  /** The reason the monolith refuses the name of a new workspace for. */
  refusedName: string | undefined;
  /** A new workspace is answered once this is settled. */
  creationHeldUntil: Promise<void> = Promise.resolve();
  /** The names of the workspaces asked for. */
  readonly creations: string[] = [];

  /** What someone else does to the task meanwhile. */
  change(taskId: string, facts: Partial<TaskFacts>) {
    this.tasks = this.tasks.map((task) => (task.id === taskId ? changed(task, facts) : task));
  }

  /** What someone else does to the member meanwhile. */
  takeOut(userId: string) {
    this.members = this.members.filter(
      ({ relationships }) => relationships.user.data.id !== userId,
    );
  }

  /** What an owner does to the user meanwhile: the workspace is out of their reach. */
  takeOutUser(workspaceId: string) {
    this.workspaces = this.workspaces.filter(({ id }) => id !== workspaceId);
  }

  /** What an owner does to the user meanwhile. */
  makeViewer() {
    this.workspaces = this.workspaces.map((workspace) => ({
      ...workspace,
      attributes: { ...workspace.attributes, role: 'viewer', permissions: ['view'] },
    }));
  }

  /** What another owner does to the user meanwhile: they work on tasks, and delete none. */
  makeMember() {
    this.workspaces = this.workspaces.map((workspace) => ({
      ...workspace,
      attributes: {
        ...workspace.attributes,
        role: 'member',
        permissions: ['view', 'work_on_tasks', 'host_meetings'],
      },
    }));
  }
}

function changed(task: TaskResource, facts: Partial<TaskFacts>): TaskResource {
  const status = facts.status ?? task.attributes.status;
  return {
    ...task,
    attributes: {
      ...task.attributes,
      title: facts.title ?? task.attributes.title,
      status,
      block_reason: status === 'blocked' ? (facts.blockReason ?? null) : null,
      cancellation_reason: facts.cancellationReason ?? task.attributes.cancellation_reason,
    },
    relationships: {
      ...task.relationships,
      ...(facts.assigneeId !== undefined && {
        assignee: { data: { type: 'users', id: facts.assigneeId } },
      }),
    },
    links: linksOf(task.id, status),
  };
}

export function workspaceHandlers(
  played: PlayedWorkspaces,
  api: (path: string) => string,
  refuseSignedOut: () => Response | undefined,
): HttpHandler[] {
  const refused = () =>
    refuseSignedOut() ?? (played.answers === 'unavailable' ? unavailable() : undefined);
  const isMember = (id: unknown) => played.workspaces.some((workspace) => workspace.id === id);

  return [
    http.get(api('/workspaces'), async () => {
      const body: Schemas['WorkspaceCollectionResponseSchema'] = {
        jsonapi,
        links: { self: '/api/v1/workspaces' },
        data: played.workspaces,
      };
      await played.workspacesHeldUntil;
      return refused() ?? HttpResponse.json(body);
    }),
    http.post<PathParams, Schemas['WorkspaceDTO']>(api('/workspaces'), async ({ request }) => {
      const { name } = await request.json();
      played.creations.push(name);
      await played.creationHeldUntil;
      const answer = refused();
      if (answer !== undefined) {
        return answer;
      }
      switch (played.creationAnswer) {
        case 'unreachable':
          return HttpResponse.error();
        case 'unavailable':
          return unavailable();
        case 'over-the-plan':
          return HttpResponse.json(
            {
              jsonapi,
              errors: [
                {
                  status: '403',
                  code: 'plan_limit_exceeded',
                  title: 'Team workspace limit reached',
                  detail:
                    'The Free plan includes one team workspace. Move it to a paid plan to create another.',
                  meta: { plan: 'free', limit: 1, used: 1 },
                },
              ],
            },
            { status: 403 },
          );
        case 'served':
          break;
      }
      if (played.refusedName !== undefined) {
        return invalid({ detail: played.refusedName, source: { pointer: '/name' } });
      }
      const data = workspaceOf(100 + played.workspaces.length, name.trim());
      played.workspaces = [...played.workspaces, data];
      const body: Schemas['WorkspaceResponseSchema'] = { jsonapi, data };
      return HttpResponse.json(body, { status: 201, headers: { Location: data.links.self } });
    }),
    http.get(api('/workspaces/:id/members'), async ({ params }) => {
      played.memberLists += 1;
      await played.membersHeldUntil;
      if (played.membersAnswer === 'unavailable') {
        return unavailable();
      }
      const manages = managesWorkspace(played, params['id']);
      const data = played.members
        .filter(({ relationships }) => relationships.workspace.data.id === params['id'])
        .map((member) => {
          const userId = member.relationships.user.data.id;
          return manages || userId === MARTA ? withEmail(member, EMAILS[userId]) : member;
        });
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
      // One that is late tells of the tasks as they were when it was asked.
      const { tasks } = played;
      await played.tasksHeldUntil;
      const answer = refused();
      if (answer !== undefined) {
        return answer;
      }
      if (query.get('filter[status]') === played.failingStatus) {
        return unavailable();
      }
      if (query.has('filter[meeting]') && played.meetingTasksAnswer === 'unavailable') {
        return unavailable();
      }
      if (!isMember(params['id'])) {
        return HttpResponse.json(notFound, { status: 404 });
      }
      const found = tasks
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
    http.get(api('/tasks/:id/audit-logs'), async ({ params }) => {
      // Read before the answer is held, as the monolith reads before its answer travels.
      const entries = played.auditLogs.get(String(params['id'])) ?? [];
      await played.auditLogsHeldUntil;
      const answer = refused();
      if (answer !== undefined) {
        return answer;
      }
      if (played.auditLogAnswer === 'unavailable') {
        return unavailable();
      }
      const task = played.tasks.find(({ id }) => id === params['id']);
      if (task === undefined || !isMember(task.relationships.workspace.data.id)) {
        return HttpResponse.json(notFound, { status: 404 });
      }
      const self = `/api/v1/tasks/${task.id}/audit-logs`;
      const body: Schemas['TaskAuditLogResponseSchema'] = {
        jsonapi,
        links: { self },
        data: entries,
      };
      return HttpResponse.json(body);
    }),
    ...changeHandlers(played, api, refused),
    ...invitationHandlers(played, api, refuseSignedOut, refusedAsAny(played, refused)),
  ];
}

const withEmail = (member: MemberResource, email: string | undefined): MemberResource => ({
  ...member,
  attributes: { ...member.attributes, ...(email !== undefined && { email }) },
});

const invalid = (error: { detail: string; source?: { pointer: string } }) => {
  const body: Invalid = { jsonapi, errors: [{ status: '422', ...error }] };
  return HttpResponse.json(body, { status: 422 });
};

/** Notes a change that is asked for, and answers it when it is refused whatever it is. */
const refusedAsAny =
  (played: PlayedWorkspaces, refused: () => Response | undefined) => async (request: Request) => {
    played.changes.push(`${request.method} ${new URL(request.url).pathname.split('/').at(-1)}`);
    await played.changesHeldUntil;
    if (played.changesAnswer === 'unreachable') {
      return HttpResponse.error();
    }
    if (played.changesAnswer === 'unavailable') {
      return unavailable();
    }
    if (played.refusedField !== undefined) {
      const { pointer, detail } = played.refusedField;
      return invalid({ detail, source: { pointer } });
    }
    return refused();
  };

const isFinished = ({ attributes: { status } }: TaskResource) =>
  status === 'completed' || status === 'cancelled';
const withAssignee = (task: TaskResource, assignee: { type: 'users'; id: string } | null) => ({
  ...task,
  relationships: { ...task.relationships, assignee: { data: assignee } },
});
const move = (task: TaskResource, name: Transition, facts: Partial<TaskFacts>) => {
  const { from, to } = TRANSITIONS[name];
  return from.includes(task.attributes.status)
    ? changed(task, { ...facts, status: to })
    : refusal(409);
};

function changeHandlers(
  played: PlayedWorkspaces,
  api: (path: string) => string,
  refused: () => Response | undefined,
): HttpHandler[] {
  const refuse = refusedAsAny(played, refused);
  const mayWork = (workspaceId: unknown) => {
    const workspace = played.workspaces.find(({ id }) => id === workspaceId);
    if (workspace === undefined) {
      return refusal(404);
    }
    return workspace.attributes.permissions.includes('work_on_tasks') ? undefined : refusal(403);
  };
  /** Answers with the task as `change` makes it, unless the change is refused. */
  const taskChange =
    <Body extends DefaultBodyType>(
      change: (
        task: TaskResource,
        request: StrictRequest<Body>,
      ) => Promise<TaskResource | Response>,
    ) =>
    async ({ params, request }: { params: PathParams; request: StrictRequest<Body> }) => {
      const answer = await refuse(request);
      if (answer !== undefined) {
        return answer;
      }
      const task = played.tasks.find(({ id }) => id === params['id']);
      if (task === undefined) {
        return refusal(404);
      }
      const notAllowed = mayWork(task.relationships.workspace.data.id);
      if (notAllowed !== undefined) {
        return notAllowed;
      }
      const data = await change(task, request);
      if (!('attributes' in data)) {
        return data;
      }
      played.tasks = played.tasks.map((kept) => (kept.id === data.id ? data : kept));
      played.auditLogs.set(data.id, [
        ...(played.auditLogs.get(data.id) ?? []),
        ...entriesOfChange(task, data, MARTA),
      ]);
      const body: Schemas['TaskResponseSchema'] = { jsonapi, data };
      return HttpResponse.json(body);
    };
  const transition = (name: Exclude<Transition, 'block' | 'cancel'>) =>
    http.post(
      api(`/tasks/:id/${name.replaceAll('_', '-')}`),
      taskChange((task) => Promise.resolve(move(task, name, {}))),
    );

  return [
    http.post<PathParams, Schemas['CreateTaskDTO']>(
      api('/workspaces/:id/tasks'),
      async ({ params, request }) => {
        const answer = (await refuse(request)) ?? mayWork(params['id']);
        if (answer !== undefined) {
          return answer;
        }
        const details = await request.json();
        const created = taskOf({ title: details.title, workspaceId: String(params['id']) });
        const data = withDetails(created, details);
        played.tasks = [...played.tasks, data];
        played.auditLogs.set(data.id, [
          entryOf(data.id, { action: 'created', at: new Date().toISOString() }),
        ]);
        const body: Schemas['TaskResponseSchema'] = { jsonapi, data };
        return HttpResponse.json(body, { status: 201 });
      },
    ),
    http.put<PathParams, Schemas['UpdateTaskDetailsDTO']>(
      api('/tasks/:id'),
      taskChange(async (task, request) => withDetails(task, await request.json())),
    ),
    http.delete(api('/tasks/:id'), async ({ params, request }) => {
      const answer = await refuse(request);
      if (answer !== undefined) {
        return answer;
      }
      const task = played.tasks.find(({ id }) => id === params['id']);
      const workspace = played.workspaces.find(
        ({ id }) => id === task?.relationships.workspace.data.id,
      );
      if (task === undefined || workspace === undefined) {
        return refusal(404);
      }
      if (!workspace.attributes.permissions.includes('delete_tasks')) {
        return refusal(403);
      }
      played.tasks = played.tasks.filter(({ id }) => id !== task.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.put<PathParams, Schemas['AssignTaskDTO']>(
      api('/tasks/:id/assignee'),
      taskChange(async (task, request) => {
        const { user_id: userId } = await request.json();
        const member = played.members.find(
          ({ relationships }) => relationships.user.data.id === String(userId),
        );
        if (member === undefined || member.attributes.role === 'viewer') {
          return invalid({
            detail: 'A task is assigned to an owner or a member of its workspace.',
          });
        }
        return isFinished(task)
          ? refusal(409)
          : withAssignee(task, { type: 'users', id: String(userId) });
      }),
    ),
    http.delete(
      api('/tasks/:id/assignee'),
      taskChange((task) =>
        Promise.resolve(isFinished(task) ? refusal(409) : withAssignee(task, null)),
      ),
    ),
    ...memberChangeHandlers(played, api, refuse),
    transition('start'),
    transition('submit_for_review'),
    transition('complete'),
    transition('request_changes'),
    transition('unblock'),
    http.post<PathParams, Schemas['BlockTaskDTO']>(
      api('/tasks/:id/block'),
      taskChange(async (task, request) =>
        move(task, 'block', { blockReason: (await request.json()).reason }),
      ),
    ),
    http.post<PathParams, Schemas['CancelTaskDTO']>(
      api('/tasks/:id/cancel'),
      taskChange(async (task, request) =>
        move(task, 'cancel', { cancellationReason: (await request.json()).reason }),
      ),
    ),
  ];
}

function memberChangeHandlers(
  played: PlayedWorkspaces,
  api: (path: string) => string,
  refuse: (request: Request) => Promise<Response | undefined>,
): HttpHandler[] {
  const find = (workspaceId: unknown, userId: unknown) =>
    played.members.find(
      ({ relationships }) =>
        relationships.workspace.data.id === workspaceId && relationships.user.data.id === userId,
    );
  const isLastOwner = (workspaceId: unknown, userId: unknown) =>
    played.members
      .filter(({ relationships }) => relationships.workspace.data.id === workspaceId)
      .every(
        ({ attributes, relationships }) =>
          attributes.role !== 'owner' || relationships.user.data.id === userId,
      );
  const refusedToManage = async (request: Request, params: PathParams) => {
    const answer = await refuse(request);
    if (answer !== undefined) {
      return answer;
    }
    if (!played.workspaces.some(({ id }) => id === params['id'])) {
      return refusal(404);
    }
    if (!managesWorkspace(played, params['id'])) {
      return refusal(403);
    }
    return find(params['id'], params['userId']) === undefined ? refusal(404) : undefined;
  };
  const unassignTasksOf = (workspaceId: unknown, userId: unknown) => {
    played.tasks = played.tasks.map((task) =>
      task.relationships.workspace.data.id === workspaceId &&
      task.relationships.assignee.data?.id === userId &&
      !isFinished(task)
        ? withAssignee(task, null)
        : task,
    );
  };

  return [
    http.put<PathParams, Schemas['ChangeMemberRoleDTO']>(
      api('/workspaces/:id/members/:userId'),
      async ({ params, request }) => {
        const answer = await refusedToManage(request, params);
        const member = find(params['id'], params['userId']);
        if (answer !== undefined || member === undefined) {
          return answer ?? refusal(404);
        }
        const { role } = await request.json();
        if (role !== 'owner' && isLastOwner(params['id'], params['userId'])) {
          return refusal(409);
        }
        const data = { ...member, attributes: { ...member.attributes, role } };
        played.members = played.members.map((kept) => (kept === member ? data : kept));
        if (role === 'viewer') {
          unassignTasksOf(params['id'], params['userId']);
        }
        const body: Schemas['MemberResponseSchema'] = { jsonapi, data };
        return HttpResponse.json(body);
      },
    ),
    http.delete(api('/workspaces/:id/members/:userId'), async ({ params, request }) => {
      const answer = await refusedToManage(request, params);
      if (answer !== undefined) {
        return answer;
      }
      if (params['userId'] === MARTA) {
        return refusal(409);
      }
      played.members = played.members.filter(
        (member) => member !== find(params['id'], params['userId']),
      );
      unassignTasksOf(params['id'], params['userId']);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(api('/workspaces/:id/leave'), async ({ params, request }) => {
      const answer = await refuse(request);
      if (answer !== undefined) {
        return answer;
      }
      if (!played.workspaces.some(({ id }) => id === params['id'])) {
        return refusal(404);
      }
      if (isLastOwner(params['id'], MARTA)) {
        return refusal(409);
      }
      played.takeOutUser(String(params['id']));
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}

/** One entry for each field that changed, as the monolith writes them. */
function entriesOfChange(before: TaskResource, after: TaskResource, actorId: string) {
  const fields = (task: TaskResource) => ({
    title: task.attributes.title,
    description: task.attributes.description,
    status: task.attributes.status,
    cancellation_reason: task.attributes.cancellation_reason,
    block_reason: task.attributes.block_reason,
    due_date: task.attributes.due_date,
    assignee_id:
      task.relationships.assignee.data === null
        ? null
        : Number(task.relationships.assignee.data.id),
  });
  const old = fields(before);
  const now = fields(after);
  const at = new Date().toISOString();
  const entry = (changes: AttributeChanges) => entryOf(after.id, { actorId, at, changes });
  return [
    ...(old.title === now.title
      ? []
      : [entry({ old: { title: old.title }, new: { title: now.title } })]),
    ...(old.description === now.description
      ? []
      : [
          entry({
            old: { description: old.description },
            new: { description: now.description },
          }),
        ]),
    ...(old.status === now.status
      ? []
      : [entry({ old: { status: old.status }, new: { status: now.status } })]),
    ...(old.cancellation_reason === now.cancellation_reason
      ? []
      : [
          entry({
            old: { cancellation_reason: old.cancellation_reason },
            new: { cancellation_reason: now.cancellation_reason },
          }),
        ]),
    ...(old.block_reason === now.block_reason
      ? []
      : [
          entry({
            old: { block_reason: old.block_reason },
            new: { block_reason: now.block_reason },
          }),
        ]),
    ...(old.due_date === now.due_date
      ? []
      : [entry({ old: { due_date: old.due_date }, new: { due_date: now.due_date } })]),
    ...(old.assignee_id === now.assignee_id
      ? []
      : [
          entry({
            old: { assignee_id: old.assignee_id },
            new: { assignee_id: now.assignee_id },
          }),
        ]),
  ];
}

function withDetails(task: TaskResource, details: Partial<Schemas['CreateTaskDTO']>): TaskResource {
  return { ...task, attributes: { ...task.attributes, ...details } };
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
  const meeting = query.get('filter[meeting]');
  if (meeting !== null && attributes.origin?.meeting_id !== meeting) {
    return false;
  }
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

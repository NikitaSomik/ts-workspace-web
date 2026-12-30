import { infiniteQueryOptions, queryOptions, type QueryClient } from '@tanstack/react-query';
import { monolith } from '../api/client';
import type { operations } from '../api/generated/monolith';
import { documentOf } from '../api/document-of';
import { itemsOf } from '../api/pages';
import { askForWorkspacesAgain } from '../workspaces/workspaces';
import type { TaskFilter } from './filter';
import { taskFrom, type Task, type TaskStatus } from './task';

const PAGE_SIZE = 20;
/** As many tasks as the monolith gives at once. */
const LARGEST_PAGE = 100;

type TaskPage = { tasks: Task[]; total: number; number: number; last: number };

export type TaskGroupKey = { workspaceId: string; filter: TaskFilter; status: TaskStatus };

/** The tasks of one status, a page at a time. */
export const taskGroupQuery = (key: TaskGroupKey) =>
  infiniteQueryOptions({
    queryKey: [...tasksKey(key), 'pages'],
    queryFn: ({ pageParam, ...context }) =>
      fetchPage(key.workspaceId, groupPage(key, { number: pageParam, size: PAGE_SIZE }), context),
    initialPageParam: 1,
    select: ({ pages }) => contentOf(pages),
    getNextPageParam: ({ number, last }: TaskPage) => (number < last ? number + 1 : undefined),
  });

export type TaskGroupContent = { tasks: Task[]; total: number };

function contentOf(pages: TaskPage[]): TaskGroupContent {
  return { tasks: itemsOf(pages.map(({ tasks }) => tasks)), total: pages.at(-1)?.total ?? 0 };
}

/** How many tasks have the status, without the tasks themselves. */
export const taskCountQuery = (key: TaskGroupKey) =>
  queryOptions({
    queryKey: [...tasksKey(key), 'count'],
    queryFn: async (context) => {
      const page = groupPage(key, { number: 1, size: 1 });
      return (await fetchPage(key.workspaceId, page, context)).total;
    },
  });

/** All the tasks created from words in the meeting, whatever has become of them, oldest first. */
export const meetingTasksQuery = (workspaceId: string, meetingId: string) =>
  queryOptions({
    queryKey: [...workspaceTasksKey(workspaceId), { meeting: meetingId }],
    queryFn: async (context) => {
      const pageOf = (number: number) =>
        fetchPage(
          workspaceId,
          {
            page: { number, size: LARGEST_PAGE },
            filter: { meeting: meetingId },
            sort: 'created_at',
            direction: 'asc',
          },
          context,
        );
      const first = await pageOf(1);
      const others = await Promise.all(
        Array.from({ length: first.last - 1 }, (_, index) => pageOf(index + 2)),
      );
      return itemsOf([first, ...others].map(({ tasks }) => tasks));
    },
  });

/** What every list and count of the workspace's tasks is kept under. */
export const workspaceTasksKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'tasks'] as const;

function tasksKey({ workspaceId, filter: { search, assignee }, status }: TaskGroupKey) {
  return [...workspaceTasksKey(workspaceId), { search, assignee, status }] as const;
}

type TaskListQuery = NonNullable<
  operations['get_api_workspace_task_get_all']['parameters']['query']
>;

function groupPage(
  { filter: { search, assignee }, status }: TaskGroupKey,
  page: { number: number; size: number },
): TaskListQuery {
  return {
    page,
    filter: {
      status,
      ...(search !== undefined && { search }),
      ...(assignee !== undefined && { assignee: String(assignee) }),
    },
    ...orderOf(status),
  };
}

async function fetchPage(
  workspaceId: string,
  query: TaskListQuery,
  { client, signal }: { client: QueryClient; signal: AbortSignal },
): Promise<TaskPage> {
  const answer = await monolith.GET('/api/v1/workspaces/{id}/tasks', {
    params: { path: { id: workspaceId }, query },
    signal,
  });
  if (answer.response.status === 404) {
    askForWorkspacesAgain(client);
  }
  const { data, meta } = documentOf(answer);
  const { total, current, last } = meta.page;
  return { tasks: data.map(taskFrom), total, number: current, last };
}

/** What is due soonest stands first; what is finished has no use for its date. */
function orderOf(status: TaskStatus) {
  if (status === 'completed' || status === 'cancelled') {
    return { sort: 'created_at', direction: 'desc' } as const;
  }
  return { sort: 'due_date', direction: 'asc' } as const;
}

/** The task, or `null` when it is not there for this user. */
export const taskQuery = (id: string) =>
  queryOptions({
    queryKey: ['tasks', id],
    queryFn: async ({ signal }): Promise<Task | null> => {
      const answer = await monolith.GET('/api/v1/tasks/{id}', {
        params: { path: { id } },
        signal,
      });
      return answer.response.status === 404 ? null : taskFrom(documentOf(answer).data);
    },
  });

/** Asks again for the workspace's lists and counts of tasks after one of them has changed. */
export async function refreshTaskLists(queryClient: QueryClient, workspaceId: string) {
  const queryKey = workspaceTasksKey(workspaceId);
  // A first request still on its way would be reused, though it was read before the change.
  await queryClient.cancelQueries({ queryKey });
  await queryClient.invalidateQueries({ queryKey });
}

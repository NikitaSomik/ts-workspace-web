import { infiniteQueryOptions, queryOptions, type QueryClient } from '@tanstack/react-query';
import { monolith } from '../api/client';
import { documentOf } from '../api/document-of';
import { workspacesQuery } from '../workspaces/workspaces';
import type { TaskFilter } from './filter';
import { taskFrom, type Task, type TaskStatus } from './task';

const PAGE_SIZE = 20;

type TaskPage = { tasks: Task[]; total: number; number: number; last: number };

export type TaskGroupKey = { workspaceId: string; filter: TaskFilter; status: TaskStatus };

/** The tasks of one status, a page at a time. */
export const taskGroupQuery = (key: TaskGroupKey) =>
  infiniteQueryOptions({
    queryKey: [...tasksKey(key), 'pages'],
    queryFn: ({ pageParam, ...context }) =>
      fetchPage(key, { number: pageParam, size: PAGE_SIZE }, context),
    initialPageParam: 1,
    select: ({ pages }) => contentOf(pages),
    getNextPageParam: ({ number, last }: TaskPage) => (number < last ? number + 1 : undefined),
  });

export type TaskGroupContent = { tasks: Task[]; total: number };

/**
 * A task added or moved between two requests shifts the pages, and one task may come in both. It
 * stands where the later page has it.
 */
function contentOf(pages: TaskPage[]): TaskGroupContent {
  const tasks = new Map<string, Task>();
  for (const task of pages.flatMap((page) => page.tasks)) {
    tasks.delete(task.id);
    tasks.set(task.id, task);
  }
  return { tasks: [...tasks.values()], total: pages.at(-1)?.total ?? 0 };
}

/** How many tasks have the status, without the tasks themselves. */
export const taskCountQuery = (key: TaskGroupKey) =>
  queryOptions({
    queryKey: [...tasksKey(key), 'count'],
    queryFn: async (context) => (await fetchPage(key, { number: 1, size: 1 }, context)).total,
  });

/** What every list and count of the workspace's tasks is kept under. */
export const workspaceTasksKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'tasks'] as const;

function tasksKey({ workspaceId, filter: { search, assignee }, status }: TaskGroupKey) {
  return [...workspaceTasksKey(workspaceId), { search, assignee, status }] as const;
}

async function fetchPage(
  { workspaceId, filter: { search, assignee }, status }: TaskGroupKey,
  page: { number: number; size: number },
  { client, signal }: { client: QueryClient; signal: AbortSignal },
): Promise<TaskPage> {
  const answer = await monolith.GET('/api/v1/workspaces/{id}/tasks', {
    params: {
      path: { id: workspaceId },
      query: {
        page,
        filter: {
          status,
          ...(search !== undefined && { search }),
          ...(assignee !== undefined && { assignee: String(assignee) }),
        },
        ...orderOf(status),
      },
    },
    signal,
  });
  if (answer.response.status === 404) {
    // The user is no longer in the workspace, and the page learns it from the list of them.
    void client.invalidateQueries(
      { queryKey: workspacesQuery.queryKey, exact: true },
      { cancelRefetch: false },
    );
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

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { Button, buttonVariants } from '#components/ui/button';
import { Notice } from '../ui/message';
import { NotAnswering } from '../ui/not-answering';
import { PageState } from '../ui/page-state';
import { focusPageTitle, PageTitle } from '../ui/page-title';
import { membersQuery, type Member } from '../workspaces/members';
import { useMayWorkOnTasks } from '../workspaces/workspaces';
import type { TaskFilter, TaskListSearch } from './filter';
import { NEW_TASK_LINK_ID } from './new-task-panel';
import type { TaskStatus } from './task';
import { TaskFilters } from './task-filters';
import { TaskGroup } from './task-group';
import { taskCountQuery, taskGroupQuery } from './task-list';

type TasksPageProps = {
  workspaceId: string;
  search: TaskListSearch;
  /** The title of a task deleted a moment ago from the panel. */
  deletedTitle: string | undefined;
  onSearch: (search: TaskListSearch) => void;
};

export function TasksPage({
  workspaceId,
  search: address,
  deletedTitle,
  onSearch,
}: TasksPageProps) {
  const { cancelled, ...filter } = address;
  const { data: members } = useQuery(membersQuery(workspaceId));
  const mayWorkOnTasks = useMayWorkOnTasks(workspaceId);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-6 pb-4">
        <PageTitle>{filter.assignee === 'me' ? 'My tasks' : 'Tasks'}</PageTitle>
        {mayWorkOnTasks && (
          <Link
            id={NEW_TASK_LINK_ID}
            to="/workspaces/$workspaceId/tasks/new"
            params={{ workspaceId }}
            search={(current) => current}
            resetScroll={false}
            className={buttonVariants()}
          >
            <PlusIcon />
            New task
          </Link>
        )}
      </div>
      {deletedTitle !== undefined && (
        <div className="px-5 pb-4">
          <Notice>
            <span className="min-w-0 wrap-anywhere">“{deletedTitle}” is deleted.</span>
          </Notice>
        </div>
      )}
      <TaskFilters
        filter={filter}
        members={members}
        onChange={(changed) => {
          onSearch({ ...address, ...changed });
        }}
      />
      <TaskGroups
        workspaceId={workspaceId}
        filter={filter}
        members={members}
        showsCancelled={cancelled === 'shown'}
        onSearch={onSearch}
      />
    </>
  );
}

type TaskGroupsProps = {
  workspaceId: string;
  filter: TaskFilter;
  members: Member[] | undefined;
  showsCancelled: boolean;
  onSearch: (search: TaskListSearch) => void;
};

const ORDER = ['in_progress', 'blocked', 'in_review', 'todo', 'completed', 'cancelled'] as const;

function TaskGroups({ workspaceId, filter, members, showsCancelled, onSearch }: TaskGroupsProps) {
  const groupOf = (status: TaskStatus) => taskGroupQuery({ workspaceId, filter, status });
  const groups = {
    in_progress: useInfiniteQuery(groupOf('in_progress')),
    blocked: useInfiniteQuery(groupOf('blocked')),
    in_review: useInfiniteQuery(groupOf('in_review')),
    todo: useInfiniteQuery(groupOf('todo')),
    completed: useInfiniteQuery(groupOf('completed')),
    cancelled: useInfiniteQuery({ ...groupOf('cancelled'), enabled: showsCancelled }),
  };
  const hidden = useQuery({
    ...taskCountQuery({ workspaceId, filter, status: 'cancelled' }),
    enabled: !showsCancelled,
  });

  const shown = ORDER.filter((status) => status !== 'cancelled' || showsCancelled);
  const isPending =
    shown.some((status) => groups[status].isPending) || (!showsCancelled && hidden.isPending);
  const isEmpty = shown.every((status) => groups[status].data?.total === 0);
  const countInGroup = groups.cancelled.data?.total;
  const cancelledCount = showsCancelled ? countInGroup : (hidden.data ?? countInGroup);

  return (
    <>
      <div className="flex flex-col gap-3.5 px-5 pb-4 empty:hidden">
        {shown.map((status) => (
          <TaskGroup
            key={JSON.stringify([status, filter])}
            status={status}
            group={groups[status]}
            members={members}
          />
        ))}
      </div>
      {isPending && (
        <PageState>
          <output>Loading…</output>
        </PageState>
      )}
      {isEmpty && cancelledCount !== undefined && (
        <NothingShown
          filter={filter}
          cancelledCount={cancelledCount}
          onClear={() => {
            focusPageTitle();
            onSearch(filter.assignee === 'me' ? { assignee: 'me' } : {});
          }}
        />
      )}
      {!showsCancelled && hidden.isLoadingError && (
        <div className="px-5 pb-6">
          <NotAnswering
            onRetry={() => {
              focusPageTitle();
              void hidden.refetch();
            }}
          />
        </div>
      )}
      {(showsCancelled || (cancelledCount !== undefined && cancelledCount > 0)) && (
        <div className="px-5 pb-6">
          <Button
            variant="ghost"
            onClick={() => {
              onSearch({ ...filter, cancelled: showsCancelled ? undefined : 'shown' });
            }}
          >
            {showsCancelled ? 'Hide cancelled' : `Show cancelled (${cancelledCount})`}
          </Button>
        </div>
      )}
    </>
  );
}

type NothingShownProps = { filter: TaskFilter; cancelledCount: number; onClear: () => void };

function NothingShown({ filter, cancelledCount, onClear }: NothingShownProps) {
  // "My tasks" is a page of its own, not a filter to clear.
  const isFiltered =
    filter.search !== undefined || (filter.assignee !== undefined && filter.assignee !== 'me');

  return (
    <PageState>
      <p>{nothingInWords({ filter, isFiltered, cancelledCount })}</p>
      {isFiltered && (
        <Button variant="outline" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </PageState>
  );
}

type Nothing = { filter: TaskFilter; isFiltered: boolean; cancelledCount: number };

function nothingInWords({ filter, isFiltered, cancelledCount }: Nothing): string {
  if (cancelledCount > 0) {
    return isFiltered ? 'Only cancelled tasks match' : 'Only cancelled tasks here';
  }
  if (isFiltered) {
    return 'No tasks match';
  }
  return filter.assignee === 'me' ? 'Nothing is assigned to you' : 'No tasks yet';
}

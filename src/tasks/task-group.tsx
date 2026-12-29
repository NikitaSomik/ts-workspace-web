import type { UseInfiniteQueryResult } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ListGroup } from '../ui/list-group';
import { PersonAvatar } from '../ui/person-avatar';
import { memberName, type Member } from '../workspaces/members';
import { assigneeInWords } from './assignee';
import { Due } from './due';
import { StatusIcon } from './status-icon';
import { STATUS_NAMES, type Task, type TaskStatus } from './task';
import type { TaskGroupContent } from './task-list';

type TaskGroupProps = {
  status: TaskStatus;
  group: UseInfiniteQueryResult<TaskGroupContent>;
  members: Member[] | undefined;
};

/** The tasks of one status; nothing until they are loaded, and nothing when there are none. */
export function TaskGroup({ status, group, members }: TaskGroupProps) {
  const tasks = group.data?.tasks ?? [];

  return (
    <ListGroup
      title={STATUS_NAMES[status]}
      icon={<StatusIcon status={status} />}
      list={group}
      shown={tasks.length}
    >
      {tasks.map((task) => (
        <Row key={task.id} task={task} members={members} />
      ))}
    </ListGroup>
  );
}

function Row({ task, members }: { task: Task; members: Member[] | undefined }) {
  return (
    <li className="relative grid min-h-12 grid-cols-[1rem_minmax(0,1fr)_auto] items-center gap-3 border-t px-4 py-1.5 hover:bg-muted/50 has-aria-[current]:bg-accent @[40rem]:grid-cols-[1rem_minmax(0,1fr)_10.5rem_9.5rem]">
      <StatusIcon status={task.status} />
      <Link
        id={rowId(task.id)}
        to="/workspaces/$workspaceId/tasks/$taskId"
        params={{ workspaceId: task.workspaceId, taskId: task.id }}
        search={(current) => current}
        resetScroll={false}
        // The whole row is pressed, while the link is named only by the task's title.
        className="outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring aria-[current]:font-semibold @max-[40rem]:line-clamp-2 @max-[40rem]:wrap-anywhere @[40rem]:truncate"
      >
        {task.title}
      </Link>
      <Assignee assigneeId={task.assigneeId} members={members} />
      <span className="truncate text-right text-muted-foreground">
        <Due task={task} />
      </span>
    </li>
  );
}

type AssigneeProps = { assigneeId: string | undefined; members: Member[] | undefined };

function Assignee({ assigneeId, members }: AssigneeProps) {
  return (
    <span className="pointer-events-none flex min-w-0 items-center gap-2 text-muted-foreground @max-[40rem]:hidden">
      {assigneeId === undefined ? (
        <span className="size-6 flex-none rounded-full border border-dashed border-control" />
      ) : (
        <PersonAvatar name={memberName(assigneeId, members)} />
      )}
      <span className="truncate">{assigneeInWords(assigneeId, members)}</span>
    </span>
  );
}

/** Where the focus returns when the task is closed. */
export const rowId = (taskId: string) => `task-${taskId}`;

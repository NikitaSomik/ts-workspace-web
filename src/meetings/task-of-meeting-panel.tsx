import { useQuery } from '@tanstack/react-query';
import { taskQuery } from '../tasks/task-list';
import { TaskPanel } from '../tasks/task-panel';
import { besideMeeting } from './beside-meeting';
import { turnId, useTurnOf } from './transcript';

type TaskOfMeetingPanelProps = { workspaceId: string; meetingId: string; taskId: string };

/** A task beside the transcript with the words it came from. */
export function TaskOfMeetingPanel({ workspaceId, meetingId, taskId }: TaskOfMeetingPanelProps) {
  const { data: task } = useQuery(taskQuery(taskId));
  const turn = useTurnOf(meetingId, task?.origin);
  return (
    <TaskPanel
      workspaceId={workspaceId}
      taskId={taskId}
      page={besideMeeting(workspaceId, meetingId)}
      openedFromPlace={turn && turnId(turn)}
    />
  );
}

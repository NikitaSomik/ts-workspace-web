import { infiniteQueryOptions, queryOptions, type QueryClient } from '@tanstack/react-query';
import { meet } from '../api/client';
import { documentOf } from '../api/document-of';
import { SignedOutError } from '../api/errors';
import { itemsOf } from '../api/pages';
import { askForWorkspacesAgain } from '../workspaces/workspaces';
import { meetingFrom, type Meeting, type MeetingStatus } from './meeting';

const PAGE_SIZE = 20;

type MeetingPage = { meetings: Meeting[]; total: number; number: number; last: number };

export type MeetingGroupContent = { meetings: Meeting[]; total: number };

/** The workspace's meetings of one status, the last started first, a page at a time. */
export const meetingGroupQuery = (workspaceId: string, status: MeetingStatus) =>
  infiniteQueryOptions({
    queryKey: [...workspaceMeetingsKey(workspaceId), status],
    queryFn: async ({ pageParam, client, signal }): Promise<MeetingPage> => {
      const answer = await meet.GET('/api/v1/meetings', {
        params: {
          query: {
            filter: { workspace_id: workspaceId, status },
            page: { number: pageParam, size: PAGE_SIZE },
          },
        },
        signal,
      });
      if (answer.response.status === 404) {
        askForWorkspacesAgain(client);
      }
      const { data, meta } = documentOf(answer);
      const { total, current, last } = meta.page;
      return { meetings: data.map(meetingFrom), total, number: current, last };
    },
    initialPageParam: 1,
    select: ({ pages }): MeetingGroupContent => ({
      meetings: itemsOf(pages.map(({ meetings }) => meetings)),
      total: pages.at(-1)?.total ?? 0,
    }),
    getNextPageParam: ({ number, last }) => (number < last ? number + 1 : undefined),
  });

/** What both lists of the workspace's meetings are kept under. */
export const workspaceMeetingsKey = (workspaceId: string) =>
  ['workspaces', workspaceId, 'meetings'] as const;

/** The meeting, or `null` when it is not there for this user. */
export const meetingQuery = (id: string) =>
  queryOptions({
    queryKey: ['meetings', id],
    queryFn: ({ signal }) => readMeeting(id, signal),
  });

async function readMeeting(id: string, signal?: AbortSignal): Promise<Meeting | null> {
  const answer = await meet.GET('/api/v1/meetings/{id}', {
    params: { path: { id } },
    ...(signal !== undefined && { signal }),
  });
  return answer.response.status === 404 ? null : meetingFrom(documentOf(answer).data);
}

/** In milliseconds. Meet closes the call a moment before it writes down that it has ended. */
const PAUSES_BEFORE_ASKING = [0, 1000, 3000];

/** Shows that the meeting has ended, at once; when exactly, is asked for until Meet says it. */
export async function showEnded(queryClient: QueryClient, meeting: Meeting) {
  await replaceMeeting(queryClient, meeting, { ...meeting, status: 'ended' });
  await askForEnd(queryClient, meeting, PAUSES_BEFORE_ASKING);
}

export async function showNotHere(queryClient: QueryClient, meeting: Meeting) {
  await replaceMeeting(queryClient, meeting, null);
}

async function askForEnd(
  queryClient: QueryClient,
  meeting: Meeting,
  [pause, ...pauses]: number[],
): Promise<void> {
  if (pause === undefined) {
    return;
  }
  await new Promise((resolve) => {
    setTimeout(resolve, pause);
  });
  let read: Meeting | null;
  try {
    read = await queryClient.fetchQuery(endOfMeetingQuery(meeting.id));
  } catch (error) {
    if (!(error instanceof SignedOutError)) {
      await askForEnd(queryClient, meeting, pauses);
    }
    return;
  }
  if (read?.status === 'open') {
    await askForEnd(queryClient, meeting, pauses);
    return;
  }
  await replaceMeeting(queryClient, meeting, read);
}

/**
 * A query, for a session that is over to lead to sign-in as from any other; kept apart from the
 * meeting's own, as Meet may still answer that it is open.
 */
const endOfMeetingQuery = (id: string) =>
  queryOptions({
    queryKey: ['ends-of-meetings', id],
    queryFn: ({ signal }) => readMeeting(id, signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });

async function replaceMeeting(
  queryClient: QueryClient,
  { id, workspaceId }: Meeting,
  by: Meeting | null,
) {
  const { queryKey } = meetingQuery(id);
  void queryClient.invalidateQueries({ queryKey: workspaceMeetingsKey(workspaceId) });
  // An answer still on its way may be from before the change.
  await queryClient.cancelQueries({ queryKey });
  // Nobody is left to show it to once the user has signed out.
  if (queryClient.getQueryData(queryKey) !== undefined) {
    queryClient.setQueryData(queryKey, by);
  }
}

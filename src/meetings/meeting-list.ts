import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';
import { meet } from '../api/client';
import { documentOf } from '../api/document-of';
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
    queryFn: async ({ signal }): Promise<Meeting | null> => {
      const answer = await meet.GET('/api/v1/meetings/{id}', {
        params: { path: { id } },
        signal,
      });
      return answer.response.status === 404 ? null : meetingFrom(documentOf(answer).data);
    },
  });

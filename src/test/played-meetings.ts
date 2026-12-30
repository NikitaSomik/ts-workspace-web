import { http, HttpResponse, type HttpHandler, type PathParams } from 'msw';
import type { components } from '../api/generated/meet';
import type { components as monolith } from '../api/generated/monolith';
import { MARTA, refusal, unavailable } from './played-answers';

type Schemas = components['schemas'];
export type MeetingResource = Schemas['Meeting'];

const jsonapi: Schemas['MeetingDocument']['jsonapi'] = { version: '1.1' };

type MeetingFacts = {
  workspaceId: string;
  name?: string;
  /** Where the user is, such as `2026-12-20T14:05`. */
  startedAt?: string;
  endedAt?: string;
  limits?: MeetingResource['attributes']['limits'];
  creatorId?: string;
  recording?: {
    language?: MeetingResource['attributes']['language'];
    state: NonNullable<MeetingResource['attributes']['recording_state']>;
  };
};

let lastMeeting = 0;

export function meetingOf({
  workspaceId,
  name,
  startedAt = '2026-12-20T14:05',
  endedAt,
  limits = null,
  creatorId = MARTA,
  recording,
}: MeetingFacts): MeetingResource {
  lastMeeting += 1;
  const id = `01a2bf05-66a9-7878-9209-${String(lastMeeting).padStart(12, '0')}`;
  return {
    type: 'meetings',
    id,
    attributes: {
      name: name ?? null,
      status: endedAt === undefined ? 'open' : 'ended',
      limits,
      created_at: new Date(startedAt).toISOString(),
      ended_at: endedAt === undefined ? null : new Date(endedAt).toISOString(),
      recorded: recording !== undefined,
      language: recording?.language ?? null,
      recording_state: recording?.state ?? null,
    },
    relationships: {
      workspace: { data: { type: 'workspaces', id: workspaceId } },
      creator: { data: { type: 'users', id: creatorId } },
    },
    links: { self: `/api/v1/meetings/${id}` },
  };
}

/** What Meet keeps, and how it answers. */
export class PlayedMeet {
  meetings: MeetingResource[] = [];
  /** The status whose list is answered with a failure. */
  failingStatus: 'open' | 'ended' | undefined;
  /** The lists are answered once this is settled. */
  listsHeldUntil: Promise<void> = Promise.resolve();
  /** A single meeting that is read. */
  readAnswer: 'served' | 'unavailable' = 'served';
  /** How many times a single meeting was asked for. */
  reads = 0;
  /** A single meeting is answered once this is settled. */
  readHeldUntil: Promise<void> = Promise.resolve();
  changesAnswer: 'served' | 'unavailable' | 'unreachable' = 'served';
  /** Starting and ending are answered once this is settled. */
  changesHeldUntil: Promise<void> = Promise.resolve();
  /** The reason Meet refuses the name of a new meeting for. */
  refusedName: string | undefined;
  /** What the call is entered with. */
  readonly room = { url: 'wss://livekit.example.com', token: 'let-me-in' };
  /** What Meet was asked to start. */
  readonly starts: Schemas['StartMeeting'][] = [];
  /** How many times Meet was asked to end a meeting. */
  ends = 0;

  /** What someone or something else does to the meeting meanwhile. */
  end(meetingId: string, endedAt: string) {
    this.meetings = this.meetings.map((meeting) =>
      meeting.id === meetingId
        ? {
            ...meeting,
            attributes: {
              ...meeting.attributes,
              status: 'ended',
              ended_at: new Date(endedAt).toISOString(),
            },
          }
        : meeting,
    );
  }
}

export function meetingHandlers(
  played: {
    readonly meet: PlayedMeet;
    workspaces: monolith['schemas']['WorkspaceResource'][];
  },
  api: (path: string) => string,
  refusedToSignedOut: () => Response | undefined,
): HttpHandler[] {
  const { meet } = played;
  const permissionsIn = (workspaceId: unknown) =>
    played.workspaces.find(({ id }) => id === workspaceId)?.attributes.permissions;
  const find = (id: unknown) =>
    meet.meetings.find(
      (meeting) =>
        meeting.id === id &&
        permissionsIn(meeting.relationships.workspace.data.id)?.includes('view') === true,
    );
  const refusedChange = async () => {
    await meet.changesHeldUntil;
    if (meet.changesAnswer === 'unreachable') {
      return HttpResponse.error();
    }
    return meet.changesAnswer === 'unavailable' ? unavailable() : refusedToSignedOut();
  };

  return [
    http.get(api('/meetings'), async ({ request }) => {
      await meet.listsHeldUntil;
      const signedOut = refusedToSignedOut();
      if (signedOut !== undefined) {
        return signedOut;
      }
      const query = new URL(request.url).searchParams;
      const status = query.get('filter[status]');
      if (status === meet.failingStatus) {
        return unavailable();
      }
      const workspaceId = query.get('filter[workspace_id]');
      if (permissionsIn(workspaceId)?.includes('view') !== true) {
        return refusal(404);
      }
      const found = meet.meetings
        .filter(
          ({ attributes, relationships }) =>
            relationships.workspace.data.id === workspaceId && attributes.status === status,
        )
        .toSorted((one, other) =>
          other.attributes.created_at.localeCompare(one.attributes.created_at),
        );
      const number = Number(query.get('page[number]') ?? 1);
      const size = Number(query.get('page[size]') ?? 20);
      const last = Math.max(1, Math.ceil(found.length / size));
      const body: Schemas['MeetingListDocument'] = {
        jsonapi,
        links: { first: '/api/v1/meetings', last: '/api/v1/meetings', prev: null, next: null },
        data: found.slice((number - 1) * size, number * size),
        meta: { page: { current: number, size, total: found.length, last } },
      };
      return HttpResponse.json(body);
    }),
    http.get(api('/meetings/:id'), async ({ params }) => {
      meet.reads += 1;
      await meet.readHeldUntil;
      const signedOut = refusedToSignedOut();
      if (signedOut !== undefined) {
        return signedOut;
      }
      if (meet.readAnswer === 'unavailable') {
        return unavailable();
      }
      const data = find(params['id']);
      if (data === undefined) {
        return refusal(404);
      }
      const body: Schemas['MeetingDocument'] = { jsonapi, data };
      return HttpResponse.json(body);
    }),
    http.post<PathParams, Schemas['StartMeeting']>(api('/meetings'), async ({ request }) => {
      const asked = await request.json();
      meet.starts.push(asked);
      const refused = await refusedChange();
      if (refused !== undefined) {
        return refused;
      }
      const permissions = permissionsIn(asked.workspace_id);
      if (permissions === undefined) {
        return refusal(404);
      }
      if (!permissions.includes('host_meetings')) {
        return refusal(403);
      }
      if (meet.refusedName !== undefined) {
        const invalid: Schemas['ErrorDocument'] = {
          jsonapi,
          errors: [{ status: '422', detail: meet.refusedName, source: { pointer: '/name' } }],
        };
        return HttpResponse.json(invalid, { status: 422 });
      }
      const data = meetingOf({
        workspaceId: asked.workspace_id,
        ...(typeof asked.name === 'string' && { name: asked.name }),
        ...(asked.recorded && {
          recording: { language: asked.language ?? null, state: 'recording' },
        }),
      });
      meet.meetings = [...meet.meetings, data];
      const body: Schemas['MeetingDocument'] = { jsonapi, data };
      return HttpResponse.json(body, { status: 201, headers: { Location: data.links.self } });
    }),
    http.post(api('/meetings/:id/join'), async ({ params }) => {
      const refused = await refusedChange();
      if (refused !== undefined) {
        return refused;
      }
      const meeting = find(params['id']);
      if (meeting === undefined) {
        return refusal(404);
      }
      if (meeting.attributes.status === 'ended') {
        return refusal(409);
      }
      const { recorded, language, recording_state } = meeting.attributes;
      const body: Schemas['RoomDocument'] = {
        jsonapi,
        data: {
          type: 'rooms',
          id: meeting.id,
          attributes: { ...meet.room, recorded, language, recording_state },
        },
      };
      return HttpResponse.json(body);
    }),
    http.post(api('/meetings/:id/end'), async ({ params }) => {
      meet.ends += 1;
      const refused = await refusedChange();
      if (refused !== undefined) {
        return refused;
      }
      const meeting = find(params['id']);
      if (meeting === undefined) {
        return refusal(404);
      }
      if (meeting.relationships.creator.data.id !== MARTA) {
        return refusal(403);
      }
      if (meeting.attributes.status === 'ended') {
        return refusal(409);
      }
      meet.end(meeting.id, '2026-12-20T14:40');
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}

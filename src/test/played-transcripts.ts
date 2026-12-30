import { http, HttpResponse, type HttpHandler } from 'msw';
import type { components } from '../api/generated/transcript';
import { refusal, unavailable } from './played-answers';

type Schemas = components['schemas'];

type PhraseFacts = {
  userId: string;
  /** Where the user is, such as `2026-12-20T14:05:04`. */
  startedAt: string;
  endedAt?: string;
  text: string;
};

export const phraseOf = ({
  userId,
  startedAt,
  endedAt = startedAt,
  text,
}: PhraseFacts): Schemas['PhraseAttributes'] => ({
  user_id: Number(userId),
  started_at: new Date(startedAt).toISOString(),
  ended_at: new Date(endedAt).toISOString(),
  text,
});

/** What Transcript keeps, and how it answers. */
export class PlayedTranscript {
  answer: 'served' | 'unavailable' = 'served';
  /** A transcript is answered once this is settled. */
  heldUntil: Promise<void> = Promise.resolve();
  /** How many times a transcript was asked for. */
  reads = 0;
  readonly #transcripts = new Map<string, Schemas['TranscriptAttributes']>();

  /** What Transcript has of a meeting from now on. */
  keep(meetingId: string, facts: Partial<Schemas['TranscriptAttributes']>) {
    this.#transcripts.set(meetingId, {
      status: 'done',
      language: null,
      lost_user_ids: [],
      phrases: [],
      created_at: '2026-12-20T14:41:10+00:00',
      finished_at: facts.status === undefined ? '2026-12-20T14:47:02+00:00' : null,
      ...facts,
    });
  }

  /** What an operator does on a request to delete a transcript. */
  forget(meetingId: string) {
    this.#transcripts.delete(meetingId);
  }

  of(meetingId: string) {
    return this.#transcripts.get(meetingId);
  }
}

export function transcriptHandlers(
  played: PlayedTranscript,
  api: (path: string) => string,
  refusedToSignedOut: () => Response | undefined,
): HttpHandler[] {
  return [
    http.get<{ id: string }>(api('/meetings/:id/transcript'), async ({ params: { id } }) => {
      played.reads += 1;
      await played.heldUntil;
      const signedOut = refusedToSignedOut();
      if (signedOut !== undefined) {
        return signedOut;
      }
      if (played.answer === 'unavailable') {
        return unavailable();
      }
      const attributes = played.of(id);
      if (attributes === undefined) {
        return refusal(404);
      }
      const body: Schemas['TranscriptDocument'] = {
        jsonapi: { version: '1.1' },
        data: {
          type: 'transcripts',
          id: '01a2bf05-66a9-7878-9209-9b3f6c1d2e4a',
          attributes,
          relationships: { meeting: { data: { type: 'meetings', id } } },
          links: { self: `/api/v1/meetings/${id}/transcript` },
        },
      };
      return HttpResponse.json(body);
    }),
  ];
}

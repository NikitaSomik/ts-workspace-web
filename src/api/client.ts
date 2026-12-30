import createClient from 'openapi-fetch';
import type { paths as MeetPaths } from './generated/meet';
import type { paths as MonolithPaths } from './generated/monolith';
import type { paths as TranscriptPaths } from './generated/transcript';
import { createSessionFetch } from './session-fetch';

/** The services share the origin and the session, and so its one refresh at a time. */
const options = { baseUrl: window.location.origin, fetch: createSessionFetch() };

export const monolith = createClient<MonolithPaths>(options);
export const meet = createClient<MeetPaths>(options);
export const transcript = createClient<TranscriptPaths>(options);

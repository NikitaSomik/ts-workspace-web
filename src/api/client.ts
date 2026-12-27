import createClient from 'openapi-fetch';
import type { paths } from './generated/monolith';
import { createSessionFetch } from './session-fetch';

export const monolith = createClient<paths>({
  baseUrl: window.location.origin,
  fetch: createSessionFetch(),
});

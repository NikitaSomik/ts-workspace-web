/** The session may still be alive, but the monolith could not be asked to refresh it. */
export class SessionRefreshError extends Error {
  override readonly name = 'SessionRefreshError';
}

// Sign-in answers 401 for wrong credentials, and the refresh for a session that is over.
const ANSWERS_401_ITSELF = new Set(['/api/v1/auth/login', '/api/v1/auth/refresh']);

/**
 * A fetch that hides the 15-minute life of the access token: on 401 it refreshes the session
 * once and repeats the request. A 401 it returns means that the session is over.
 */
export function createSessionFetch(): (request: Request) => Promise<Response> {
  let refreshing: Promise<boolean> | undefined;

  function refreshOnce(): Promise<boolean> {
    refreshing ??= refreshSession().finally(() => {
      refreshing = undefined;
    });
    return refreshing;
  }

  return async (request) => {
    const { pathname } = new URL(request.url);
    if (ANSWERS_401_ITSELF.has(pathname)) {
      return fetch(request);
    }

    const repeated = request.clone();
    const response = await fetch(request);
    if (response.status !== 401) {
      return response;
    }
    const isAlive = await refreshOnce();
    return isAlive ? fetch(repeated) : response;
  };
}

async function refreshSession(): Promise<boolean> {
  let response: Response;
  try {
    response = await fetch(new URL('/api/v1/auth/refresh', window.location.origin), {
      method: 'POST',
    });
  } catch (error) {
    throw new SessionRefreshError('The refresh got no answer', { cause: error });
  }
  if (response.status === 401) {
    return false;
  }
  if (!response.ok) {
    throw new SessionRefreshError(`The refresh answered ${response.status}`);
  }
  return true;
}

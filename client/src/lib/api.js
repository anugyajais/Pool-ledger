export class ApiError extends Error {
  constructor(status, { code = 'UNKNOWN', message = 'Something went wrong. Please try again.', details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let onLoggedOut = null;

/**
 * The auth context registers a function here. Whenever a request finds the login gone
 * (401 NOT_LOGGED_IN), it runs, so the user is logged out and sent to the login page.
 * A wrong password at login is a different code and does not trigger it.
 */
export function setLoggedOutHandler(handler) {
  onLoggedOut = handler;
}

/** Calls the API and returns the JSON body. Throws ApiError with a message that is safe to show. */
export async function api(path, { method = 'GET', body } = {}) {
  const isForm = body instanceof FormData;

  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch {
    throw new ApiError(0, { code: 'NETWORK', message: 'Could not reach the server. Check your connection.' });
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = data?.error
      ? new ApiError(res.status, data.error)
      : new ApiError(res.status, { message: 'The server is not available. Is the API running?' });
    if (error.status === 401 && error.code === 'NOT_LOGGED_IN') onLoggedOut?.();
    throw error;
  }
  return data;
}

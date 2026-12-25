export class ApiError extends Error {
  constructor(status, { code = 'UNKNOWN', message = 'Something went wrong. Please try again.', details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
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
    if (data?.error) throw new ApiError(res.status, data.error);
    throw new ApiError(res.status, { message: 'The server is not available. Is the API running?' });
  }
  return data;
}

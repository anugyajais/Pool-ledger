import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

/**
 * Loads `path` from the API and returns { status, data, error, refresh, retry }.
 * status is 'loading', 'error' or 'ready'. Pass null to load nothing yet.
 *
 * - An older answer is ignored when the page is left or the path changes.
 * - refresh(): after a change, loads again but keeps the current data on screen until the
 *   new answer arrives, so the page does not flash and buttons keep their focus.
 * - retry(): for "Try again", shows the loading state again.
 */
export function useLoad(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ path: null, data: null, error: null });

  useEffect(() => {
    if (path === null) return undefined;
    let ignore = false;
    api(path)
      .then((data) => {
        if (!ignore) setResult({ path, data, error: null });
      })
      .catch((error) => {
        if (!ignore) setResult({ path, data: null, error });
      });
    return () => {
      ignore = true;
    };
  }, [path, attempt]);

  const refresh = useCallback(() => setAttempt((n) => n + 1), []);
  const retry = useCallback(() => {
    setResult((current) => ({ ...current, path: null }));
    setAttempt((n) => n + 1);
  }, []);

  let status = 'loading';
  if (path !== null && result.path === path) status = result.error ? 'error' : 'ready';
  return { status, data: result.data, error: result.error, refresh, retry };
}

/** Treats several loads as one: an error in any is an error, and "Try again" retries them all. */
export function combineLoads(...loads) {
  const failed = loads.find((load) => load.status === 'error');
  let status = 'ready';
  if (failed) status = 'error';
  else if (loads.some((load) => load.status === 'loading')) status = 'loading';
  return {
    status,
    error: failed?.error ?? null,
    data: loads.map((load) => load.data),
    retry: () => loads.forEach((load) => load.retry()),
  };
}

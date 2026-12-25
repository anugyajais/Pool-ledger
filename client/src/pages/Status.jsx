import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

// Starter page that proves the browser, API and database can talk to each other. Replace it in T8.
export default function Status() {
  const [state, setState] = useState({ phase: 'loading' });

  useEffect(() => {
    let ignore = false;
    api('/health')
      .then(() => !ignore && setState({ phase: 'ok' }))
      .catch((err) => !ignore && setState({ phase: 'error', message: err.message }));
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <>
      <h1 className="text-2xl font-semibold">Setup check</h1>
      <p role="status" className="mt-4">
        {state.phase === 'loading' && 'Checking the API and database...'}
        {state.phase === 'ok' && 'Everything is connected. You can start on T1.'}
        {state.phase === 'error' && `Not connected: ${state.message}`}
      </p>
    </>
  );
}

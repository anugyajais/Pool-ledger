import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setLoggedOutHandler } from '../lib/api.js';

const AuthContext = createContext(null);

/** The one place that knows who is logged in. */
export function AuthProvider({ children }) {
  const [state, setState] = useState({ checking: true, user: null });

  useEffect(() => {
    // Any later request that finds the login gone logs the user out; RequireAuth then sends them to /login.
    setLoggedOutHandler(() => setState({ checking: false, user: null }));

    // Asked once at the start: is there already a login cookie?
    let ignore = false;
    api('/auth/me')
      .then(({ user }) => {
        if (!ignore) setState({ checking: false, user });
      })
      .catch(() => {
        if (!ignore) setState({ checking: false, user: null });
      });
    return () => {
      ignore = true;
      setLoggedOutHandler(null);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const { user } = await api('/auth/login', { method: 'POST', body: { email, password } });
    setState({ checking: false, user });
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { user } = await api('/auth/register', { method: 'POST', body: { name, email, password } });
    setState({ checking: false, user });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      // Even if the request failed, stop showing private pages on this screen.
      setState({ checking: false, user: null });
    }
  }, []);

  const value = useMemo(() => ({ ...state, login, register, logout }), [state, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

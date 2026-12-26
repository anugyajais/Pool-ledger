import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { Button, Field, FormError, Loading, PageTitle, cardClass, fieldErrorsFrom } from '../components/ui.jsx';

/** Where to go after logging in: the page the person wanted, or the groups page. */
export function pageWanted(location) {
  const from = location.state?.from;
  return from ? `${from.pathname}${from.search}` : '/';
}

export default function Login() {
  const { checking, user, login } = useAuth();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (checking) return <Loading />;
  if (user) return <Navigate to={pageWanted(location)} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await login(form.get('email'), form.get('password'));
      // The user is now set, so this page re-renders and the Navigate above takes over.
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const fieldErrors = fieldErrorsFrom(error);
  return (
    <div className="mx-auto max-w-sm">
      <PageTitle>Log in</PageTitle>
      <form onSubmit={handleSubmit} className={`${cardClass} mt-6 space-y-4`} noValidate>
        <Field label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={fieldErrors.password}
        />
        <FormError error={error} />
        <Button type="submit" busy={busy} busyText="Logging in…" className="w-full">
          Log in
        </Button>
      </form>
      <p className="mt-4 text-sm text-stone-700">
        No account yet?{' '}
        <Link to="/register" state={location.state} className="text-teal-800 underline">
          Create one
        </Link>
      </p>
    </div>
  );
}

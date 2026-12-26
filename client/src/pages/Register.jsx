import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext.jsx';
import { Button, Field, FormError, Loading, PageTitle, cardClass, fieldErrorsFrom } from '../components/ui.jsx';
import { pageWanted } from './Login.jsx';

export default function Register() {
  const { checking, user, register } = useAuth();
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
      await register(form.get('name'), form.get('email'), form.get('password'));
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  const fieldErrors = fieldErrorsFrom(error);
  return (
    <div className="mx-auto max-w-sm">
      <PageTitle>Create an account</PageTitle>
      <form onSubmit={handleSubmit} className={`${cardClass} mt-6 space-y-4`} noValidate>
        <Field label="Your name" name="name" autoComplete="name" required error={fieldErrors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" required error={fieldErrors.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          hint="8 to 72 characters."
          required
          error={fieldErrors.password}
        />
        <FormError error={error} />
        <Button type="submit" busy={busy} busyText="Creating account…" className="w-full">
          Create account
        </Button>
      </form>
      <p className="mt-4 text-sm text-stone-700">
        Already have an account?{' '}
        <Link to="/login" state={location.state} className="text-teal-800 underline">
          Log in
        </Link>
      </p>
    </div>
  );
}

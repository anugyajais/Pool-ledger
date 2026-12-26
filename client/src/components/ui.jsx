import { useId } from 'react';
import { formatPaise } from '../lib/format.js';

export const cardClass = 'rounded-lg border border-stone-200 bg-white p-4';

const buttonStyles = {
  primary: 'bg-teal-700 text-white hover:bg-teal-800',
  secondary: 'border border-stone-300 bg-white text-stone-800 hover:bg-stone-100',
};

/** A button that is disabled while its request runs, so a double click cannot send it twice. */
export function Button({ busy = false, busyText, variant = 'primary', type = 'button', disabled, className = '', children, ...props }) {
  return (
    <button
      type={type}
      disabled={busy || disabled}
      className={`rounded-md px-3 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 ${buttonStyles[variant]} ${className}`}
      {...props}
    >
      {busy ? (busyText ?? 'Saving…') : children}
    </button>
  );
}

/** A labelled input. Its error sits next to it and is linked with aria-describedby. */
export function Field({ label, error, hint, as: Control = 'input', className = '', ...props }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-stone-800">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-stone-600">
          {hint}
        </p>
      )}
      <Control
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="mt-1 block w-full min-w-0 rounded-md border border-stone-300 bg-white px-3 py-2 text-base"
        {...props}
      />
      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

/** Turns the server's validation details into { field: message } for the Field errors. */
export function fieldErrorsFrom(error) {
  return Object.fromEntries((error?.details ?? []).map((detail) => [detail.field, detail.message]));
}

/** An error after an action. The region is always there, so screen readers announce new text in it. */
export function FormError({ error }) {
  return (
    <div role="alert" className={error ? 'rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900' : ''}>
      {error?.message}
    </div>
  );
}

/** A result after an action, announced politely. */
export function Notice({ children }) {
  return (
    <div role="status" className={children ? 'rounded-md border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900' : ''}>
      {children}
    </div>
  );
}

export function Loading({ text = 'Loading…' }) {
  return (
    <p role="status" className="text-stone-600">
      {text}
    </p>
  );
}

/**
 * The four states of a page that loads data: loading, error with "Try again", empty with a hint, and the data.
 * `children` is a function that gets the data.
 */
export function LoadState({ load, isEmpty = () => false, empty, loadingText, children }) {
  if (load.status === 'loading') return <Loading text={loadingText} />;
  if (load.status === 'error') {
    return (
      <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-4 text-red-900">
        <p>{load.error?.message}</p>
        <Button variant="secondary" className="mt-3" onClick={load.retry}>
          Try again
        </Button>
      </div>
    );
  }
  if (isEmpty(load.data)) return <div className="rounded-md border border-dashed border-stone-300 p-4 text-stone-700">{empty}</div>;
  return children(load.data);
}

/** Money: the most important thing on the screen, aligned right with even-width digits. */
export function Amount({ paise, className = '' }) {
  return <span className={`whitespace-nowrap text-right font-semibold tabular-nums ${className}`}>{formatPaise(Math.abs(paise))}</span>;
}

export function PageTitle({ children }) {
  return <h1 className="text-2xl font-semibold break-words text-stone-900">{children}</h1>;
}

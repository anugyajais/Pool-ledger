import { useState } from 'react';
import { Link } from 'react-router';
import PrivacyNote from '../components/PrivacyNote.jsx';
import { Button, Field, FormError, Notice, PageTitle, cardClass, fieldErrorsFrom } from '../components/ui.jsx';
import { api } from '../lib/api.js';

// Short examples of the accepted formats, from the made-up files in sample-data/.
const CSV_EXAMPLE = `Date,Narration,Ref No,Debit,Credit
18/12/2026,UPI-SPICE HUB RESTAURANT,635210000101,1350.00,
21/12/2026,UPI-ROHAN,635510000105,,500.00`;

const SMS_EXAMPLE = `Rs.1350.00 debited from A/c XX1234 on 18-12-26 to VPA spicehub@demobank. UPI Ref 635210000101. -Demo Bank
Rs.875.50 spent on Card XX4321 at DAILY BASKET on 21-12-26. -Demo Bank`;

export default function Import() {
  const [summary, setSummary] = useState(null);

  return (
    <>
      <PageTitle>Import payments</PageTitle>
      <PrivacyNote />

      <div className="mt-6">
        <Notice>{summary && <ImportSummary summary={summary} />}</Notice>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <ImportForm
          title="Upload a bank CSV"
          help="One file at a time, up to 1 MB. Columns: Date (DD/MM/YYYY), Narration, Ref No, Debit, Credit. Put amounts with commas in quotes."
          example={CSV_EXAMPLE}
          button="Upload and import"
          onDone={setSummary}
          send={(form) => {
            const body = new FormData();
            const file = form.get('file');
            if (file && file.size > 0) body.append('file', file);
            return api('/imports/csv', { method: 'POST', body });
          }}
        >
          {(errors) => <Field label="Bank statement (CSV file)" name="file" type="file" accept=".csv,text/csv" error={errors.file} />}
        </ImportForm>

        <ImportForm
          title="Paste messages"
          help="One message per line. Bank debit and credit messages for UPI, and card spend messages."
          example={SMS_EXAMPLE}
          button="Import messages"
          onDone={setSummary}
          send={(form) => api('/imports/sms', { method: 'POST', body: { text: form.get('text') } })}
        >
          {(errors) => <Field label="Messages" name="text" as="textarea" rows={6} error={errors.text} />}
        </ImportForm>
      </div>
    </>
  );
}

function ImportForm({ title, help, example, button, send, onDone, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError(null);
    onDone(null);
    try {
      onDone(await send(new FormData(formElement)));
      formElement.reset();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`${cardClass} min-w-0 space-y-3`} noValidate>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-sm text-stone-700">{help}</p>
      <div>
        <p className="text-sm font-medium text-stone-800">Example</p>
        {/* Lines are never broken: the box scrolls sideways instead. tabIndex lets the keyboard scroll it. */}
        <pre
          tabIndex={0}
          aria-label={`Example for: ${title}`}
          className="mt-1 overflow-x-auto rounded bg-stone-100 p-2 text-xs text-stone-800"
        >
          {example}
        </pre>
      </div>
      {children(fieldErrorsFrom(error))}
      <FormError error={error} />
      <Button type="submit" busy={busy} busyText="Importing…">
        {button}
      </Button>
    </form>
  );
}

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The import result in plain words. */
function ImportSummary({ summary }) {
  const { added, duplicates, needsReview, errors } = summary;
  return (
    <div className="space-y-2">
      <p className="font-semibold">Import finished.</p>
      <ul className="list-disc pl-5">
        <li>Added: {count(added, 'new payment', 'new payments')}.</li>
        <li>Hidden as duplicates: {count(duplicates, 'payment', 'payments')}.</li>
        <li>Waiting for your review: {count(needsReview, 'payment', 'payments')}.</li>
        <li>Lines that could not be read: {errors.length}.</li>
      </ul>
      {needsReview > 0 && (
        <p>
          <Link to="/inbox" className="font-medium text-teal-800 underline">
            Review {count(needsReview, 'payment', 'payments')} in your inbox
          </Link>
        </p>
      )}
      {errors.length > 0 && (
        <div>
          <p className="font-medium">These lines were skipped:</p>
          <ul className="mt-1 space-y-1">
            {errors.map((error) => (
              <li key={error.line} className="break-words">
                Line {error.line}: {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

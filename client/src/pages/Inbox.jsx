import { useState } from 'react';
import { Link } from 'react-router';
import { PaymentDetails, directionLabel, reasonLabel, sourceLabel } from '../components/Payment.jsx';
import PrivacyNote from '../components/PrivacyNote.jsx';
import ShareDialog from '../components/ShareDialog.jsx';
import { Amount, Button, FormError, LoadState, Notice, PageTitle, cardClass } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatDate } from '../lib/format.js';
import { useLoad } from '../lib/useLoad.js';

const FILTERS = [
  { value: 'new', label: 'New', empty: 'No new payments. Import a bank statement or paste messages to add some.' },
  { value: 'personal', label: 'Personal', empty: 'Nothing is marked as personal. Use "Personal" on a new payment to keep it out of the way.' },
  { value: 'shared', label: 'Shared', empty: 'Nothing is shared yet. Share a payment you made from the New list.' },
  { value: 'duplicate', label: 'Duplicates', empty: 'No payments are hidden as duplicates.' },
];

export default function Inbox() {
  const [filter, setFilter] = useState('new');
  const review = useLoad('/transactions?status=needs_review');
  const list = useLoad(`/transactions?status=${filter}`);

  // One action at a time per payment: its buttons are disabled while it runs.
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  const [sharing, setSharing] = useState(null); // the payment whose Share dialog is open

  function handleShared(groupName) {
    setSharing(null);
    setError(null);
    setMessage(`Shared with ${groupName}.`);
    review.refresh();
    list.refresh();
  }

  /** Sends one change, then loads both lists again from the server instead of guessing the new state. */
  async function act(paymentId, request, doneMessage) {
    setSavingId(paymentId);
    setMessage('');
    setError(null);
    try {
      await request();
      setMessage(doneMessage);
    } catch (err) {
      setError(err);
    } finally {
      setSavingId(null);
      // Load again even after a failure (for example a 409), so the lists match the server.
      review.refresh();
      list.refresh();
    }
  }

  const decide = (payment, decision, doneMessage) =>
    act(payment.id, () => api(`/transactions/${payment.id}/review`, { method: 'POST', body: { decision } }), doneMessage);
  const setStatus = (payment, status, doneMessage) =>
    act(payment.id, () => api(`/transactions/${payment.id}`, { method: 'PATCH', body: { status } }), doneMessage);

  const current = FILTERS.find((f) => f.value === filter);

  return (
    <>
      <PageTitle>Inbox</PageTitle>
      <PrivacyNote />

      <div className="mt-4 space-y-2">
        <Notice>{message}</Notice>
        <FormError error={error} />
      </div>

      <section className="mt-6" aria-labelledby="review-heading">
        <h2 id="review-heading" className="text-lg font-semibold">
          Needs your review
        </h2>
        <p className="text-sm text-stone-700">These look like a payment you already have. Are they the same?</p>
        <div className="mt-3">
          <LoadState
            load={review}
            isEmpty={(data) => data.transactions.length === 0}
            empty="Nothing needs a review right now."
          >
            {(data) => (
              <ul className="space-y-4">
                {data.transactions.map((payment) => (
                  <li key={payment.id} className={cardClass}>
                    {/* Side by side on wider screens, stacked on a phone. */}
                    <div className="grid gap-3 md:grid-cols-2">
                      <PaymentDetails payment={payment} title="New payment" />
                      {payment.duplicateOf ? (
                        <PaymentDetails payment={payment.duplicateOf} title="Looks like this one" />
                      ) : (
                        <p className="text-sm text-stone-700">The matching payment is no longer available.</p>
                      )}
                    </div>
                    <p className="mt-3 text-sm text-stone-700">Why: {reasonLabel(payment.duplicateReason)}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        busy={savingId === payment.id}
                        onClick={() => decide(payment, 'duplicate', 'Hidden as a duplicate.')}
                      >
                        Same payment, hide this one
                      </Button>
                      <Button
                        variant="secondary"
                        disabled={savingId === payment.id}
                        onClick={() => decide(payment, 'keep', 'Kept both payments.')}
                      >
                        Different, keep both
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </LoadState>
        </div>
      </section>

      <section className="mt-10" aria-labelledby="payments-heading">
        <h2 id="payments-heading" className="text-lg font-semibold">
          Your payments
        </h2>
        <fieldset className="mt-2">
          <legend className="text-sm text-stone-700">Show</legend>
          <div className="mt-1 flex flex-wrap gap-x-5 gap-y-2">
            {FILTERS.map((f) => (
              <label key={f.value} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="filter"
                  value={f.value}
                  checked={filter === f.value}
                  onChange={() => setFilter(f.value)}
                />
                {f.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-4">
          <LoadState load={list} isEmpty={(data) => data.transactions.length === 0} empty={<EmptyHint filter={current} />}>
            {(data) => (
              <ul className="space-y-3">
                {data.transactions.map((payment) => (
                  <PaymentRow key={payment.id} payment={payment}>
                    <PaymentActions
                      payment={payment}
                      saving={savingId === payment.id}
                      setStatus={setStatus}
                      decide={decide}
                      share={setSharing}
                    />
                  </PaymentRow>
                ))}
              </ul>
            )}
          </LoadState>
        </div>
      </section>

      <ShareDialog payment={sharing} onClose={() => setSharing(null)} onShared={handleShared} />
    </>
  );
}

function EmptyHint({ filter }) {
  return (
    <p>
      {filter.empty}{' '}
      {filter.value === 'new' && (
        <Link to="/import" className="text-teal-800 underline">
          Go to Import
        </Link>
      )}
    </p>
  );
}

function PaymentRow({ payment, children }) {
  // A duplicate explains what it matched, which needs the full width below.
  const isDuplicate = payment.status === 'duplicate';
  return (
    <li className={cardClass}>
      {/* Phone: details, then buttons below. Wider screens: everything on one row, amount last. */}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{payment.description || 'No description'}</p>
          <p className="text-sm text-stone-600">
            {formatDate(payment.occurredOn)} · {sourceLabel(payment.source)}
          </p>
        </div>
        <p className="text-right sm:order-last sm:min-w-28">
          <Amount paise={payment.amountPaise} className="text-lg" />
          <span className="block text-sm text-stone-700">{directionLabel(payment.direction)}</span>
        </p>
        {!isDuplicate && <div className="w-full sm:w-auto">{children}</div>}
      </div>
      {isDuplicate && <div className="mt-3">{children}</div>}
    </li>
  );
}

/** The buttons for one payment, which depend on its status and direction. */
function PaymentActions({ payment, saving, setStatus, decide, share }) {
  if (payment.status === 'new') {
    return (
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {/* Only money paid out can be shared; money received has no Share button. */}
        {payment.direction === 'debit' && (
          <Button disabled={saving} onClick={() => share(payment)}>
            Share
          </Button>
        )}
        <Button variant="secondary" busy={saving} onClick={() => setStatus(payment, 'personal', 'Marked as personal.')}>
          Personal
        </Button>
        {/* A payment the person kept earlier can be hidden again, in case that was a mistake. */}
        {payment.duplicateOf && (
          <Button variant="secondary" disabled={saving} onClick={() => decide(payment, 'duplicate', 'Hidden as a duplicate.')}>
            Hide as duplicate
          </Button>
        )}
      </div>
    );
  }
  if (payment.status === 'personal') {
    return (
      <div className="flex sm:justify-end">
        <Button variant="secondary" busy={saving} onClick={() => setStatus(payment, 'new', 'Moved back to new.')}>
          Move back to new
        </Button>
      </div>
    );
  }
  if (payment.status === 'duplicate') {
    return (
      <div className="space-y-2 text-sm">
        {payment.duplicateOf && (
          <p className="break-words text-stone-700">
            Matched: {payment.duplicateOf.description || 'No description'}, {formatDate(payment.duplicateOf.occurredOn)},{' '}
            {sourceLabel(payment.duplicateOf.source).toLowerCase()}.
          </p>
        )}
        <p className="text-stone-700">Why: {reasonLabel(payment.duplicateReason)}</p>
        <Button variant="secondary" busy={saving} onClick={() => decide(payment, 'keep', 'Kept as a separate payment.')}>
          Keep this one too
        </Button>
      </div>
    );
  }
  if (payment.status === 'shared') return <p className="text-sm text-stone-700">Shared with a group.</p>;
  return null;
}

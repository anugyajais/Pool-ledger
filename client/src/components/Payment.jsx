import { formatDate } from '../lib/format.js';
import { Amount } from './ui.jsx';

export const sourceLabel = (source) => (source === 'csv' ? 'Bank statement' : 'Message');
export const directionLabel = (direction) => (direction === 'debit' ? 'Paid' : 'Received');

const REASONS = {
  same_reference: 'Same reference number, amount and direction.',
  reference_conflict: 'Same reference number, but a different amount or direction.',
  similar_amount_and_date: 'Same amount and direction within one day, and at least one has no reference number.',
};
export const reasonLabel = (reason) => REASONS[reason] ?? 'It looks like another payment.';

/** One payment with every detail, used for the side-by-side review. */
export function PaymentDetails({ payment, title }) {
  return (
    <div className="min-w-0 rounded-md border border-stone-200 bg-stone-50 p-3">
      <h3 className="text-sm font-semibold text-stone-800">{title}</h3>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-stone-600">From</dt>
        <dd>{sourceLabel(payment.source)}</dd>
        <dt className="text-stone-600">Date</dt>
        <dd>{formatDate(payment.occurredOn)}</dd>
        <dt className="text-stone-600">Description</dt>
        <dd className="break-words">{payment.description || 'No description'}</dd>
        <dt className="text-stone-600">Amount</dt>
        <dd>
          <Amount paise={payment.amountPaise} /> <span className="text-stone-700">{directionLabel(payment.direction).toLowerCase()}</span>
        </dd>
        <dt className="text-stone-600">Reference</dt>
        <dd className="break-all">{payment.reference ?? 'None'}</dd>
      </dl>
    </div>
  );
}

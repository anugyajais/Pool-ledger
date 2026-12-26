import mongoose from 'mongoose';
import { Transaction } from '../models/Transaction.js';
import { AppError } from '../utils/AppError.js';

const transactionNotFound = () => new AppError(404, 'NOT_FOUND', 'Payment not found.');

// Which statuses each change may start from.
const REVIEWABLE = { status: { $in: ['needs_review', 'duplicate'] } }; // also lets the user bring back a payment hidden automatically
// Undoes "keep": a new payment can be hidden again, but only if it once matched an earlier payment.
const KEPT_DUPLICATE = { status: 'new', duplicateOf: { $ne: null } };
const PATCH_FROM = { personal: { status: 'new' }, new: { status: 'personal' } };

/** The private inbox: only the logged-in person's payments, newest first. */
export async function listTransactions(ownerId, status) {
  const filter = { ownerId, ...(status && { status }) };
  const transactions = await Transaction.find(filter)
    .sort({ occurredOn: -1, _id: -1 })
    .populate(duplicateOfFor(ownerId));
  return transactions.map(toPublicTransaction);
}

/** decision "duplicate" hides the payment; "keep" makes it a normal new payment. */
export function reviewTransaction(ownerId, transactionId, decision) {
  if (decision === 'keep') return changeStatus(ownerId, transactionId, REVIEWABLE, 'new');
  return changeStatus(ownerId, transactionId, { $or: [REVIEWABLE, KEPT_DUPLICATE] }, 'duplicate');
}

/** Only personal <-> new. An unsure payment cannot skip its review this way. */
export function setTransactionStatus(ownerId, transactionId, status) {
  return changeStatus(ownerId, transactionId, PATCH_FROM[status], status);
}

/**
 * One update that also checks the owner and the current status, so two quick clicks cannot conflict.
 * Only the status changes: duplicateOf and duplicateReason stay as a record.
 */
async function changeStatus(ownerId, transactionId, allowedFrom, newStatus) {
  if (!mongoose.isValidObjectId(transactionId)) throw transactionNotFound();

  const updated = await Transaction.findOneAndUpdate(
    { _id: transactionId, ownerId, ...allowedFrom },
    { status: newStatus },
    { returnDocument: 'after' },
  ).populate(duplicateOfFor(ownerId));
  if (updated) return toPublicTransaction(updated);

  // Nothing matched: either it is not this person's payment (404) or it is in the wrong status (409).
  if (!(await Transaction.exists({ _id: transactionId, ownerId }))) throw transactionNotFound();
  throw new AppError(409, 'INVALID_STATUS', 'This payment cannot be changed from its current status.');
}

/** duplicateOf holds the matching payment, for the side-by-side review. Only ever the same owner's. */
function duplicateOfFor(ownerId) {
  return { path: 'duplicateOf', match: { ownerId } };
}

function toPublicTransaction(transaction) {
  return {
    ...describePayment(transaction),
    status: transaction.status,
    duplicateReason: transaction.duplicateReason,
    duplicateOf: transaction.duplicateOf ? describePayment(transaction.duplicateOf) : null,
  };
}

function describePayment(transaction) {
  return {
    id: transaction.id,
    source: transaction.source,
    occurredOn: transaction.occurredOn,
    amountPaise: transaction.amountPaise,
    direction: transaction.direction,
    description: transaction.description,
    reference: transaction.reference,
  };
}

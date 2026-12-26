import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

export const STATUSES = ['new', 'needs_review', 'duplicate', 'personal', 'shared'];

const transactionSchema = new mongoose.Schema({
  ownerId: { type: ObjectId, ref: 'User', required: true },
  batchId: { type: ObjectId, ref: 'ImportBatch', required: true },
  source: { type: String, enum: ['csv', 'sms'], required: true },
  occurredOn: { type: String, required: true }, // YYYY-MM-DD, so time zones cannot move it to another day
  amountPaise: { type: Number, required: true },
  direction: { type: String, enum: ['debit', 'credit'], required: true },
  description: { type: String, default: '' },
  reference: { type: String, default: null },
  status: { type: String, enum: STATUSES, required: true },
  // The earlier payment this one matched, and why. Kept after a review as a record.
  duplicateOf: { type: ObjectId, ref: 'Transaction', default: null },
  duplicateReason: { type: String, default: null },
});

// The duplicate check looks payments up by reference, and by amount and date.
transactionSchema.index({ ownerId: 1, reference: 1 });
transactionSchema.index({ ownerId: 1, amountPaise: 1, occurredOn: 1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);

import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const shareSchema = new mongoose.Schema(
  {
    userId: { type: ObjectId, ref: 'User', required: true },
    sharePaise: { type: Number, required: true },
  },
  { _id: false },
);

// No reference field is stored here, and the description has long numbers masked
// (see expense.service.js), so a bank reference is never shown to the group.
const expenseSchema = new mongoose.Schema({
  groupId: { type: ObjectId, ref: 'Group', required: true, index: true },
  // Unique: one payment can be shared once, even if two requests arrive together.
  transactionId: { type: ObjectId, ref: 'Transaction', required: true, unique: true },
  paidBy: { type: ObjectId, ref: 'User', required: true },
  description: { type: String, default: '' },
  occurredOn: { type: String, required: true },
  amountPaise: { type: Number, required: true },
  shares: { type: [shareSchema], required: true },
});

export const Expense = mongoose.model('Expense', expenseSchema);

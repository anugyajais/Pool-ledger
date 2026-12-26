import mongoose from 'mongoose';
import { Expense } from '../models/Expense.js';
import { Transaction } from '../models/Transaction.js';
import { splitEqually } from '../pipeline/split.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/dbErrors.js';

// Six or more digits in a row: a bank reference, an account number or a phone number.
const LONG_NUMBER = /\d{6,}/g;

const paymentNotFound = () => new AppError(404, 'NOT_FOUND', 'Payment not found.');
const notShareable = () =>
  new AppError(409, 'NOT_SHAREABLE', 'Only a new payment you made (money out) can be shared, and only once.');

/**
 * Shares one of the user's payments with a group they belong to, split equally.
 * `group` comes from findGroupForMember, so membership has already been checked.
 */
export async function shareTransaction(group, userId, { transactionId, memberIds }) {
  const sharers = sharersInJoiningOrder(group, memberIds);

  // Step 1: one update that checks owner, status and direction. Of two requests at the same
  // moment, only one can change "new" to "shared"; the other finds nothing and gets 409.
  if (!mongoose.isValidObjectId(transactionId)) throw paymentNotFound();
  const payment = await Transaction.findOneAndUpdate(
    { _id: transactionId, ownerId: userId, status: 'new', direction: 'debit' },
    { status: 'shared' },
    { returnDocument: 'after' },
  );
  if (!payment) {
    // Someone else's payment looks the same as one that does not exist.
    if (!(await Transaction.exists({ _id: transactionId, ownerId: userId }))) throw paymentNotFound();
    throw notShareable();
  }

  // Step 2: create the expense. If that fails, put the payment back to "new" so it is not stuck.
  try {
    const expense = await Expense.create({
      groupId: group._id,
      transactionId: payment._id,
      paidBy: userId,
      // A bank narration can repeat the reference or contain a phone-number UPI id. The group
      // sees it with long numbers masked; the owner's own payment keeps the full text.
      description: payment.description.replace(LONG_NUMBER, 'XXXX'),
      occurredOn: payment.occurredOn,
      amountPaise: payment.amountPaise,
      shares: splitEqually(payment.amountPaise, sharers),
    });
    return toPublicExpense(expense);
  } catch (err) {
    // A duplicate key means an expense for this payment already exists, so it really is shared.
    if (isDuplicateKeyError(err)) throw notShareable();
    await Transaction.updateOne({ _id: payment._id, status: 'shared' }, { status: 'new' });
    throw err;
  }
}

export async function listExpenses(group) {
  const expenses = await Expense.find({ groupId: group._id }).sort({ occurredOn: -1, _id: -1 });
  return expenses.map(toPublicExpense);
}

/**
 * Checks the chosen people and puts them in the order they joined the group,
 * so leftover paise never depend on the order the ids were sent in.
 */
function sharersInJoiningOrder(group, memberIds) {
  const groupMemberIds = group.members.map(String);
  const chosen = new Set(memberIds);
  if (chosen.size !== memberIds.length) {
    throw new AppError(400, 'INVALID_MEMBERS', 'Choose each person only once.');
  }
  if (memberIds.some((id) => !groupMemberIds.includes(id))) {
    throw new AppError(400, 'INVALID_MEMBERS', 'Everyone sharing the cost must be a member of this group.');
  }
  return groupMemberIds.filter((id) => chosen.has(id));
}

/**
 * What the group sees. The reference field is not stored on an expense, and long numbers in the
 * description are masked when it is created, so a bank reference cannot appear here.
 */
function toPublicExpense(expense) {
  return {
    id: expense.id,
    description: expense.description,
    occurredOn: expense.occurredOn,
    amountPaise: expense.amountPaise,
    paidBy: String(expense.paidBy),
    shares: expense.shares.map((share) => ({ userId: String(share.userId), sharePaise: share.sharePaise })),
  };
}

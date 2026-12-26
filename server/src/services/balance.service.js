import { Expense } from '../models/Expense.js';
import { Settlement } from '../models/Settlement.js';
import { computeBalances, suggestPayments } from '../pipeline/settle.js';
import { AppError } from '../utils/AppError.js';

/**
 * Balances and suggested payments for a group, worked out from its expenses and settlements
 * every time. Nothing is stored, so they can never disagree with the expenses.
 * `group` comes from findGroupForMember, so membership has already been checked.
 */
export async function getBalances(group) {
  const [expenses, settlements] = await Promise.all([
    Expense.find({ groupId: group._id }).lean(),
    Settlement.find({ groupId: group._id }).lean(),
  ]);
  await group.populate('members', 'name');

  // The pipeline compares ids as text.
  const memberIds = group.members.map((member) => member.id);
  const balances = computeBalances(
    memberIds,
    expenses.map((expense) => ({
      paidBy: String(expense.paidBy),
      amountPaise: expense.amountPaise,
      shares: expense.shares.map((share) => ({ userId: String(share.userId), sharePaise: share.sharePaise })),
    })),
    settlements.map((settlement) => ({
      from: String(settlement.from),
      to: String(settlement.to),
      amountPaise: settlement.amountPaise,
    })),
  );

  return {
    // In joining order, with names.
    balances: group.members.map((member) => ({
      userId: member.id,
      name: member.name,
      balancePaise: balances[member.id],
    })),
    suggestedPayments: suggestPayments(balances),
  };
}

/**
 * Records that `from` paid `to`. A payment may be larger than the current debt:
 * the balance then simply goes the other way.
 */
export async function recordSettlement(group, userId, { from, to, amountPaise }) {
  const memberIds = group.members.map(String);
  if (!memberIds.includes(from) || !memberIds.includes(to)) {
    throw new AppError(400, 'INVALID_MEMBERS', 'Both people must be members of this group.');
  }
  if (userId !== from && userId !== to) {
    throw new AppError(403, 'FORBIDDEN', 'Only the person paying or the person being paid can record a payment.');
  }

  const settlement = await Settlement.create({ groupId: group._id, from, to, amountPaise });
  return {
    id: settlement.id,
    from: String(settlement.from),
    to: String(settlement.to),
    amountPaise: settlement.amountPaise,
  };
}

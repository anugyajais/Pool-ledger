import { notImplemented } from '../utils/notImplemented.js';

/**
 * Positive means the group owes this person. Negative means this person owes the group.
 * @param {string[]} _memberIds
 * @param {{ paidBy: string, amountPaise: number, shares: { userId: string, sharePaise: number }[] }[]} _expenses
 * @param {{ from: string, to: string, amountPaise: number }[]} _settlements
 * @returns {Record<string, number>}
 */
export function computeBalances(_memberIds, _expenses, _settlements) {
  return notImplemented('T7');
}

/**
 * Repeatedly matches the biggest debtor with the biggest creditor (ties broken by id).
 * Gives at most n - 1 payments for n people. This is not always the smallest possible number.
 * Throws an Error if the balances do not add up to zero.
 * @param {Record<string, number>} _balances
 * @returns {{ from: string, to: string, amountPaise: number }[]}
 */
export function suggestPayments(_balances) {
  return notImplemented('T7');
}

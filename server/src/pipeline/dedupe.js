import { notImplemented } from '../utils/notImplemented.js';

/**
 * Compares one new transaction with the ones the same person already has.
 * The rules are in docs/PLAN.md under "Duplicate rules".
 *
 * @param {object} _candidate  A ParsedTransaction plus `batchId`
 * @param {object[]} _existing ParsedTransactions plus `id` and `batchId`
 * @returns {{ result: 'unique' }
 *   | { result: 'duplicate', matchId: string, reason: 'same_reference' }
 *   | { result: 'possible_duplicate', matchId: string, reason: 'similar_amount_and_date'|'reference_conflict' }}
 */
export function classifyTransaction(_candidate, _existing) {
  return notImplemented('T3');
}

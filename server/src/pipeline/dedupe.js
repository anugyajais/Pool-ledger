const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Compares one new transaction with the ones the same person already has.
 * The rules are in docs/PLAN.md under "Duplicate rules". Pure: reads its inputs and never changes them.
 *
 * @param {object} candidate  A ParsedTransaction plus `batchId`
 * @param {object[]} existing ParsedTransactions plus `id`, `batchId` and optionally `status`
 * @returns {{ result: 'unique' }
 *   | { result: 'duplicate', matchId: string, reason: 'same_reference' }
 *   | { result: 'possible_duplicate', matchId: string, reason: 'similar_amount_and_date'|'reference_conflict' }}
 */
export function classifyTransaction(candidate, existing) {
  let possibleMatch = null;

  for (const other of existing) {
    // Payments already marked as duplicates are skipped.
    if (other.status === 'duplicate') continue;

    const match = compareWith(candidate, other);
    // A certain duplicate wins over an unsure one, so stop at the first.
    if (match.result === 'duplicate') return match;
    // Remember the first unsure match, but keep looking for a certain one.
    if (match.result === 'possible_duplicate' && !possibleMatch) possibleMatch = match;
  }

  return possibleMatch ?? { result: 'unique' };
}

/** Applies the five rules to one pair of payments. */
function compareWith(candidate, other) {
  const sameMoney = candidate.amountPaise === other.amountPaise && candidate.direction === other.direction;

  if (hasReference(candidate) && hasReference(other)) {
    if (candidate.reference === other.reference) {
      // Rule 1: same reference, amount and direction.
      if (sameMoney) return { result: 'duplicate', matchId: other.id, reason: 'same_reference' };
      // Rule 2: same reference but a different amount or direction.
      return { result: 'possible_duplicate', matchId: other.id, reason: 'reference_conflict' };
    }
    // Rule 3: both have references and they differ.
    return { result: 'unique' };
  }

  // Rule 5: rule 4 does not apply inside one import.
  if (candidate.batchId === other.batchId) return { result: 'unique' };

  // Rule 4: at least one has no reference, same amount and direction, at most one day apart.
  if (sameMoney && daysApart(candidate.occurredOn, other.occurredOn) <= 1) {
    return { result: 'possible_duplicate', matchId: other.id, reason: 'similar_amount_and_date' };
  }
  return { result: 'unique' };
}

/** null, undefined and an empty string all mean "no reference". */
function hasReference(transaction) {
  return Boolean(transaction.reference);
}

/** Whole days between two YYYY-MM-DD dates. Date.parse reads them as UTC midnight, so time zones cannot shift them. */
function daysApart(a, b) {
  return Math.abs(Date.parse(a) - Date.parse(b)) / ONE_DAY_MS;
}

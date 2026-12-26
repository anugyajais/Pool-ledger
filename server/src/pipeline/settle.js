/**
 * Positive means the group owes this person. Negative means this person owes the group.
 * Worked out from scratch every time, so it can never disagree with the expenses.
 * @param {string[]} memberIds
 * @param {{ paidBy: string, amountPaise: number, shares: { userId: string, sharePaise: number }[] }[]} expenses
 * @param {{ from: string, to: string, amountPaise: number }[]} settlements
 * @returns {Record<string, number>}
 */
export function computeBalances(memberIds, expenses, settlements) {
  const balances = Object.fromEntries(memberIds.map((id) => [id, 0]));
  const add = (id, amount) => {
    balances[id] = (balances[id] ?? 0) + amount;
  };

  for (const expense of expenses) {
    add(expense.paidBy, expense.amountPaise); // the payer is owed the whole amount...
    for (const share of expense.shares) add(share.userId, -share.sharePaise); // ...and each sharer owes their share
  }
  for (const settlement of settlements) {
    add(settlement.from, settlement.amountPaise); // paying reduces what you owe
    add(settlement.to, -settlement.amountPaise); // being paid reduces what you are owed
  }
  return balances;
}

/**
 * Repeatedly matches the biggest debtor with the biggest creditor (ties broken by id).
 * Each payment clears at least one person and the last clears two, so n people need at most n - 1 payments.
 * This is not always the smallest possible number: see docs/tasks/T7-report.md for an example.
 * Throws an Error if the balances do not add up to zero.
 * @param {Record<string, number>} balances
 * @returns {{ from: string, to: string, amountPaise: number }[]}
 */
export function suggestPayments(balances) {
  const total = Object.values(balances).reduce((sum, amount) => sum + amount, 0);
  if (total !== 0) throw new Error('Balances must add up to zero');

  const left = { ...balances }; // a copy, so the input is not changed
  const payments = [];
  while (true) {
    const from = biggest(left, -1);
    const to = biggest(left, 1);
    if (!from || !to) break; // both are missing together, because the balances add up to zero

    const amountPaise = Math.min(-left[from], left[to]);
    payments.push({ from, to, amountPaise });
    left[from] += amountPaise;
    left[to] -= amountPaise;
  }
  return payments;
}

/**
 * The id with the largest amount on one side: sign -1 for debtors, 1 for creditors.
 * Ids are checked in sorted order and only a strictly larger amount replaces the best,
 * so a tie goes to the smaller id and the result is always the same.
 */
function biggest(balances, sign) {
  let best = null;
  for (const id of Object.keys(balances).sort()) {
    const amount = balances[id] * sign;
    if (amount > 0 && (best === null || amount > balances[best] * sign)) best = id;
  }
  return best;
}

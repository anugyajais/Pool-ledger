import { describe, expect, it } from 'vitest';
import { computeBalances, suggestPayments } from '../../src/pipeline/settle.js';

const MEMBERS = ['asha', 'meera', 'rohan'];
const expense = (paidBy, amountPaise, [asha, rohan, meera]) => ({
  paidBy,
  amountPaise,
  shares: [
    { userId: 'asha', sharePaise: asha },
    { userId: 'rohan', sharePaise: rohan },
    { userId: 'meera', sharePaise: meera },
  ],
});

// The four shared bills in sample-data/: dinner, electricity, groceries and broadband.
const SAMPLE = [
  expense('asha', 135000, [45000, 45000, 45000]),
  expense('asha', 240000, [80000, 80000, 80000]),
  expense('asha', 87550, [29184, 29183, 29183]),
  expense('rohan', 120000, [40000, 40000, 40000]),
];

// Remove `.skip` when you start T7.
describe.skip('T7: balances', () => {
  it('works out who is owed and who owes', () => {
    expect(computeBalances(MEMBERS, SAMPLE, [])).toEqual({ asha: 268366, rohan: -74183, meera: -194183 });
  });

  it('counts payments that were already made', () => {
    const paid = [{ from: 'meera', to: 'asha', amountPaise: 194183 }];
    expect(computeBalances(MEMBERS, SAMPLE, paid)).toEqual({ asha: 74183, rohan: -74183, meera: 0 });
  });

  it('includes members with no expenses', () => {
    expect(computeBalances(MEMBERS, [], [])).toEqual({ asha: 0, meera: 0, rohan: 0 });
  });
});

describe.skip('T7: suggested payments', () => {
  it('settles the sample group in two payments', () => {
    expect(suggestPayments({ asha: 268366, rohan: -74183, meera: -194183 })).toEqual([
      { from: 'meera', to: 'asha', amountPaise: 194183 },
      { from: 'rohan', to: 'asha', amountPaise: 74183 },
    ]);
  });

  it('skips the middle person: A owes B, B owes C, so A pays C', () => {
    expect(suggestPayments({ a: -20000, b: 0, c: 20000 })).toEqual([{ from: 'a', to: 'c', amountPaise: 20000 }]);
  });

  it('returns nothing when everyone is settled', () => {
    expect(suggestPayments({ a: 0, b: 0 })).toEqual([]);
  });

  it('always clears every balance in at most n - 1 payments', () => {
    const balances = { a: 700, b: -300, c: -900, d: 450, e: 125, f: -75 };
    const payments = suggestPayments(balances);
    const after = { ...balances };
    for (const { from, to, amountPaise } of payments) {
      expect(amountPaise).toBeGreaterThan(0);
      after[from] += amountPaise;
      after[to] -= amountPaise;
    }
    expect(Object.values(after).every((value) => value === 0)).toBe(true);
    expect(payments.length).toBeLessThanOrEqual(Object.keys(balances).length - 1);
  });

  it('refuses balances that do not add up to zero', () => {
    expect(() => suggestPayments({ a: 100, b: -99 })).toThrow();
  });
});

import { describe, expect, it } from 'vitest';
import { classifyTransaction } from '../../src/pipeline/dedupe.js';

const tx = (changes = {}) => ({
  source: 'csv',
  occurredOn: '2026-12-20',
  amountPaise: 87550,
  direction: 'debit',
  description: 'DAILY BASKET',
  reference: null,
  batchId: 'csv-batch',
  ...changes,
});
const saved = (id, changes) => ({ id, ...tx(changes) });
const fromSms = (changes) => tx({ source: 'sms', batchId: 'sms-batch', ...changes });

// Remove `.skip` when you start T3.
describe('T3: duplicate rules', () => {
  it('is unique when there is nothing to compare with', () => {
    expect(classifyTransaction(tx(), [])).toEqual({ result: 'unique' });
  });

  it('rule 1: same reference, amount and direction is a duplicate, whatever the date', () => {
    const existing = [saved('a', { reference: '111' })];
    const candidate = fromSms({ reference: '111', occurredOn: '2026-12-24' });
    expect(classifyTransaction(candidate, existing)).toEqual({
      result: 'duplicate',
      matchId: 'a',
      reason: 'same_reference',
    });
  });

  it.each([
    ['amount', { amountPaise: 100 }],
    ['direction', { direction: 'credit' }],
  ])('rule 2: same reference but a different %s goes to review', (_name, change) => {
    const existing = [saved('a', { reference: '111' })];
    expect(classifyTransaction(fromSms({ reference: '111', ...change }), existing)).toEqual({
      result: 'possible_duplicate',
      matchId: 'a',
      reason: 'reference_conflict',
    });
  });

  it('rule 3: two different references are never duplicates', () => {
    const existing = [saved('a', { reference: '111' })];
    expect(classifyTransaction(tx({ reference: '222' }), existing)).toEqual({ result: 'unique' });
  });

  it.each(['2026-12-19', '2026-12-20', '2026-12-21'])(
    'rule 4: no reference, same amount, on %s (within one day) goes to review',
    (occurredOn) => {
      expect(classifyTransaction(fromSms({ occurredOn }), [saved('a')])).toEqual({
        result: 'possible_duplicate',
        matchId: 'a',
        reason: 'similar_amount_and_date',
      });
    },
  );

  it('rule 4 also applies when only one side has a reference', () => {
    const existing = [saved('a', { reference: '111' })];
    expect(classifyTransaction(fromSms(), existing).result).toBe('possible_duplicate');
  });

  it('counts one day correctly across a year end', () => {
    const existing = [saved('a', { occurredOn: '2026-12-31' })];
    expect(classifyTransaction(fromSms({ occurredOn: '2027-01-01' }), existing).result).toBe('possible_duplicate');
  });

  it.each([
    ['two days apart', { occurredOn: '2026-12-22' }],
    ['a different amount', { amountPaise: 87551 }],
    ['the other direction', { direction: 'credit' }],
  ])('is unique with %s', (_name, change) => {
    expect(classifyTransaction(fromSms(change), [saved('a')])).toEqual({ result: 'unique' });
  });

  it('rule 5: two similar rows in the same import are two real payments', () => {
    expect(classifyTransaction(tx(), [saved('a')])).toEqual({ result: 'unique' });
  });

  it('prefers a certain match over a possible one', () => {
    const existing = [saved('maybe'), saved('sure', { reference: '111' })];
    expect(classifyTransaction(fromSms({ reference: '111' }), existing)).toMatchObject({
      result: 'duplicate',
      matchId: 'sure',
    });
  });
});

// Cases agreed with Anugya when T3 was approved.
describe('T3: agreed edge cases', () => {
  it('skips payments already marked as duplicates', () => {
    const hidden = saved('hidden', { reference: '111', status: 'duplicate' });
    const candidate = fromSms({ reference: '111' });

    expect(classifyTransaction(candidate, [hidden])).toEqual({ result: 'unique' });
    // With the original present, the match points at the original, not at its hidden copy.
    expect(classifyTransaction(candidate, [hidden, saved('original', { reference: '111' })])).toEqual({
      result: 'duplicate',
      matchId: 'original',
      reason: 'same_reference',
    });
  });
});

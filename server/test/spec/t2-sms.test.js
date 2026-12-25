import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSms } from '../../src/pipeline/parseSms.js';

const sample = (name) => readFileSync(new URL(`../../../sample-data/${name}`, import.meta.url), 'utf8');

// Remove `.skip` when you start T2.
describe.skip('T2: pasted messages', () => {
  it('reads UPI and card messages and reports the OTP message', () => {
    const { transactions, errors } = parseSms(sample('asha-sms.txt'));

    expect(transactions).toHaveLength(3);
    expect(transactions[0]).toEqual({
      source: 'sms',
      occurredOn: '2026-12-18',
      amountPaise: 135000,
      direction: 'debit',
      description: 'spicehub@demobank',
      reference: '635210000101',
    });
    expect(transactions[1]).toMatchObject({
      occurredOn: '2026-12-21',
      amountPaise: 87550,
      description: 'DAILY BASKET',
      reference: null,
    });

    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(4);
  });

  it('never repeats the text of an unreadable message, because it may be private', () => {
    const { errors } = parseSms('123456 is your OTP for login.');
    expect(errors[0].message).not.toContain('123456');
  });

  it('recognises money received', () => {
    const { transactions } = parseSms(sample('rohan-sms.txt'));
    expect(transactions[1]).toMatchObject({
      direction: 'credit',
      amountPaise: 30000,
      description: 'meera@demobank',
      reference: '635410000202',
    });
  });

  it('ignores blank lines but keeps the original line numbers', () => {
    const { transactions, errors } = parseSms('\n\nhello\n');
    expect(transactions).toEqual([]);
    expect(errors.map((e) => e.line)).toEqual([3]);
  });

  it('reports a message with an impossible date', () => {
    const text = 'Rs.10.00 spent on Card XX4321 at DAILY BASKET on 31-02-26. -Demo Bank';
    expect(parseSms(text)).toMatchObject({ transactions: [], errors: [{ line: 1 }] });
  });
});

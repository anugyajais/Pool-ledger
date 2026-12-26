import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSms } from '../../src/pipeline/parseSms.js';

const sample = (name) => readFileSync(new URL(`../../../sample-data/${name}`, import.meta.url), 'utf8');

// Remove `.skip` when you start T2.
describe('T2: pasted messages', () => {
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

// Cases agreed with Anugya when T2 was approved.
describe('T2: agreed edge cases', () => {
  const basketCard = 'Rs.875.50 spent on Card XX4321 at DAILY BASKET on 21-12-26. -Demo Bank';
  const wheelsCard = 'Rs.250.00 spent on Card XX4321 at SHOP ON WHEELS on 23-12-26. -Demo Bank';

  it('reads a shop name that contains "ON"', () => {
    expect(parseSms(wheelsCard)).toEqual({
      transactions: [
        {
          source: 'sms',
          occurredOn: '2026-12-23',
          amountPaise: 25000,
          direction: 'debit',
          description: 'SHOP ON WHEELS',
          reference: null,
        },
      ],
      errors: [],
    });
  });

  // The signature pattern at the end would swallow the second message, losing a payment silently.
  it('reports two card messages pasted on one line', () => {
    const { transactions, errors } = parseSms(`${basketCard} ${wheelsCard}`);
    expect(transactions).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ line: 1, message: expect.stringMatching(/more than one message/) });
  });

  it('reports two UPI messages pasted on one line', () => {
    const debit =
      'Rs.400.00 debited from A/c XX1111 on 24-12-26 to VPA bakery@demobank. UPI Ref 635710000301. -Demo Bank';
    const credit =
      'Rs.150.00 credited to A/c XX1111 on 24-12-26 from VPA kiran@demobank. UPI Ref 635710000302. -Demo Bank';
    const { transactions, errors } = parseSms(`${debit} ${credit}`);
    expect(transactions).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ line: 1, message: expect.stringMatching(/more than one message/) });
  });
});

// docs/tasks/T2-fix.md: a second message written another way used to be swallowed by the signature.
describe('T2 fix: second message written another way', () => {
  const first = 'Rs.250.00 spent on Card XX4321 at SHOP ON WHEELS on 23-12-26. -Demo Bank';

  it.each(['Rs. 90', 'rs.90', 'INR 90'])('reports a second message starting "%s"', (start) => {
    const second = `${start}.00 debited from A/c XX1111 on 24-12-26 to VPA teastall@demobank. UPI Ref 635710000303. -Demo Bank`;
    const { transactions, errors } = parseSms(`${first} ${second}`);
    expect(transactions).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ line: 1, message: expect.stringMatching(/more than one message/) });
  });

  // The two-message check does not count these starts. The shop name used to stretch over the
  // first message's date and signature, merging two card messages into one wrong payment.
  it.each(['Rupees 90', '₹90'])('reports a second card message starting "%s"', (start) => {
    const second = `${start}.00 spent on Card XX4321 at TEA STALL on 24-12-26. -Demo Bank`;
    const { transactions, errors } = parseSms(`${first} ${second}`);
    expect(transactions).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(1);
  });
});

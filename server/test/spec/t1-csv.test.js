import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseAmountToPaise } from '../../src/pipeline/money.js';
import { parseBankCsv } from '../../src/pipeline/parseCsv.js';

const sample = (name) => readFileSync(new URL(`../../../sample-data/${name}`, import.meta.url), 'utf8');
const HEADER = 'Date,Narration,Ref No,Debit,Credit';

// Remove `.skip` when you start T1.
describe('T1: amounts', () => {
  it.each([
    ['1350.00', 135000],
    ['2,400.00', 240000],
    ['1,00,000', 10000000],
    ['20', 2000],
    ['0.5', 50],
    // 1.15 * 100 is 114.99999999999999 in JavaScript, so plain multiplication is not enough.
    ['1.15', 115],
    [' 875.50 ', 87550],
  ])('reads "%s" as %i paise', (text, paise) => {
    expect(parseAmountToPaise(text)).toBe(paise);
  });

  it.each(['', 'abc', '0', '0.00', '-50', '10.999', '1.2.3'])('rejects "%s"', (text) => {
    expect(parseAmountToPaise(text)).toBeNull();
  });
});

describe('T1: bank CSV', () => {
  it('reads the good rows of the sample and reports the bad one', () => {
    const { transactions, errors } = parseBankCsv(sample('asha-bank.csv'));

    expect(transactions).toHaveLength(6);
    expect(transactions[1]).toEqual({
      source: 'csv',
      occurredOn: '2026-12-19',
      amountPaise: 240000,
      direction: 'debit',
      description: 'UPI-CITY ELECTRICITY BOARD',
      reference: '635310000102',
    });
    expect(transactions[2].reference).toBeNull();
    expect(transactions[5]).toMatchObject({ direction: 'credit', amountPaise: 50000 });

    expect(errors).toHaveLength(1);
    expect(errors[0].line).toBe(8);
  });

  it('accepts a file saved by Excel, with a BOM and Windows line endings', () => {
    const text = `\uFEFF${HEADER}\r\n18/12/2026,Dinner,1,100,\r\n`;
    expect(parseBankCsv(text).transactions).toHaveLength(1);
  });

  it('rejects impossible dates and rows with both or neither amount', () => {
    const text = [HEADER, '31/02/2026,A,1,10,', '18/12/2026,B,2,10,10', '18/12/2026,C,3,,'].join('\n');
    const { transactions, errors } = parseBankCsv(text);
    expect(transactions).toEqual([]);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4]);
  });

  it('says which column is missing', () => {
    expect(() => parseBankCsv('Date,Narration,Debit,Credit\n18/12/2026,A,10,')).toThrow(/Ref No/);
  });
});

// Cases agreed with Anugya when T1 was approved.
describe('T1: agreed edge cases', () => {
  it('checks where the commas are', () => {
    expect(parseAmountToPaise('1,000,000')).toBe(100000000);
    expect(parseAmountToPaise('12,34')).toBeNull();
  });

  it('reports a row with values past the last column', () => {
    // An unquoted credit of 2,400.00 splits into "2" and "400.00". It must not be read as ₹2.
    const text = [HEADER, '21/12/2026,A,1,,2,400.00', '21/12/2026,B,2,10,,'].join('\n');
    const { transactions, errors } = parseBankCsv(text);
    expect(errors.map((e) => e.line)).toEqual([2]);
    // A trailing empty cell, which Excel sometimes adds, is fine.
    expect(transactions).toHaveLength(1);
  });

  it('drops a reference that Excel turned into 6.3521E+11', () => {
    const { transactions } = parseBankCsv(`${HEADER}\n18/12/2026,A,6.3521E+11,10,`);
    expect(transactions[0].reference).toBeNull();
  });

  it('gives a clear message for an unclosed quote', () => {
    expect(() => parseBankCsv(`${HEADER}\n18/12/2026,"A,1,10,`)).toThrow(/unclosed quote/);
  });
});

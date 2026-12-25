import { notImplemented } from '../utils/notImplemented.js';

/**
 * Reads a bank statement with the columns Date, Narration, Ref No, Debit, Credit.
 * Dates are DD/MM/YYYY. Throws an Error if a required column is missing.
 * @param {string} _text
 * @returns {import('./types.js').ParseResult}
 */
export function parseBankCsv(_text) {
  return notImplemented('T1');
}

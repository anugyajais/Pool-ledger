import { parse } from 'csv-parse/sync';
import { toIsoDate } from './dates.js';
import { parseAmountToPaise } from './money.js';

const REQUIRED_COLUMNS = ['Date', 'Narration', 'Ref No', 'Debit', 'Credit'];
const DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/; // DD/MM/YYYY, leading zeros optional
// Excel shows long numbers such as 635210000101 as 6.3521E+11. The lost digits cannot be recovered.
const DAMAGED_REFERENCE = /^\d+(\.\d+)?E\+\d+$/i;

/**
 * Reads a bank statement with the columns Date, Narration, Ref No, Debit, Credit.
 * Dates are DD/MM/YYYY. Throws an Error if a required column is missing or a quote is never closed.
 * @param {string} text
 * @returns {import('./types.js').ParseResult}
 */
export function parseBankCsv(text) {
  const [header, ...rows] = readRecords(text);
  const headerCells = header ? header.record : [];

  // Where each required column sits in this file.
  const columns = {};
  for (const name of REQUIRED_COLUMNS) {
    const index = headerCells.indexOf(name);
    if (index === -1) throw new Error(`The CSV is missing the "${name}" column`);
    columns[name] = index;
  }

  const transactions = [];
  const errors = [];
  for (const { record, info } of rows) {
    const result = parseRow(record, columns, headerCells.length);
    if (result.error) errors.push({ line: info.lines, message: result.error });
    else transactions.push(result.transaction);
  }
  return { transactions, errors };
}

/** Splits the file into rows of trimmed cells. Each row comes with the line number where it ends. */
function readRecords(text) {
  try {
    return parse(text, {
      bom: true, // Excel adds a byte-order mark at the start
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true, // a short or long row becomes a row error below, not a failed file
      info: true,
    });
  } catch (err) {
    if (err.code === 'CSV_QUOTE_NOT_CLOSED') {
      throw new Error('The CSV has an unclosed quote ("), so the rest of the file cannot be read', {
        cause: err,
      });
    }
    throw err;
  }
}

/** Returns { transaction } for a good row, or { error } with a message for a bad one. */
function parseRow(cells, columns, headerLength) {
  // An unquoted 2,400.00 is split into "2" and "400.00", which pushes a value past the last column.
  if (cells.slice(headerLength).some((cell) => cell !== '')) {
    return { error: 'The row has more values than the header. Amounts with commas must be in quotes' };
  }
  const cell = (name) => cells[columns[name]] ?? '';

  const occurredOn = parseDate(cell('Date'));
  if (!occurredOn) return { error: 'Date must be a real date written as DD/MM/YYYY' };

  const debit = cell('Debit');
  const credit = cell('Credit');
  if ((debit === '') === (credit === '')) {
    return { error: 'Exactly one of Debit or Credit must be filled in' };
  }

  const amountPaise = parseAmountToPaise(debit || credit);
  if (amountPaise === null) {
    return { error: 'Amount must be a positive number with at most two decimals' };
  }

  const reference = cell('Ref No');
  return {
    transaction: {
      source: 'csv',
      occurredOn,
      amountPaise,
      direction: debit ? 'debit' : 'credit',
      description: cell('Narration'),
      reference: reference === '' || DAMAGED_REFERENCE.test(reference) ? null : reference,
    },
  };
}

/** "18/12/2026" becomes "2026-12-18". Returns null for other formats and impossible dates. */
function parseDate(text) {
  const match = DATE.exec(text);
  if (!match) return null;
  const [, day, month, year] = match.map(Number);
  return toIsoDate(year, month, day);
}

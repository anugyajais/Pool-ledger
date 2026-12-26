import { toIsoDate } from './dates.js';
import { parseAmountToPaise } from './money.js';

/**
 * One entry per message format. Every pattern names the same parts (amount, date, party and
 * optionally reference), so a fourth format is one more entry here and nothing else changes.
 * The masked account or card (\S+) is matched but never captured, so it is never stored.
 * The bank's signature at the end (-[A-Za-z][A-Za-z ]*) can only be letters and spaces,
 * so it can never swallow an amount or a second message.
 */
const FORMATS = [
  {
    // Rs.1350.00 debited from A/c XX1234 on 18-12-26 to VPA spicehub@demobank. UPI Ref 635210000101. -Demo Bank
    direction: 'debit',
    pattern:
      /^Rs\.(?<amount>[\d,.]+) debited from A\/c \S+ on (?<date>\d{2}-\d{2}-\d{2}) to VPA (?<party>\S+)\. UPI Ref (?<reference>\d+)\. -[A-Za-z][A-Za-z ]*$/,
  },
  {
    // Rs.300.00 credited to A/c XX9876 on 20-12-26 from VPA meera@demobank. UPI Ref 635410000202. -Demo Bank
    direction: 'credit',
    pattern:
      /^Rs\.(?<amount>[\d,.]+) credited to A\/c \S+ on (?<date>\d{2}-\d{2}-\d{2}) from VPA (?<party>\S+)\. UPI Ref (?<reference>\d+)\. -[A-Za-z][A-Za-z ]*$/,
  },
  {
    // Rs.875.50 spent on Card XX4321 at DAILY BASKET on 21-12-26. -Demo Bank
    // The shop name is one character at a time, each checked not to start a DD-MM-YY date
    // ((?!\d{2}-\d{2}-\d{2}) looks ahead without using up any text). So a shop name can never contain
    // a date and cannot stretch over this message's date into a second message. It stops at the
    // " on " before the date, so SHOP ON WHEELS stays whole.
    direction: 'debit',
    pattern:
      /^Rs\.(?<amount>[\d,.]+) spent on Card \S+ at (?<party>(?:(?!\d{2}-\d{2}-\d{2}).)+?) on (?<date>\d{2}-\d{2}-\d{2})\. -[A-Za-z][A-Za-z ]*$/,
  },
];

// The start of an amount: "Rs.90", "Rs. 90", "Rs 90", "rs.90" or "INR 90", in any case.
// Seeing it twice means two messages were pasted on one line.
const MESSAGE_START = /\b(?:Rs\.?|INR) ?\d/gi;

/**
 * Reads pasted bank or UPI messages, one message per line. Dates are DD-MM-YY.
 * A message that matches no known format is reported as an error, never guessed.
 * Error messages never repeat the line, because it could contain an OTP or an account number.
 * @param {string} text
 * @returns {import('./types.js').ParseResult}
 */
export function parseSms(text) {
  const transactions = [];
  const errors = [];

  text.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.replace(/\s+/g, ' ').trim(); // pasting often adds extra spaces
    if (line === '') return;

    const result = parseMessage(line);
    if (result.error) errors.push({ line: index + 1, message: result.error });
    else transactions.push(result.transaction);
  });

  return { transactions, errors };
}

/** Returns { transaction } for a readable message, or { error } with a message for anything else. */
function parseMessage(line) {
  // Check for a second message first, so the error says what is wrong instead of "does not match".
  if ((line.match(MESSAGE_START) ?? []).length > 1) {
    return { error: 'This line seems to contain more than one message. Put each message on its own line' };
  }

  const format = FORMATS.find((f) => f.pattern.test(line));
  if (!format) return { error: 'This line does not match a known bank or UPI message format' };
  const { amount, date, party, reference } = line.match(format.pattern).groups;

  const amountPaise = parseAmountToPaise(amount);
  if (amountPaise === null) {
    return { error: 'Amount must be a positive number with at most two decimals' };
  }

  const [day, month, shortYear] = date.split('-').map(Number);
  const occurredOn = toIsoDate(2000 + shortYear, month, day);
  if (!occurredOn) return { error: 'Date must be a real date written as DD-MM-YY' };

  return {
    transaction: {
      source: 'sms',
      occurredOn,
      amountPaise,
      direction: format.direction,
      description: party,
      reference: reference ?? null, // card messages have no reference
    },
  };
}

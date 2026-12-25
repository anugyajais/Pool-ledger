import { notImplemented } from '../utils/notImplemented.js';

/**
 * Reads pasted bank or UPI messages, one message per line. Dates are DD-MM-YY.
 * A message that matches no known format is reported as an error, never guessed.
 * @param {string} _text
 * @returns {import('./types.js').ParseResult}
 */
export function parseSms(_text) {
  return notImplemented('T2');
}

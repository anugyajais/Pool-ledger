import { notImplemented } from '../utils/notImplemented.js';

/**
 * Splits an amount equally. Leftover paise go one each to the first members,
 * so the shares always add up to exactly the total.
 * @param {number} _totalPaise
 * @param {string[]} _memberIds
 * @returns {{ userId: string, sharePaise: number }[]}
 */
export function splitEqually(_totalPaise, _memberIds) {
  return notImplemented('T6');
}

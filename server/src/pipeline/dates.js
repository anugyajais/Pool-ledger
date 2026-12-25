/**
 * Builds a YYYY-MM-DD string, or returns null if that day does not exist (such as 31 February).
 * Each parser reads its own date format and passes the numbers here.
 * @param {number} year   Four digits, such as 2026
 * @param {number} month  1 to 12
 * @param {number} day    1 to 31
 * @returns {string|null}
 */
export function toIsoDate(year, month, day) {
  // JavaScript rolls impossible dates forward (31 Feb becomes 3 Mar), so build the date and check it did not move.
  const date = new Date(Date.UTC(year, month - 1, day));
  const unchanged =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return unchanged ? date.toISOString().slice(0, 10) : null;
}

// Either plain digits ("2400") or comma groups ("2,400", "1,00,000", "1,000,000"):
// the last group has 3 digits and earlier groups 2 or 3. Then up to two decimals.
const AMOUNT = /^(\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.(\d{1,2}))?$/;

/**
 * Converts text such as "1,250.50" to whole paise (125050).
 * Returns null for anything that is not a positive amount with at most two decimals.
 * @param {string} text
 * @returns {number|null}
 */
export function parseAmountToPaise(text) {
  const match = AMOUNT.exec(String(text).trim());
  if (!match) return null;

  // Read rupees and paise as two whole numbers, so no decimal arithmetic is involved.
  const rupees = Number(match[1].replaceAll(',', ''));
  const paise = Number((match[2] ?? '').padEnd(2, '0')); // "5" means 50 paise
  const total = rupees * 100 + paise;

  return total > 0 && Number.isSafeInteger(total) ? total : null;
}

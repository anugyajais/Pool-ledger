const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const indianDigits = new Intl.NumberFormat('en-IN'); // 268366 rupees -> "2,68,366"

/**
 * 268366 paise -> "₹2,683.66". Built from whole numbers, so no decimal arithmetic is involved.
 * Pass the size of an amount and write "owes" or "gets back" next to it.
 */
export function formatPaise(paise) {
  const size = Math.abs(paise);
  const paisePart = size % 100;
  const rupees = (size - paisePart) / 100;
  const sign = paise < 0 ? '-' : '';
  return `${sign}₹${indianDigits.format(rupees)}.${String(paisePart).padStart(2, '0')}`;
}

/** "2026-12-20" -> "20 Dec 2026". The text is split, not read as a Date, so no time zone can move the day. */
export function formatDate(isoDate) {
  const [year, month, day] = isoDate.split('-');
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

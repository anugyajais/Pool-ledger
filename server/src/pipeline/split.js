/**
 * Splits an amount equally. Leftover paise go one each to the first members,
 * so the shares always add up to exactly the total.
 * Example: 10000 between three is 3334, 3333, 3333.
 * @param {number} totalPaise
 * @param {string[]} memberIds  In the order that should get the leftover paise first
 * @returns {{ userId: string, sharePaise: number }[]}
 */
export function splitEqually(totalPaise, memberIds) {
  if (memberIds.length === 0) throw new Error('Cannot split between nobody');

  const base = Math.floor(totalPaise / memberIds.length);
  const leftover = totalPaise % memberIds.length; // always fewer than the number of members

  return memberIds.map((userId, index) => ({
    userId,
    sharePaise: index < leftover ? base + 1 : base,
  }));
}

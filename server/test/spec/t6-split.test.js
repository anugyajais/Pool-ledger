import { describe, expect, it } from 'vitest';
import { splitEqually } from '../../src/pipeline/split.js';

// Remove `.skip` when you start T6.
describe.skip('T6: equal split', () => {
  it('gives leftover paise to the first members', () => {
    expect(splitEqually(10000, ['a', 'b', 'c'])).toEqual([
      { userId: 'a', sharePaise: 3334 },
      { userId: 'b', sharePaise: 3333 },
      { userId: 'c', sharePaise: 3333 },
    ]);
  });

  it('always adds up to the total', () => {
    for (let total = 7; total < 200; total += 1) {
      for (let people = 1; people <= 7; people += 1) {
        const ids = Array.from({ length: people }, (_, i) => `m${i}`);
        const sum = splitEqually(total, ids).reduce((acc, share) => acc + share.sharePaise, 0);
        expect(sum).toBe(total);
      }
    }
  });

  it('refuses to split between nobody', () => {
    expect(() => splitEqually(100, [])).toThrow();
  });
});

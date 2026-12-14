import { describe, expect, it } from 'vitest';
import { DAYS } from '../src/config';
import { daysOf, TIES, TOPICS } from '../src/heartstrings';

describe('heartstrings', () => {
  it('names each topic with a single word, through at least two different days', () => {
    for (const [word, days] of Object.entries(TOPICS)) {
      expect(word).toMatch(/^\p{L}+$/u);
      expect(days.length).toBeGreaterThanOrEqual(2);
      expect(new Set(days).size).toBe(days.length);
      for (const d of days) expect(Number.isInteger(d) && d >= 1 && d < DAYS).toBe(true);
    }
  });

  it('joins neighbouring days of a topic, one string per pair, carrying every topic between them', () => {
    const keys = TIES.map((t) => `${t.a}-${t.b}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of TIES) expect(t.a).toBeLessThan(t.b);
    for (const [word, days] of Object.entries(TOPICS))
      for (let i = 1; i < days.length; i++) {
        const [a, b] = [days[i - 1], days[i]].sort((x, y) => x - y);
        expect(TIES.find((t) => t.a === a && t.b === b)?.words).toContain(word);
      }
  });

  it('lists a topic’s days in order', () => {
    expect(daysOf('vietnam')).toBe('5, 6 and 8');
  });
});

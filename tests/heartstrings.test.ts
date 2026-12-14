import { describe, expect, it } from 'vitest';
import { DAYS } from '../src/config';
import { daysOf, TIES, TOPICS } from '../src/heartstrings';

const topicDays = [...new Set(Object.values(TOPICS).flat())];

describe('heartstrings', () => {
  it('names each topic with a single word, touching at least two different days', () => {
    for (const [word, days] of Object.entries(TOPICS)) {
      expect(word).toMatch(/^\p{L}+$/u);
      expect(days.length).toBeGreaterThanOrEqual(2);
      expect(new Set(days).size).toBe(days.length);
      for (const d of days) expect(Number.isInteger(d) && d >= 1 && d < DAYS).toBe(true);
    }
  });

  it('joins every topic day in one tree, each string sharing at least one topic', () => {
    expect(TIES.length).toBe(topicDays.length - 1);
    const up = new Map(topicDays.map((d) => [d, d]));
    const root = (d: number): number => (up.get(d) === d ? d : root(up.get(d)!));
    for (const t of TIES) {
      expect(t.words.length).toBeGreaterThan(0);
      expect(root(t.a)).not.toBe(root(t.b)); // no loops
      up.set(root(t.a), root(t.b));
    }
    for (const d of topicDays) expect(root(d)).toBe(root(topicDays[0]));
  });

  it('lists the days a topic’s strings reach, in order', () => {
    const t = TIES[0];
    expect(daysOf(t.words[0])).toMatch(new RegExp(`\\b${t.a}\\b.*\\b${t.b}\\b`));
  });
});

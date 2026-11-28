import { describe, expect, it } from 'vitest';
import { currentUnlocked, dateIn, unlockedCount } from '../src/date';

const on = (year: number, month: number, day: number) => unlockedCount({ year, month, day }, 2026);

describe('unlocked days', () => {
  it('counts through December and holds at 25', () => {
    expect(on(2026, 11, 30)).toBe(0);
    expect(on(2026, 12, 1)).toBe(1);
    expect(on(2026, 12, 24)).toBe(24);
    expect(on(2026, 12, 25)).toBe(25);
    expect(on(2026, 12, 31)).toBe(25);
    expect(on(2027, 1, 1)).toBe(25);
    expect(on(2025, 12, 25)).toBe(0);
  });
  it('reads the date in a chosen zone', () => {
    const now = new Date('2026-12-01T03:00:00Z');
    expect(dateIn('America/New_York', now)).toEqual({ year: 2026, month: 11, day: 30 });
    expect(dateIn('Asia/Tokyo', now)).toEqual({ year: 2026, month: 12, day: 1 });
  });
  it('honors ?preview and ?day in any build', () => {
    expect(currentUnlocked('?preview')).toBe(25);
    expect(currentUnlocked('?day=9')).toBe(9);
    expect(currentUnlocked('?day=99')).toBe(25);
    expect(currentUnlocked('?day=0')).toBe(0);
    expect(currentUnlocked('?day=x')).toBe(unlockedCount(dateIn()));
    expect(currentUnlocked('?test')).toBe(unlockedCount(dateIn()));
  });
});

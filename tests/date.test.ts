import { describe, expect, it } from 'vitest';
import { currentUnlocked, dateIn, formatWait, unlockedCount, unlocksAt } from '../src/date';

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

describe('countdown', () => {
  it('formats a wait from days down to seconds', () => {
    expect(formatWait((2 * 86400 + 5 * 3600 + 120) * 1000)).toBe('2d 5h');
    expect(formatWait((3 * 3600 + 12 * 60 + 9) * 1000)).toBe('3h 12m');
    expect(formatWait((12 * 60 + 5) * 1000)).toBe('12m 05s');
    expect(formatWait(39_200)).toBe('40s');
    expect(formatWait(-5)).toBe('0s');
  });

  it('finds midnight in a given zone', () => {
    // New York is UTC-5 in December: midnight there is 05:00 UTC.
    expect(new Date(unlocksAt(5, 2026, 'America/New_York')).toISOString()).toBe('2026-12-05T05:00:00.000Z');
    expect(new Date(unlocksAt(1, 2026, 'Asia/Tokyo')).toISOString()).toBe('2026-11-30T15:00:00.000Z');
    expect(new Date(unlocksAt(9, 2026, 'UTC')).toISOString()).toBe('2026-12-09T00:00:00.000Z');
  });

  it('agrees with the unlocked count either side of midnight', () => {
    const zone = 'Australia/Sydney';
    const at = unlocksAt(7, 2026, zone);
    expect(unlockedCount(dateIn(zone, new Date(at - 1000)), 2026)).toBe(6);
    expect(unlockedCount(dateIn(zone, new Date(at)), 2026)).toBe(7);
  });
});

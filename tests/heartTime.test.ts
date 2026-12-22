import { describe, expect, it } from 'vitest';
import { heartDue, serverTime } from '../src/heartTime';

describe('heart clock', () => {
  it('reads the server time off a Date header', () => {
    expect(serverTime('Fri, 25 Dec 2026 00:00:05 GMT')).toBe(Date.UTC(2026, 11, 25, 0, 0, 5));
    expect(serverTime(null)).toBeNull();
    expect(serverTime('soon')).toBeNull();
  });

  it('opens the heart from midnight starting December 25 in the zone', () => {
    const t = Date.UTC(2026, 11, 24, 17, 30); // 00:30 on the 25th in Phnom Penh, still the 24th in London
    expect(heartDue(t, 'Asia/Phnom_Penh')).toBe(true);
    expect(heartDue(t, 'Europe/London')).toBe(false);
    expect(heartDue(Date.UTC(2026, 11, 8), 'Asia/Phnom_Penh')).toBe(false);
    expect(heartDue(Date.UTC(2027, 0, 3), 'Asia/Phnom_Penh')).toBe(true);
  });
});

describe("the star's card", async () => {
  (globalThis as unknown as { location: { search: string } }).location ??= { search: '' };
  const { cardFor, getDay, reveal } = await import('../src/content');
  it('shows 25.md until the real day, then 26.md as day 25', () => {
    expect(cardFor(25, false)).toBe(getDay(25));
    expect(cardFor(25, false).body).toContain('reached the end');
    const real = cardFor(25, true);
    expect(real.day).toBe(25);
    expect(real.body).not.toContain('reached the end');
    expect(cardFor(24, true)).toBe(getDay(24));
  });
  it('keeps the heart out of day 23 until the real day, and until it has been seen', () => {
    expect(cardFor(23, false, true)).toBe(getDay(23));
    expect(cardFor(23, true, false)).toBe(getDay(23));
    // 23_new.md may not be there yet; day 23 then stays as it is.
    expect(cardFor(23, true, true)).toBe(reveal ?? getDay(23));
    expect(cardFor(23, true, true).day).toBe(23);
  });
});

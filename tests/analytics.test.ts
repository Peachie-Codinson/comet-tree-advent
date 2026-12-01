import { describe, expect, it } from 'vitest';
import { countUrl, counting } from '../src/analytics';

describe('analytics', () => {
  it('builds GoatCounter count URLs', () => {
    const url = new URL(countUrl('advent', { path: 'open-day-7', title: 'Day 7 opened', event: true }, { width: 390, height: 844, dpr: 3 }));
    expect(url.origin + url.pathname).toBe('https://advent.goatcounter.com/count');
    expect(url.searchParams.get('p')).toBe('open-day-7');
    expect(url.searchParams.get('t')).toBe('Day 7 opened');
    expect(url.searchParams.get('e')).toBe('true');
    expect(url.searchParams.get('s')).toBe('390,844,3');
  });
  it('counts only the real site', () => {
    expect(counting('advent', '', false)).toBe(true);
    expect(counting(undefined, '', false)).toBe(false);
    expect(counting('advent', '', true)).toBe(false);
    for (const q of ['?preview', '?day=5', '?test', '?proof']) expect(counting('advent', q, false)).toBe(false);
  });
});

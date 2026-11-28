import { config, DAYS } from './config';

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

/** The calendar date at `now` in a time zone (default: the device's own). */
export function dateIn(timeZone?: string, now = new Date()): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

/** d: how many days are unlocked. 0 before December 1, 25 from December 25 on. */
export function unlockedCount(today: CalendarDate, year = config.year) {
  if (today.year !== year) return today.year < year ? 0 : DAYS;
  return today.month < 12 ? 0 : Math.min(today.day, DAYS);
}

/** The live count, including `?preview` (any build) and `?day=N` (dev builds only). */
export function currentUnlocked(search = location.search, dev: boolean = import.meta.env.DEV) {
  const params = new URLSearchParams(search);
  if (params.has('preview')) return DAYS;
  const day = params.get('day');
  if (dev && day) {
    const n = Math.round(Number(day));
    if (Number.isFinite(n)) return Math.min(DAYS, Math.max(0, n));
  }
  return unlockedCount(dateIn(config.timezone));
}

export const opensOn = (day: number) => `December ${day}`;

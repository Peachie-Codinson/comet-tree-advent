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

/** The live count, including `?preview` (all 25) and `?day=N` (as if it were December N), in any build. */
export function currentUnlocked(search = location.search) {
  const params = new URLSearchParams(search);
  if (params.has('preview')) return DAYS;
  const day = params.get('day');
  if (day) {
    const n = Math.round(Number(day));
    if (Number.isFinite(n)) return Math.min(DAYS, Math.max(0, n));
  }
  return unlockedCount(dateIn(config.timezone));
}

export const opensOn = (day: number) => `December ${day}`;

/** Whether the unlocked count comes from the clock, not from `?preview` or `?day=N`. */
export function isLive(search = location.search) {
  const params = new URLSearchParams(search);
  return !params.has('preview') && !params.has('day');
}

/** The zone's clock reading at instant t, as if it were UTC, minus t: the zone's offset in ms. */
function offsetIn(timeZone: string, t: number) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(t));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - t;
}

/** The instant a day unlocks: midnight starting December `day`, in the zone (default: the device's). */
export function unlocksAt(day: number, year = config.year, timeZone = config.timezone) {
  if (!timeZone) return new Date(year, 11, day).getTime();
  const wall = Date.UTC(year, 11, day);
  // Twice, in case the offset itself changes across the guess.
  const first = wall - offsetIn(timeZone, wall);
  return wall - offsetIn(timeZone, first);
}

/** A wait, shortest first: "2d 5h", "3h 12m", "12m 05s", "40s". */
export function formatWait(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

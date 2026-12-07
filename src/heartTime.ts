import { config, DAYS } from './config';
import { dateIn, isLive, unlocksAt, unlockedCount } from './date';
import type { useStore } from './store';

/**
 * The heart on the star waits for the real December 25 in the viewer's zone, not the phone's clock:
 * the days unlock by the device's date, so a phone set forward can read ahead, but only the real day
 * opens the heart. The real time is the server's, read off the Date header of a request for this page.
 * Until it is known (offline, say), the star opens its card as it does without the 3D scene.
 */

/** The server's time in a response's Date header, in ms, or null if there is none. */
export function serverTime(header: string | null | undefined) {
  const t = Date.parse(header ?? '');
  return Number.isFinite(t) ? t : null;
}

/** Whether the heart may open at real time t: December 25 has begun in the zone (default: the device's). */
export function heartDue(t: number, timeZone = config.timezone) {
  return unlockedCount(dateIn(timeZone, new Date(t))) >= DAYS;
}

/** The longest setTimeout delay. */
const MAX_WAIT = 2 ** 31 - 1;

/** Checks the real time whenever the phone's date has reached the star, and lets the heart open on the day. */
export function startHeartClock(store: typeof useStore) {
  // The preview and test views show every day out of order anyway, the heart included.
  if (!isLive()) return store.setState({ heartTime: true });
  let busy = false;
  let wait = 0;
  const check = async () => {
    const s = store.getState();
    if (s.heartTime || busy || s.unlocked < DAYS) return;
    busy = true;
    let t: number | null = null;
    try {
      const res = await fetch(location.href, { method: 'HEAD', cache: 'no-store' });
      t = serverTime(res.headers.get('date'));
    } catch {
      // Offline: try again when back online, or when the page is shown again.
    }
    busy = false;
    if (t == null) return;
    if (heartDue(t)) return store.setState({ heartTime: true });
    // Set forward: check again at the real midnight, by the server's clock.
    clearTimeout(wait);
    wait = window.setTimeout(check, Math.min(MAX_WAIT, unlocksAt(DAYS) - t + 1000));
  };
  check();
  store.subscribe((now, before) => {
    if (now.unlocked !== before.unlocked) check();
  });
  addEventListener('online', check);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
}

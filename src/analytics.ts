import { config } from './config';
import type { useStore } from './store';

/**
 * Counts on GoatCounter (config.goatcounter): one visit per page load, and an event each time a
 * day's card is opened and each time it is turned over to be read. No cookies, nothing about who:
 * GoatCounter only shows totals. Sent the way its own count.js sends them, so no script is loaded.
 */

export interface Hit {
  /** A page path, or an event's name. */
  path: string;
  title: string;
  event?: boolean;
  referrer?: string;
}

export function countUrl(code: string, hit: Hit, screen?: { width: number; height: number; dpr: number }) {
  const q = new URLSearchParams({ p: hit.path, t: hit.title });
  if (hit.event) q.set('e', 'true');
  if (hit.referrer) q.set('r', hit.referrer);
  if (screen) q.set('s', `${screen.width},${screen.height},${screen.dpr}`);
  q.set('rnd', Math.random().toString(36).slice(2));
  return `https://${code}.goatcounter.com/count?${q}`;
}

/** Not counted: dev builds, and the preview and test views, which show days out of order. */
export function counting(code: string | undefined, search: string, dev: boolean) {
  const params = new URLSearchParams(search);
  return !!code && !dev && !['preview', 'day', 'test', 'proof'].some((p) => params.has(p));
}

/** Starts counting on the real site. The store is passed in, so this file imports nothing that runs. */
export function startCounting(store: typeof useStore) {
  const code = config.goatcounter;
  if (!code || !counting(code, location.search, import.meta.env.DEV)) return;
  const send = (hit: Hit) => {
    const url = countUrl(code, hit, { width: screen.width, height: screen.height, dpr: devicePixelRatio });
    new Image().src = url;
  };

  send({ path: location.pathname, title: document.title, referrer: document.referrer });

  store.subscribe((now, before) => {
    if (now.phase === before.phase || !now.openDay) return;
    const day = now.openDay;
    const name = day === 25 ? 'The star' : `Day ${day}`;
    if (now.phase === 'front' && before.phase === 'opening') send({ path: `open-day-${day}`, title: `${name} opened`, event: true });
    if (now.phase === 'reading') send({ path: `read-day-${day}`, title: `${name} read`, event: true });
  });
}

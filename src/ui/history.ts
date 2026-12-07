import { DAYS } from '../config';
import { useStore } from '../store';

const OURS = { advent: true };
const HEART = '#/heart';

export function dayFromHash(hash = location.hash): number | null {
  const m = /^#\/day\/(\d{1,2})$/.exec(hash);
  const day = m ? Number(m[1]) : 0;
  return day >= 1 && day <= DAYS ? day : null;
}

const bare = () => location.pathname + location.search;

/**
 * Opening a card pushes #/day/N, so the back gesture closes the card instead of leaving.
 * Returns the cleanup.
 */
export function startHistory() {
  const { getState, setState, subscribe } = useStore;

  // A link straight to a day: put the plain page underneath it, then open once the tree is up.
  // A link to the heart (or to day 25, which is the heart): the plain page underneath, then in to the
  // heart once the tree is up.
  if ((location.hash === HEART || dayFromHash() === DAYS) && getState().unlocked >= DAYS) {
    if (getState().view === 'drift') getState().setView('lock');
    history.replaceState(null, '', bare());
    setState({ target: DAYS, pendingOpen: DAYS });
  } else if (location.hash === HEART) history.replaceState(null, '', bare());
  const linked = dayFromHash();
  if (linked && linked !== DAYS) {
    // A link to a day is a request to read it: drift, which opens nothing, gives way to the level view.
    if (getState().view === 'drift') getState().setView('lock');
    const { unlocked } = getState();
    if (linked > unlocked) history.replaceState(null, '', bare());
    else if (!history.state?.advent) {
      history.replaceState(null, '', bare());
      history.pushState(OURS, '', `#/day/${linked}`);
    }
    setState({ target: linked, pendingOpen: linked <= unlocked ? linked : null });
  }

  const stop = subscribe((now, before) => {
    // In to the heart and back out: back (or a swipe back) from the heart goes to the tree.
    if (now.heart && !before.heart && location.hash !== HEART) history.pushState(OURS, '', HEART);
    else if (!now.heart && before.heart && location.hash === HEART) {
      if (history.state?.advent) history.back();
      else history.replaceState(null, '', bare());
    }
    if (now.phase === before.phase) return;
    if (now.phase === 'opening' && dayFromHash() !== now.openDay) {
      history.pushState(OURS, '', `#/day/${now.openDay}`);
    } else if (now.phase === 'closing' && dayFromHash() === now.openDay) {
      if (history.state?.advent) history.back();
      else history.replaceState(null, '', bare());
    } else if (before.phase === 'closing' && now.phase === 'browsing') {
      follow();
    }
  });

  /** Make the calendar match the address bar, after back, forward or a typed hash. */
  function follow() {
    const day = dayFromHash();
    const { phase, openDay, unlocked, requestOpen, requestClose, heart, leaveHeart } = getState();
    if (openDay != null) {
      if (day !== openDay && phase !== 'closing') requestClose();
    } else if (heart) {
      if (location.hash !== HEART && phase === 'browsing') leaveHeart();
    } else if (location.hash === HEART && phase === 'browsing') {
      // Forward to the heart, or its address typed in: come round to the star and in.
      if (unlocked >= DAYS) requestOpen(DAYS);
      else history.replaceState(null, '', bare());
    } else if (day && phase === 'browsing') {
      if (day > unlocked) history.replaceState(null, '', bare());
      requestOpen(day);
    }
  }

  addEventListener('popstate', follow);
  return () => {
    stop();
    removeEventListener('popstate', follow);
  };
}

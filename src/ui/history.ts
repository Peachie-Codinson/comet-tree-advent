import { DAYS } from '../config';
import { useStore } from '../store';

const OURS = { advent: true };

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
  const linked = dayFromHash();
  if (linked) {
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
    const { phase, openDay, unlocked, requestOpen, requestClose } = getState();
    if (openDay != null) {
      if (day !== openDay && phase !== 'closing') requestClose();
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

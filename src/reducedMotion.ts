import { useSyncExternalStore } from 'react';

const query = matchMedia('(prefers-reduced-motion: reduce)');

export const prefersReducedMotion = () => query.matches;

const subscribe = (cb: () => void) => {
  query.addEventListener('change', cb);
  return () => query.removeEventListener('change', cb);
};
export const useReduced = () => useSyncExternalStore(subscribe, prefersReducedMotion);

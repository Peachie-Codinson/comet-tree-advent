import { AnimatePresence } from 'motion/react';
import { isCardUp, useStore } from '../store';
import { Card } from './Card';

/** Keeps the card mounted through its fly-back. Loaded after the first frame, as its own chunk. */
export default function CardHost() {
  const day = useStore((s) => (isCardUp(s.phase) && s.phase !== 'closing' ? s.openDay : null));
  return <AnimatePresence>{day != null && <Card key={day} day={day} />}</AnimatePresence>;
}

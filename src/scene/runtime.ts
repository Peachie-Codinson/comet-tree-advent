import { litHeight } from '../geometry/helix';
import { useStore } from '../store';
import { tuning } from '../tuning';

const { target, unlocked } = useStore.getState();

/**
 * Per-frame values. They stay out of React: CameraRig writes them in useFrame and the
 * other scene parts read them in the same frame.
 */
export const rt = {
  /** Displayed carousel index. */
  s: target,
  /** How far the last change of target was, in steps. */
  jump: 0,
  /** Tree rotation φ(s) and camera height y(t(s)). */
  phi: 0,
  camY: 0,
  /** The same two for the ornament the visit started on. Layers hang still relative to these. */
  home: target,
  /** Height the garland is lit to. */
  lit: litHeight(tuning().helix, 0),
  litGoal: litHeight(tuning().helix, unlocked),
  /** 1 = the wide arrival shot, 0 = settled on an ornament. */
  wide: 1,
  /** Arrival clock in seconds. */
  clock: 0,
  /** Comet head brightness: 0 ember, 1 flared. */
  flare: 0,
  /** Seconds since the head flared, for the burst. */
  burst: 0,
  /** Time for twinkling. Frozen under reduced motion. */
  time: 0,
  /** 1 in loop mode, 0 out of it, eased between: how far the camera has settled at the loop's height. */
  level: useStore.getState().loop ? 1 : 0,
  /** 1 in drift mode, 0 out of it, eased between: the whole tree framed, turning by itself. */
  drift: useStore.getState().view === 'drift' ? 1 : 0,
  /** Extra size of the ornament whose card is out. */
  pop: 0,
  /** The canvas's width / height, which decides the ornaments' phone sizes. */
  aspect: typeof innerWidth === 'number' ? innerWidth / innerHeight : 1,
};

if (import.meta.env.DEV) (window as unknown as { rt: unknown }).rt = rt;

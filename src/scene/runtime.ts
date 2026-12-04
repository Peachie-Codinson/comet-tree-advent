import { gap } from '../geometry/carousel';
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
  /**
   * A short turn in lock (see the store's shortTurn): the tree turns from turnFrom to turnTo, the
   * angle of target turnFor, and the focus fades from sFrom to s as it goes (fade 0 to 1).
   */
  turning: false,
  turnFrom: 0,
  turnTo: 0,
  turnFor: 0,
  sFrom: target,
  fade: 1,
  /** Otherwise the turn follows s, offset by shift: whole turns, once eased to shiftGoal. */
  shift: 0,
  shiftGoal: 0,
  screw: true,
  /** The position the camera's height follows: s, except across a short turn, where it glides. */
  hs: target,
  hOff: 0,
  /**
   * The turn the sky measures from: the turn that belongs to the day in front, counted from day 1
   * on the plain tree (in the loop, on the first lap). Unlike phi it carries no extra whole turns,
   * which the tree hides but the sky, turning at its own fraction, would show.
   */
  skyPhi: Number.NaN,
  /**
   * Every sudden change of skyPhi so far (a short turn's start, a lap of the loop), summed: before
   * minus after. Each layer takes up its share and eases it away, so the sky never jumps.
   */
  skyJumps: 0,
  /** Set when s is moved in one go, so the sky counts the change as a jump. */
  teleport: false,
};

/** How much the ornament for a day is in focus, 0 to 1, fading across a short turn. */
export function focusOf(day: number, loop: boolean) {
  const at = (s: number) => Math.max(0, 1 - gap(s, day, loop));
  return rt.fade >= 1 ? at(rt.s) : at(rt.s) * rt.fade + at(rt.sFrom) * (1 - rt.fade);
}

if (import.meta.env.DEV) (window as unknown as { rt: unknown }).rt = rt;

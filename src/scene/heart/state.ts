import type { FlyRect } from '../../store';

/**
 * The heart's per-frame values, outside React, like scene/runtime.ts. The heart's own module writes
 * most of them; the camera, the star, the bloom and the input read them.
 */
export const hs = {
  /** How far the camera has come in to the heart: 0 at the tree, 1 at the heart. */
  h: 0,
  /** How open the heart is: 0 closed, 1 every pane floated out with its card showing. */
  open: 0,
  /** Where open is headed. */
  openTo: 0,
  /**
   * A pinch under way, following the fingers: 0 to 1 opens the heart, 0 to -1 pulls back toward the
   * tree. null when no pinch is under way.
   */
  pinch: null as number | null,
  /** The heart is being turned by a finger or the mouse. */
  dragging: false,
  /** The pane or the light under a point, in CSS pixels. Registered by the heart once it is up. */
  pick: null as ((x: number, y: number) => number | 'node' | null) | null,
  /** The heartstring under a point (its index in TIES), if no glass is in front of it. */
  pickString: null as ((x: number, y: number) => number | null) | null,
  /**
   * The heart's turn from where it first faced you, as a quaternion [x, y, z, w]. The sky turns with it,
   * so the heart stays put against the stars and turning the heart turns the sky.
   */
  turn: [0, 0, 0, 1] as [number, number, number, number],
  /** The day whose card, flying home, has reached its pane: the pane shows it again as the flier fades. */
  landed: null as number | null,
  /** A day's card on screen, for the card's flight out and back. 25 is the light. */
  rectOf: null as ((day: number) => FlyRect) | null,
};

/** How much of the camera's way the heart has: eased, and less while a pinch pulls back to the tree. */
export const heartView = () => {
  // Only a little: the tree, gone past the swap, stays gone until the pinch commits.
  const pull = hs.pinch != null && hs.pinch < 0 ? -hs.pinch * 0.35 : 0;
  const x = Math.max(0, hs.h * (1 - pull));
  return x * x * (3 - 2 * x);
};

/**
 * Coming in, the star flares to fill the screen; under the flare the tree goes and the heart comes. Past
 * SWAP of the way in, the tree is not drawn at all, which also spares the glass from drawing it again
 * behind each pane.
 */
export const SWAP = 0.5;
/** The flare: 0 at either end of the way in, 1 at the swap. */
export const flash = (e: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, e / (2 * SWAP))));

/**
 * Going in, the tree leans its top toward you about its base, up to LEAN radians, as if bowing the star into
 * the camera: the star rushes nearer as the camera goes in. Done by halfway, as the tree fades.
 */
export const LEAN = 0.32;
export function leanOf(e: number) {
  const x = Math.min(1, e / (SWAP + 0.1));
  return LEAN * x * x * (3 - 2 * x);
}
/** Where the star is, leaned: on the tree's axis at height H, tipped toward the camera. */
export const starAt = (H: number, lean: number) => [0, H * Math.cos(lean), H * Math.sin(lean)] as const;

if (import.meta.env.DEV) (window as unknown as { hs: unknown }).hs = hs;

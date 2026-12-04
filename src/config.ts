/**
 * Everything tunable lives here. The Leva panel in dev builds edits a live copy of
 * `tunable` (see tuning.ts); paste values you like back into this file.
 */
export const config = {
  /** The December this calendar belongs to. Before it nothing is open; after it everything is. */
  year: 2026,
  /** IANA zone that decides "today", e.g. 'America/New_York'. undefined = the viewer's device clock. */
  timezone: undefined as string | undefined,
  /** Ask for motion data on the first card opening (iOS) and nudge the background by tilt. */
  phoneTilt: true,
  /**
   * GoatCounter site code for visit and card counts: 'xyz' for https://xyz.goatcounter.com.
   * undefined = no counting.
   */
  goatcounter: 'cometadvent' as string | undefined,
};

export const tunable = {
  helix: {
    /** Height from base to star. */
    H: 8.8,
    /** Base radius. */
    R: 3.9,
    /** Turns of the garland. 3.5 breaks up the vertical columns. */
    N: 3.75,
    /** Garland below ornament 1, as a fraction of H. */
    overshoot: 0.015,
  },
  ornament: {
    /** Diameter in units of Δy, at the base and near the top. */
    base: 0.95,
    top: 0.68,
    /** Growth of the centered ornament. */
    focusScale: 2.35,
    /** On an upright phone: the size at rest, and when centered, against a wide screen's. */
    phoneRest: 1.5,
    phoneFocus: 1.75,
    /** How much the hanging ornaments swing when the tree turns, and in the breeze. 0 = still. */
    wobble: 1,
  },
  garland: {
    /** Line width at the bottom of the tail and at the star: it swells toward the head, like a comet. */
    tailWidth: 0.045,
    headWidth: 0.19,
    /** How the width grows along the line: 1 = evenly, higher = thin for longer, then swelling near the star. */
    swell: 1.9,
    sparkles: 700,
    sparkleSpread: 0.28,
  },
  camera: {
    /** Distance from the front point, at the base and at the star. */
    distance: 9.6,
    distanceTop: 16.5,
    /** tan(half vertical fov) on wide screens. Upright phones widen it to fit a neighbor per side. */
    wideTan: 0.52,
    maxTan: 0.79,
    /**
     * Loop mode's look up or down, as a fraction of half the screen: positive looks down (the tree rises on screen),
     * negative looks up (it sinks). -0.05 balances clear sky above the star against room above the Open button.
     */
    loopTilt: -0.05,
    /** Loop mode stands this much farther back: 1.2 = 20% farther. */
    loopZoom: 1.2,
    /** Drift mode: seconds for one whole turn of the tree, and how much of the screen the tree fills. */
    driftTurnSeconds: 45,
    driftFill: 0.9,
  },
  /** Fraction of the tree's turn and rise that each layer follows. */
  parallax: {
    /** Near 0: the dust barely moves while browsing and only drifts. */
    dust: { turn: 0.02, rise: 0 },
    haze: { turn: 0.35, rise: 0.2 },
    /** 0.75: a lap of the loop is four whole turns, so the sky comes round with it, seamless. */
    sky: { turn: 0.75, rise: 1.02 },
  },
  sky: {
    /** Celestial point, in degrees, placed behind the anchor day's ornament: the middle of Virgo. */
    ra: 201,
    dec: -2,
    /** Degrees to lift that point above the screen's center. */
    lift: 16,
    /** The day whose ornament Virgo sits behind: 25 frames it over the star. 0 = today. */
    anchorDay: 25,
  },
  /** Light levels. The tree should always outrank the sky. */
  balance: {
    stars: 0.85,
    virgoLines: 0.45,
    milkyWay: 0.17,
    haze: 0.21,
    dust: 0.1,
    /** How much the sky dims behind the tree: 0 = not at all, 1 = fully. */
    treeShade: 0.72,
    /** Opacity of the unlit garland and the brightness of locked rings. */
    mutedGarland: 0.35,
    mutedRing: 4.7,
  },
  bloom: { intensity: 2.45, threshold: 0, smoothing: 0.32, radius: 0.81, levels: 5 },
  carousel: { smoothTime: 0.18 },
};

export type Tunable = typeof tunable;

export const motionSpec = {
  arrivalSeconds: 1.5,
  /** A repeat visit on the same day replays the arrival faster. */
  arrivalReturnSeconds: 0.8,
  pulseSeconds: 2.4,
  flyOut: { type: 'spring', stiffness: 120, damping: 18 } as const,
  flipSeconds: 0.7,
  shrinkSeconds: 0.18,
  flyBackSeconds: 0.45,
};

export const palette = {
  skyBottom: '#070B1F',
  skyTop: '#141A3A',
  garlandMuted: '#3A4160',
  /** The comet's tail: an icy ion blue, and the near-white glints in it. */
  garlandLit: '#7ED2FF',
  garlandGlint: '#E2F5FF',
  /** The comet's head, the star: a yellow-white core in a golden halo. */
  starCore: '#FFF4C2',
  starHalo: '#FFD24A',
  starEmber: '#FFC23D',
  spark: '#FFF3D6',
  halo: '#BDE7FF',
  ornaments: ['#E5484D', '#2F9E6B', '#F2B84B', '#7CC4F5', '#A970D8', '#FF8A65'],
};

export const DAYS = 25;

/** Card height / width, matching the art (300 x 527 tarot scans). */
export const CARD_ASPECT = 527 / 300;

export const accentFor = (day: number, accent?: string) =>
  accent ?? (day === DAYS ? palette.starHalo : palette.ornaments[(day - 1) % palette.ornaments.length]);

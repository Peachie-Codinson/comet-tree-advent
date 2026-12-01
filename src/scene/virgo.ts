/**
 * Virgo as a stick figure, after H. A. Rey's way of joining the stars ("The Stars: A New Way to See
 * Them"): a maiden lying along the sky, her head to the west, one hand raised to Vindemiatrix and
 * the other holding Spica, the ear of wheat. Positions match the sky's star catalogue (J2000).
 */
export const VIRGO_STARS = {
  spica: { ra: 201.2982, dec: -11.1613, mag: 0.98 }, // α, the ear of wheat
  porrima: { ra: 190.4152, dec: -1.4494, mag: 2.74 }, // γ
  vindemiatrix: { ra: 195.5442, dec: 10.9592, mag: 2.85 }, // ε
  heze: { ra: 203.6733, dec: -0.5958, mag: 3.38 }, // ζ
  auva: { ra: 193.9009, dec: 3.3975, mag: 3.39 }, // δ
  zavijava: { ra: 177.6738, dec: 1.7647, mag: 3.59 }, // β
  v109: { ra: 221.5622, dec: 1.8929, mag: 3.73 }, // 109 Vir
  mu: { ra: 220.7651, dec: -5.6582, mag: 3.87 },
  zaniah: { ra: 184.9765, dec: -0.6668, mag: 3.89 }, // η
  nu: { ra: 176.4648, dec: 6.5294, mag: 4.04 },
  syrma: { ra: 214.0036, dec: -6.0005, mag: 4.07 }, // ι
  omicron: { ra: 181.3022, dec: 8.733, mag: 4.12 },
  tau: { ra: 210.4116, dec: 1.5445, mag: 4.23 },
  theta: { ra: 197.4875, dec: -5.539, mag: 4.38 },
  pi: { ra: 180.2183, dec: 6.6143, mag: 4.65 },
};

export type VirgoStar = keyof typeof VIRGO_STARS;

/** One joined stick figure: a head, a neck, a spine, two arms and two legs. */
export const VIRGO_LINES: [VirgoStar, VirgoStar][] = [
  // Head.
  ['zavijava', 'nu'],
  ['nu', 'omicron'],
  ['omicron', 'pi'],
  ['pi', 'zavijava'],
  // Neck and spine, down to the hips.
  ['zavijava', 'zaniah'],
  ['zaniah', 'porrima'],
  ['porrima', 'heze'],
  // The raised arm, reaching to Vindemiatrix.
  ['porrima', 'auva'],
  ['auva', 'vindemiatrix'],
  // The other arm, holding Spica, the wheat.
  ['porrima', 'theta'],
  ['theta', 'spica'],
  // Legs.
  ['heze', 'tau'],
  ['tau', 'v109'],
  ['heze', 'syrma'],
  ['syrma', 'mu'],
];

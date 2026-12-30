/** The noise in index-card stock, for `Fibre` on a phone and in a browser. */
export const FIBRE = {
  freqX: 0.55,
  freqY: 0.75,
  octaves: 3,
  seed: 7,
  // Turns coloured noise into brown fibre: fixed colour, noise only in the alpha.
  matrix: [0, 0, 0, 0, 0.45, 0, 0, 0, 0, 0.38, 0, 0, 0, 0, 0.24, 0.9, 0, 0, 0, -0.38],
};

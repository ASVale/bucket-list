/** Paper, inks and paints. */
export const colour = {
  desk: '#CFC3A6',
  paper: '#F4EBD6',
  /** The drawer: a cleaner sheet, kept folded inside. */
  card: '#F7F0DE',
  cardDark: '#E4D8BB',
  sea: '#DDE8E1',
  shallows: '#A9CCD0',
  land: '#F3E9CF',
  abroad: '#E9E3D2',
  /** Paper nobody has painted. */
  blank: '#FEFBF2',
  ink: '#3A2E1D',
  inkSoft: '#6E5F47',
  /** Small print on the drawer: 4.5 to 1 or better on `card` and on `cardDark`. */
  small: '#63553D',
  contour: '#7B4F2A',
  blankLine: '#A39577',
  water: '#8DB9C4',
  waterLine: '#3F7383',
  seaInk: '#4C7F8B',
  pencil: '#BE3427',
  biro: '#27418C',
} as const;

/**
 * Layer tints, by true height, in the way of the old half-inch maps: meadow
 * green, through buff and brown, to the pale violet of the high tops. So a low
 * park stays green however it is walked, and only the Cairngorms go white.
 */
const TINTS: readonly [metres: number, r: number, g: number, b: number][] = [
  [0, 163, 187, 133],
  [45, 184, 204, 147],
  [100, 208, 217, 158],
  [200, 229, 225, 160],
  [320, 238, 213, 145],
  [450, 229, 186, 116],
  [600, 211, 152, 91],
  [750, 187, 122, 80],
  [900, 160, 100, 84],
  [1050, 178, 146, 152],
  [1250, 232, 222, 224],
];

export type Paint = readonly [r: number, g: number, b: number];

export function tint(metres: number): Paint {
  const at = TINTS.findIndex(([height]) => height >= metres);
  if (at === 0) return TINTS[0].slice(1) as unknown as Paint;
  if (at < 0) return TINTS[TINTS.length - 1].slice(1) as unknown as Paint;
  const [low, ...from] = TINTS[at - 1];
  const [high, ...to] = TINTS[at];
  const t = (metres - low) / (high - low);
  return from.map((value, i) => Math.round(value + (to[i] - value) * t)) as unknown as Paint;
}

/** The same paint where it has pooled and dried. */
export const pooled = ([r, g, b]: Paint): Paint => [Math.round(r * 0.74), Math.round(g * 0.72), Math.round(b * 0.66)];

export const css = ([r, g, b]: Paint, alpha = 1) => (alpha === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`);

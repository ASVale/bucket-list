/**
 * The colours of the whole form. Above the waterline everything is dry: the
 * land is pale plaster, flat and quiet, and every water nobody has been in is
 * a hollow cut down into grey stone, each a little deeper than the shelf it
 * opens off. Below the line, and in every water that has been swum, the colour
 * is the water's own.
 */
export const DRY = {
  /** The sky, and the card everything stands on (the grey of the drawing Alex liked best). */
  sky: '#D8D5D2',
  skyHigh: '#BCC3CD',
  /** Land: plaster, the palest and flattest thing on the sheet. It is what the waters are cut into, and says nothing. */
  land: '#EEEAE2',
  /** The same plaster, polished: knobs and anything else that stands on the chart. */
  stone: '#F1EDE5',
  /** The floor of a lake nobody has been in, and of a hollow that is only a marker. */
  bed: '#CEC9BE',
  bedDeep: '#B4AEA1',
  /** The shadow the land throws into an empty hollow, and the light on the wall across from it. */
  shade: 'rgba(46,54,66,0.34)',
  shadeFar: 'rgba(46,54,66,0.11)',
  lit: 'rgba(255,252,244,0.85)',
  coast: '#4E5866',
  /** The line of the shore itself: lighter than any lettering, so that the land stays quiet. */
  shore: '#646E7C',
  /** The pits in a dry floor. */
  pit: '#857E70',
  /** Slate ink: lettering above the line. */
  ink: '#2B333F',
  soft: '#3C4654',
  quiet: '#6B7482',
  faint: 'rgba(60,70,84,0.16)',
  grid: 'rgba(60,70,84,0.13)',
  /** The cut where one water stops and the next begins: its dark side and its lit one. */
  limit: 'rgba(52,62,76,0.78)',
  limitLit: 'rgba(255,252,244,0.7)',
} as const;

/**
 * The floors of the dry waters, by how far down they are cut: the oceans'
 * shelf, the seas a step below it, and the gulfs, straits and sounds a step
 * below those. Two stones to each step, so that a water never has the very
 * stone of the one beside it. All of one quarry: never a rainbow.
 */
export const FLOOR = [
  ['#E1DDD3', '#DAD6CB'],
  ['#CEC9BD', '#C6C1B4'],
  ['#BEB8AB', '#B5AFA1'],
] as const;

export const WET = {
  /** Lettering under the line: the cream of the drawing. */
  cream: '#FBEBD0',
  paper: '#FFF8EA',
  sand: '#D8B98E',
  quiet: 'rgba(246,239,226,0.66)',
  rule: 'rgba(251,235,208,0.22)',
  foam: '#FFF4DE',
  /** The water the list itself lies in, when no water of its own colours it. */
  deep: '#123A40',
  deeper: '#0A2327',
  surface: '#2E6E73',
  /** Light coming down through it. */
  shaft: 'rgba(255,220,160,0.13)',
} as const;

/** The lifebuoy, and whatever is marked to be swum next. */
export const RING = {
  red: '#D8352A',
  redDeep: '#A8241C',
  white: '#F7F3EA',
  rope: '#C9BFA9',
  glow: '#FFE7A6',
} as const;

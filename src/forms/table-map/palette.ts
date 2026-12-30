/**
 * The inks and materials of the map of tables: a paper placemat printed with a
 * map of London, on a walnut table, with a menu card beside it. Three printing
 * inks on the mat (tomato, bottle green, a river wash) and sepia for lettering;
 * everything written by hand is blue biro.
 */
export const ink = {
  /** The table. */
  table: '#4E372A',
  tableDark: '#3B291F',
  tableSeam: '#2E2018',
  tableLight: '#644837',
  /** Small lettering on the wood. */
  tableLetter: '#D9C3A5',

  /** The placemat's paper. */
  mat: '#F4EAD3',
  matShade: '#E7DABC',
  matDeep: '#D8C8A4',

  /** The menu card and the guest check: whiter, stiffer stock. */
  card: '#FBF5E6',
  cardShade: '#EFE5CC',
  cardEdge: '#DCCFB0',

  /** Lettering. */
  sepia: '#2E221B',
  sepiaSoft: '#6B5A4B',
  sepiaFaint: '#9C8D79',

  /** Spot inks. */
  tomato: '#B5402B',
  tomatoDeep: '#8E2E1E',
  tomatoPale: '#E9B9A6',
  bottle: '#2F5D4A',
  park: '#C3D5A8',
  parkInk: '#4F7350',
  water: '#AFD0D6',
  waterInk: '#4E8794',
  waterDeep: '#3B6E7B',

  /** A blue biro, and the red serial number of a guest check. */
  biro: '#1E3E94',
  biroPale: '#5A74B8',
  serial: '#C2352B',

  /** The bell on the counter. */
  brass: '#C9A24A',
  brassDeep: '#8D6B24',
  brassLight: '#F3DF9E',

  /** A plate, and what lies either side of it. */
  china: '#FFFDF7',
  chinaShade: '#D9D0BF',
  chinaLine: '#B9AE9A',
  steel: '#C9CCD0',
  steelDark: '#6F7378',

  /** What a glass leaves behind. */
  wine: '#7A1F2B',
} as const;

/**
 * Rim colours for plates: printing inks that all read against white china and
 * against the cream mat. A cuisine not given one of its own takes one of these
 * by its name, so the same word is always the same colour.
 */
export const RIM_INKS = [
  '#B5402B', // tomato
  '#24445C', // indigo
  '#C98A1B', // saffron
  '#5E7F2E', // lime leaf
  '#1F6F54', // jade
  '#B9742A', // paprika
  '#2B3F7A', // French navy
  '#2E6F95', // Aegean
  '#A4532B', // terracotta
  '#8B1E3F', // pomegranate
  '#6A3F7A', // aubergine
  '#7A4E2D', // gravy
] as const;

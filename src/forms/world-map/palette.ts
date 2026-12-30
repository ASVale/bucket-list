/** The poster's card, inks and leaf. The map's own colours are its dress: `src/maps/dress/scratchMap.ts`. */
export const POSTER = {
  /** The wall behind it. */
  wall: '#141F3B',
  navy: '#1B2B4F',
  /** The back of the poster, where the key is printed. */
  key: '#111B34',
  card: '#14213D',
  /** A row lifted off the key. */
  raised: '#1A2947',
  rule: 'rgba(232,207,134,0.38)',
  faintRule: 'rgba(232,207,134,0.16)',
  gold: '#E8CF86',
  goldPale: '#F1DC9A',
  goldDeep: '#8E6B1E',
  cream: '#F4ECD2',
  soft: '#A9B4CE',
  quiet: '#7D89A6',
  /** Paint marker, for anything written on the poster by hand. */
  marker: '#FFE14D',
  pink: '#E23E7B',
  ink: '#14213D',
} as const;

/** One band of light across gold leaf. */
export const LEAF = ['#B8902F', '#F6E3A1', '#C9A341', '#FFF3C4', '#C39A35', '#F1D98A', '#A9822A'] as const;

export const WOOD = { light: '#D9AC76', mid: '#B98550', dark: '#8C5F36', grain: 'rgba(80,45,15,0.28)', shine: 'rgba(255,236,200,0.5)' } as const;

/** Colours of the foyer. From `.ai/design-system.md`, plus shades mixed from them. */
export const colour = {
  velvetLit: '#861F28',
  velvet: '#6A1522',
  velvetMid: '#3B0D14',
  velvetDark: '#22070B',
  sign: '#1A0508',
  cream: '#F6E9C9',
  ink: '#2A1A10',
  /** Small print. Darker than the mockup's #8A6B3F, which is 4.1:1 on cream. */
  print: '#765A32',
  /** The mockup's faded print: rules and ornaments only, never text. */
  faded: '#8A6B3F',
  bulb: '#FFD25E',
  bulbEdge: '#A8741A',
  rose: '#E9A3AD',
  brass: '#C99A45',
} as const;

/** Card stocks the ticket office prints on. Ink on every one is above 6:1. */
export const STOCKS = ['#F2B950', '#EF8354', '#9AD1D4', '#EBA6A8'] as const;
export type Stock = (typeof STOCKS)[number];

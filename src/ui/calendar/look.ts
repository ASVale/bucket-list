/** The colours of the painted wall and the paper on it. From `docs/mockups/calendar/month.html`. */
export const WALL = { paint: '#2E4C42', groove: '#1D352D', ridge: '#4C7063', cream: '#F4EBD3' } as const;
export const PAGE = {
  paper: '#FBF5E6',
  back: '#EFE6CF',
  edge: '#D7C9A6',
  rule: '#D9CCAC',
  ink: '#1B1B1B',
  red: '#B5242C',
  ring: '#C93A3F',
  /** A day that has not come yet. */
  ahead: '#756D5C',
  picked: '#FFE88A',
  pressed: '#FFF0A0',
  board: '#CDB98C',
} as const;
export const LEAF = { paper: '#FFFDF6', quiet: '#5E594F', pen: '#24305E' } as const;

/** Where a press can be felt while it lasts, over what is drawn under it. */
export const PRESSED = 'rgba(255, 225, 77, 0.34)';

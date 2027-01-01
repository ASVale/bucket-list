import { font } from '@/theme/fonts';

import { colors } from '../tokens';

/** Sizes the home page is laid out by. */
export const TILE = { width: 169.5, height: 128, across: 14, down: 22 } as const;
/** From this much room both sorts are on the page at once, side by side, and the one New button is the side rail's. */
export const BOTH_FROM = 880;
/** Things to do shown of each errands list. */
export const FEW = 3;

/** The corners of a button or a slip, none quite the same as another. */
export const UNEVEN = {
  borderTopLeftRadius: 11,
  borderTopRightRadius: 9,
  borderBottomRightRadius: 12,
  borderBottomLeftRadius: 8,
} as const;

/** The heading over a row of lists. */
export const HEADING = { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.4, color: colors.ink } as const;

export const ICONS = {
  move: 'M12 3V21M12 3L8.5 6.5M12 3L15.5 6.5M12 21L8.5 17.5M12 21L15.5 17.5M4 9H7M17 9H20M4 15H7M17 15H20',
  up: 'M12 20V4M12 4L6 10M12 4L18 10',
  down: 'M12 4V20M12 20L6 14M12 20L18 14',
  pin: 'M9 3H16L15 9L18 13H6L10 9ZM12 13V21',
  archive: 'M4 4H20V9H4ZM5.5 9V20H18.5V9M10 13H14',
  eye: 'M2.5 12C5 7.5 8.3 5.5 12 5.5S19 7.5 21.5 12C19 16.5 15.7 18.5 12 18.5S5 16.5 2.5 12ZM12 9A3 3 0 1 0 12 15A3 3 0 1 0 12 9',
  tick: 'M4.5 12.5L9.5 17.5L19.5 6.5',
  settings: 'M4 7H11M15 7H20M4 13H7M11 13H20M4 19H13M17 19H20M13 5V9M9 11V15M15 17V21',
  plus: 'M12 4V20M4 12H20',
  more: 'M6 12H6.01M12 12H12.01M18 12H18.01',
  on: 'M9 5L16 12L9 19',
} as const;
export type IconName = keyof typeof ICONS;

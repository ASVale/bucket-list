import { createContext, useContext, useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

/**
 * Which arrangement a screen should use, decided by the window, not the
 * device: an iPad in a narrow split view is "compact", a wide browser window
 * is "regular".
 *
 * - compact (< 600 pt): phone layout.
 * - medium (600–767 pt): the phone layout, centred, with wider margins.
 * - regular (≥ 768 pt): a different arrangement (side rail, columns,
 *   master–detail), never a stretched phone screen.
 */
export type LayoutSize = 'compact' | 'medium' | 'regular';

export interface Layout {
  size: LayoutSize;
  width: number;
  height: number;
  landscape: boolean;
  /** Sensible number of content columns for card or object grids. */
  columns: 1 | 2 | 3 | 4;
  /** Outer horizontal margin for page content. */
  gutter: number;
  /** Maximum width of a single reading column or a centred sheet. */
  measure: number;
}

export const BREAKPOINTS = { medium: 600, regular: 768, wide: 1100 } as const;

/** Pure, so it can be unit-tested and used outside React. */
export function layoutFor(width: number, height: number): Layout {
  const size: LayoutSize =
    width >= BREAKPOINTS.regular ? 'regular' : width >= BREAKPOINTS.medium ? 'medium' : 'compact';
  const columns: Layout['columns'] =
    width >= BREAKPOINTS.wide ? 4 : width >= BREAKPOINTS.regular ? 3 : width >= BREAKPOINTS.medium ? 2 : 1;
  const gutter = size === 'regular' ? 32 : size === 'medium' ? 28 : width < 360 ? 16 : 20;
  return { size, width, height, landscape: width > height, columns, gutter, measure: 560 };
}

/** How much of the window's width something beside this screen takes: the side rail, on a page opened from a tab. */
export const Aside = createContext(0);

/** The arrangement goes by the window; `width` is what this screen has of it. */
export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  const aside = useContext(Aside);
  return useMemo(() => ({ ...layoutFor(width, height), width: width - aside }), [width, height, aside]);
}

import { createContext, useContext } from 'react';

import { useLayout } from '../layout';

/** In a tab, how much of the window the side rail takes. Zero where there is a tab bar. */
export const RailWidth = createContext(0);

/** How much of `useSafeAreaInsets().bottom` is the phone's tab bar. Zero where there is none. */
export const BarHeight = createContext(0);

/** Air over the bar, also in that inset: many pages keep clear of the inset and no more. */
export const BAR_GAP = 8;

/**
 * The width a tab's screen has: the window without the side rail. Use this, not
 * the window's width, to work out columns. (On every other screen it is simply
 * `useLayout().width`, which has allowed for the rail already.)
 */
export function useContentWidth(): number {
  return useLayout().width - useContext(RailWidth);
}

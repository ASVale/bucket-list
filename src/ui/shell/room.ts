import { createContext, useContext } from 'react';

import { useLayout } from '../layout';

/** How much of the window the side rail takes. Zero where there is a tab bar. */
export const RailWidth = createContext(0);

/**
 * The width a tab's screen has: the window without the side rail. Use this, not
 * the window's width, to work out columns.
 */
export function useContentWidth(): number {
  return useLayout().width - useContext(RailWidth);
}

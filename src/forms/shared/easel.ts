import type { SkImage, SkSurface } from '@shopify/react-native-skia';

import type { Picture } from './picture';

/** Somewhere a sheet can be painted by the graphics card, all of it at once. */
export interface Easel {
  surface: SkSurface;
  /** What was painted, ready to show. Null if the card gave up part way: paint it the slow way. */
  picture(): Picture | null;
  /** The same as an image other drawings can use (grain). Null as above. */
  image(): SkImage | null;
}

/**
 * Only a browser has one (`easel.web.ts`). On a phone a sheet is painted as it
 * always was, a few rows at a time: nothing else has been tried on one yet.
 */
export function easelFor(_wide: number, _tall: number): Easel | null {
  return null;
}

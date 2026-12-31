import type { EdgeInsets } from 'react-native-safe-area-context';

import { focalFor, type Lens } from './lens';

/** From this width the form lays itself out for an iPad's room. */
export const REGULAR = 600;

export const TABS_H = 50;
export const HEADER_H = 54;

export interface Composition {
  /** Where the horizon lies, from the top. */
  horizon: number;
  /** How far under it the front ridge lies. */
  drop: number;
}

export interface Layout {
  width: number;
  height: number;
  regular: boolean;
  /** An iPad lying down: the book stands beside the picture and not over it. */
  beside: boolean;
  lens: Lens;
  /** Where the controls are kept (on an iPad the rest of the room lies under the view tabs). */
  column: { left: number; width: number };
  header: { top: number; height: number };
  /** The log book, open. */
  book: { left: number; top: number; width: number; height: number };
  /** How far it sinks to leave the picture clear: only its tabs are left showing. */
  sunk: number;
  /** The picture with the book open, and with it out of the way. */
  reading: Composition;
  flying: Composition;
  /** A fell's card. */
  card: { left: number; width: number; bottom: number };
  /** Names may be written between these. */
  names: { top: number; most: number };
  insets: EdgeInsets;
}

export function layoutFor(
  width: number,
  height: number,
  insets: EdgeInsets,
  column?: { left: number; width: number },
  /** How much larger the lettering is than usual. */
  text = 1,
): Layout {
  const regular = width >= REGULAR;
  const lens: Lens = { width, height, focal: focalFor(width, height) };
  const top = insets.top + 4;
  const header = { top, height: HEADER_H + Math.round(20 * (text - 1)) };
  const under = top + header.height;

  if (!regular) {
    const bookTop = Math.round(Math.max(under + 150, Math.min(height * 0.36, under + 250)));
    const book = { left: 0, top: bookTop, width, height: height - bookTop };
    const horizon = under + Math.round((bookTop - under) * 0.3);
    return {
      width, height, regular, beside: false, lens,
      // On a narrow iPad the view tabs lie over the right of the sky.
      column: column ?? { left: 0, width },
      header,
      book,
      sunk: book.height - TABS_H - Math.max(insets.bottom, 6),
      reading: { horizon, drop: bookTop - horizon - 64 },
      flying: { horizon: Math.round(height * 0.3), drop: Math.round(height * 0.33) },
      card: { left: 8, width: width - 16, bottom: Math.max(insets.bottom, 8) },
      names: { top: under + 4, most: 7 },
      insets,
    };
  }

  const col = column ?? { left: 0, width };
  const beside = height < 1000;
  if (beside) {
    const bookWidth = Math.min(388, Math.round(col.width * 0.5));
    const book = { left: col.left + col.width - bookWidth - 14, top: under + 6, width: bookWidth, height: height - under - 6 };
    return {
      width, height, regular, beside, lens,
      column: col,
      header,
      book,
      sunk: book.height - TABS_H - Math.max(insets.bottom, 10),
      reading: { horizon: Math.round(height * 0.3), drop: Math.round(height * 0.46) },
      flying: { horizon: Math.round(height * 0.3), drop: Math.round(height * 0.46) },
      card: { left: col.left + 14, width: Math.min(380, col.width - bookWidth - 42), bottom: Math.max(insets.bottom, 14) },
      names: { top: under + 4, most: 14 },
      insets,
    };
  }

  const bookTop = Math.round(height * 0.44);
  const book = { left: col.left + 10, top: bookTop, width: col.width - 20, height: height - bookTop };
  const horizon = under + Math.round((bookTop - under) * 0.34);
  return {
    width, height, regular, beside, lens,
    column: col,
    header,
    book,
    sunk: book.height - TABS_H - Math.max(insets.bottom, 10),
    reading: { horizon, drop: bookTop - horizon - 90 },
    flying: { horizon: Math.round(height * 0.28), drop: Math.round(height * 0.4) },
    card: { left: col.left + Math.round((col.width - Math.min(460, col.width - 28)) / 2), width: Math.min(460, col.width - 28), bottom: Math.max(insets.bottom, 14) },
    names: { top: under + 4, most: 11 },
    insets,
  };
}

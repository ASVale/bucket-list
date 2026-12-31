import { grown, PAINTED } from '@/ui/a11y/textScale';

import type { SheetHeights } from './Sheet';

/** From here on the form is laid out for an iPad or a wide window. */
export const REGULAR = 600;
const RAIL = 15;
const TITLE = 54;
export const PANEL = 348;

export interface Room {
  width: number;
  height: number;
  column?: { left: number; width: number };
  fontScale?: number;
}
export interface Edges {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Layout {
  /** A phone; an iPad standing up (the same, with more of everything); an iPad lying down or a wide window. */
  kind: 'phone' | 'tall' | 'wide';
  width: number;
  height: number;
  /** How many things side by side in the drawer. */
  columns: number;
  /** Where the top bar hangs. */
  railTop: number;
  /** Where the title block under it ends. */
  top: number;
  /** The drawer's three heights; null where the list is a panel at the side. */
  sheet: SheetHeights | null;
  /** The panel at the side; null where the list is a drawer. */
  panel: { left: number; top: number; width: number; bottom: number } | null;
  /** What the chrome covers when the drawer is half up, for laying the map out. */
  margin: Edges;
  /** How much of the right of the room is under the host's view tabs, at the top. */
  tabs: number;
  /** Where the buttons down the side end. */
  clearTop: number;
  knobs: { right: number; top: number };
  card: { left: number; width: number; bottom: number; maxHeight: number };
}

/** Everything about where things go, from the room and the edges of the screen. */
export function layoutOf(room: Room, insets: Edges): Layout {
  const { width, height } = room;
  const text = grown(room.fontScale ?? 1, PAINTED);
  const regular = width >= REGULAR;
  const railTop = insets.top + 4;
  // On an iPad the host's own view tabs stand down the right of the room, from the top.
  const tabs = room.column ? Math.max(0, width - room.column.left - room.column.width) : 0;
  if (regular && height < 1000) {
    const panel = { left: 16, top: insets.top + 16, width: PANEL, bottom: insets.bottom + 16 };
    const top = insets.top + 16;
    return {
      kind: 'wide',
      width,
      height,
      columns: 1,
      railTop,
      top,
      sheet: null,
      panel,
      margin: { top: top + 14, right: tabs + 14, bottom: insets.bottom + 30, left: panel.left + panel.width + 18 },
      clearTop: 0,
      tabs,
      // Down in the corner, below where the tabs end; the card stops short of them.
      knobs: { right: 10, top: height - insets.bottom - 3 * 44 - 18 },
      card: { left: panel.left + panel.width + 16, width: Math.max(260, Math.min(380, width - panel.left - panel.width - 16 - 66)), bottom: insets.bottom + 24, maxHeight: height - insets.top - insets.bottom - 80 },
    };
  }
  const top = railTop + RAIL + TITLE + Math.round(20 * (text - 1));
  const peek = RAIL + Math.round((62 + 58) * text) + insets.bottom;
  const half = Math.max(peek + 60, Math.round(height * (regular ? 0.4 : 0.45)));
  const full = Math.max(half + 40, height - top + 18);
  const cardWidth = Math.min(width - 20, 440);
  return {
    kind: regular ? 'tall' : 'phone',
    width,
    height,
    columns: regular ? 2 : 1,
    railTop,
    top,
    sheet: { peek, half, full },
    panel: null,
    tabs,
    margin: { top, right: tabs, bottom: half, left: 0 },
    clearTop: top + 6 + 3 * 44 + 6,
    // Clear of the tabs where there are any: beside them is as good a place as under.
    knobs: { right: tabs + 6, top: top + 6 },
    card: { left: (width - cardWidth) / 2, width: cardWidth, bottom: insets.bottom + 10, maxHeight: Math.round(height * (text > 1 ? 0.68 : 0.58)) },
  };
}

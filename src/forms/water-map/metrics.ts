import { grown, PAINTED } from '@/ui/a11y/textScale';

/** From here on the form is laid out for an iPad or a wide window. */
export const REGULAR = 600;
/** The strip of surface the drawer is pulled by: the waterline and the ring on it. */
export const SURFACE = 34;
const HEAD = 58;
export const PANEL = 356;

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
export interface TideHeights {
  peek: number;
  half: number;
  full: number;
}

export interface Layout {
  /** A phone; an iPad standing up (the same, with two columns); an iPad lying down or a wide window. */
  kind: 'phone' | 'tall' | 'wide';
  width: number;
  height: number;
  /** How many things side by side in the list. */
  columns: number;
  /** Where the title block ends. */
  top: number;
  /** The three heights the water under the map can stand at; null where the list is a panel at the side. */
  tide: TideHeights | null;
  panel: { left: number; top: number; width: number; bottom: number } | null;
  /** What the title, the panel and the water (half up) cover, for laying the chart out. */
  margin: Edges;
  /** How much of the right of the room is under the host's view tabs. */
  tabs: number;
  knobs: { right: number; top: number };
  card: { left: number; width: number; bottom: number; maxHeight: number };
}

/** Everything about where things go, from the room and the edges of the screen. */
export function layoutOf(room: Room, insets: Edges): Layout {
  const { width, height } = room;
  const text = grown(room.fontScale ?? 1, PAINTED);
  const regular = width >= REGULAR;
  // On an iPad the host's own view tabs stand down the right of the room, from the top.
  const tabs = room.column ? Math.max(0, width - room.column.left - room.column.width) : 0;
  if (regular && height < 1000) {
    const panel = { left: 0, top: 0, width: PANEL + insets.left, bottom: 0 };
    const cardWidth = Math.max(280, Math.min(400, width - panel.width - 32 - tabs));
    return {
      kind: 'wide',
      width,
      height,
      columns: 1,
      top: insets.top + 10,
      tide: null,
      panel,
      margin: { top: insets.top + 12, right: tabs + 12, bottom: insets.bottom + 12, left: panel.width + 12 },
      tabs,
      knobs: { right: 10 + tabs, top: height - insets.bottom - 4 * 46 - 14 },
      card: { left: panel.width + 16, width: cardWidth, bottom: insets.bottom + 18, maxHeight: height - insets.top - insets.bottom - 60 },
    };
  }
  const top = insets.top + HEAD + Math.round(20 * (text - 1));
  const peek = SURFACE + Math.round(64 * text) + insets.bottom;
  const half = Math.max(peek + 70, Math.round(height * (regular ? 0.42 : 0.46)));
  const full = Math.max(half + 40, height - top - 4);
  const cardWidth = Math.min(width - 16, 460);
  return {
    kind: regular ? 'tall' : 'phone',
    width,
    height,
    columns: regular ? 2 : 1,
    top,
    tide: { peek, half, full },
    panel: null,
    margin: { top, right: tabs, bottom: half - SURFACE / 2, left: 0 },
    tabs,
    knobs: { right: tabs + 8, top: top + 8 },
    card: { left: (width - cardWidth) / 2, width: cardWidth, bottom: insets.bottom + 8, maxHeight: Math.round(height * (text > 1 ? 0.72 : 0.62)) },
  };
}

export interface Metrics {
  width: number;
  height: number;
  /** How much bigger than usual words are, 1 to 1.35: what they are on has grown by it already. */
  grown: number;
  /** An iPad: from 600 pt across. */
  wide: boolean;
  /** An iPad lying down: the league table and the latest scarf stand beside the rails. */
  side: number;
  header: { h: number; title: number; tabs: { x: number; y: number; w: number; h: number }; chips: number };
  dock: { h: number; plate: number };
  /** The wall the rails are on. */
  list: { x: number; w: number };
  scarf: { across: number; cell: number; w: number; length: number; row: number };
  /** Tags for what is on the shortlist, and for everything else. */
  big: TagSize;
  small: TagSize;
  /** The scarf held up for next time. */
  held: { w: number; length: number; sag: number; row: number };
}

export interface TagSize {
  across: number;
  cell: number;
  w: number;
  h: number;
  row: number;
  name: number;
  hand: number;
}

/** Where a rail's board is in its row, and where things hang from. */
export const RAIL = { y: 10, h: 17, hook: 21 } as const;
/** Wall either side of the rails. */
const SIDE = 8;
/** String between a hook and the eyelet of its tag. */
export const STRING = 17;

function tags(w: number, least: number, tall: number, name: number, hand: number): TagSize {
  const across = Math.max(2, Math.floor((w - SIDE * 2) / least));
  const cell = (w - SIDE * 2) / across;
  const tagW = Math.min(Math.round(least * 1.16), Math.floor(cell) - 9);
  return { across, cell, w: tagW, h: tall, row: RAIL.hook + STRING + tall + 12, name, hand };
}

export function measure(width: number, height: number, insets: { top: number; bottom: number }, grown = 1): Metrics {
  const compact = height < 640;
  const wide = width >= 600;
  const lying = wide && height < 1000;
  const side = lying ? Math.round(226 * (width >= 1000 ? grown : 1 + (grown - 1) * 0.4)) : 0;
  const title = insets.top + (compact ? 4 : 8);
  const titleH = Math.round((compact ? 44 : wide ? 62 : 50) * grown);
  const tabH = Math.round((wide ? 50 : 46) * grown);
  const tabW = Math.max(356, Math.min(Math.round(356 * grown), Math.round(width * 0.42)));
  const tabs = wide
    ? { x: width - 98 - tabW, y: title + (titleH - tabH) / 2, w: tabW, h: tabH }
    : { x: 12, y: title + titleH, w: width - 24, h: tabH };
  const chips = (wide ? title + titleH : tabs.y + tabH) + 2;
  const plate = Math.round((compact ? 48 : wide ? 58 : 52) * grown);

  const list = { x: side, w: width - side };
  const least = wide ? 60 : 50.5;
  const across = Math.max(4, Math.floor((list.w - SIDE * 2) / least));
  const cell = (list.w - SIDE * 2) / across;
  const w = Math.max(44, Math.min(wide ? 54 : 46, Math.floor(cell) - 8));
  const length = compact ? 206 : wide ? 282 : 240;

  const heldW = compact ? 44 : wide ? 76 : 50;
  const sag = wide ? 11 : 7;
  const under = Math.round((wide ? 76 : 66) * (1 + (grown - 1) * 0.8));
  // The writing on a tag scales by itself: only its card is made bigger here, and fewer of them go across.
  const card = (least: number, tall: number, name: number, hand: number) => tags(list.w, least * grown, Math.round(tall * grown), name, hand);
  return {
    width, height, grown, wide, side, list,
    header: { h: chips + 46, title, tabs, chips },
    dock: { h: plate + 16 + Math.max(insets.bottom, 6), plate },
    scarf: { across, cell, w, length, row: RAIL.hook + length + Math.round(w * 0.46) + 20 },
    big: card(wide ? 122 : 100, wide ? 136 : 118, wide ? 22 : 20, wide ? 18 : 17),
    small: card(wide ? 100 : 88, wide ? 120 : 112, wide ? 18 : 16.5, wide ? 16 : 15),
    held: { w: heldW, length: Math.min(list.w - 24, 560), sag, row: heldW + sag + under },
  };
}

/** The wall's own pattern comes round again after this many points: eight courses of brick. */
export const COURSES = 176;

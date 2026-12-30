import { TILE } from './measures';

/** From this width the hob has a place of its own, beside the list or over it. */
export const REGULAR = 600;
/** Lying down: the hob and the larder on the left, the list on the right. */
const FLAT = 720;
const MOST_GROWTH = 1.35;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HobLayout {
  width: number;
  height: number;
  wide: boolean;
  flat: boolean;
  /** For lettering that has room round it. */
  scale: number;
  grow: number;
  side: number;
  /** The tiled wall, with the name, the two signs, and (on a phone) the shelf. */
  wall: { h: number; top: number; title: number; signs: Box; shelfY: number };
  /** Where the list is. */
  list: Box;
  /** The big ring: in the list on a phone (then only its size counts), otherwise by itself. */
  hob: Box;
  /** The timer and the jars, where there is room to leave them out. */
  larder: Box | null;
  lip: { h: number };
  /** Of a line in the list. */
  row: number;
  pan: number;
  big: BigLayout;
  /** The hob rows, across the list. */
  rack: { columns: number; row: number; board: number; plate: number };
}

export interface BigLayout {
  /** Stood on end: the pan over the words. */
  tall: boolean;
  pan: { x: number; y: number; size: number };
  words: Box;
  knob: number;
  title: number;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function layoutHob(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  fontScale = 1,
  /** Whether there is anything to sort by: if not, no shelf. */
  sorted = true,
): HobLayout {
  const wide = width >= REGULAR;
  const flat = wide && width >= FLAT && height < 1000;
  const scale = clamp(width / 393, 0.84, 1.12);
  const grow = clamp(fontScale || 1, 1, MOST_GROWTH);
  const side = wide ? 18 : width < 350 ? 9 : Math.round(14 * scale);

  const top = Math.max(insets.top, wide ? 14 : 6);
  const title = 44;
  const signH = Math.round(46 * Math.min(grow, 1.2));
  // On a wide wall the signs hang beside the name.
  const signs: Box = wide
    ? { x: width - side - 336, y: top + 2, w: 336, h: signH }
    : { x: side, y: top + title + 4, w: width - side * 2, h: signH };
  const under = signs.y + signs.h;
  const shelfH = wide || !sorted ? 14 : Math.round(66 * Math.min(grow, 1.2));
  const wallH = under + shelfH + 6;
  const shelfY = wallH - 13;

  const lipH = Math.round(66 * Math.min(grow, 1.15)) + insets.bottom;
  const room = { y: wallH, h: height - wallH - lipH };
  const row = Math.round(60 * grow);
  const pan = 43;

  let list: Box;
  let hob: Box;
  let larder: Box | null = null;
  if (flat) {
    const w = 334;
    const h = 192;
    hob = { x: side, y: room.y + 16, w, h };
    larder = sorted ? { x: side, y: hob.y + h + 24, w, h: room.h - h - 16 - 24 - 10 } : null;
    list = { x: side + w + 18, y: room.y, w: width - side * 2 - w - 18, h: room.h };
  } else if (wide) {
    const w = sorted ? Math.floor((width - side * 2 - 18) / 2) : width - side * 2;
    const h = sorted ? 430 : 210;
    hob = { x: side, y: room.y + 16, w, h };
    larder = sorted ? { x: side + w + 18, y: hob.y, w, h } : null;
    list = { x: side, y: hob.y + h + 18, w: width - side * 2, h: room.h - h - 34 };
  } else {
    hob = { x: side, y: 0, w: width - side * 2, h: Math.round((width < 350 ? 198 : 188) * (1 + (grow - 1) * 0.6)) };
    list = { x: side, y: room.y, w: width - side * 2, h: room.h };
  }

  const columns = list.w >= 540 ? 4 : list.w < 310 ? 2 : 3;
  const most = Math.round(Math.min(list.w / columns - 20, 128));
  const label = Math.round(66 * grow);
  // A whole number of tiles, so that the wall goes on from one shelf to the next.
  const rackRow = Math.ceil((most + 18 + label) / (TILE.h * 2)) * TILE.h * 2;
  return {
    width, height, wide, flat, scale, grow, side,
    wall: { h: wallH, top, title, signs, shelfY },
    list, hob, larder,
    lip: { h: lipH },
    row, pan,
    big: layoutBig(hob, wide && sorted && !flat, grow),
    rack: { columns, row: rackRow, board: rackRow - label, plate: most },
  };
}

function layoutBig({ w, h }: Box, tall: boolean, grow: number): BigLayout {
  if (tall) {
    const size = Math.round(Math.min(w * 0.46, h * 0.43));
    const y = Math.round(size * 0.5 + 32);
    const from = Math.round(y + size * 0.5 + 27);
    return { tall, pan: { x: Math.round(w * 0.5), y, size }, words: { x: 18, y: from, w: w - 36, h: h - from - 12 }, knob: 58, title: 25 };
  }
  const size = Math.round(Math.min(w * 0.325, h * 0.62));
  const x = Math.round(size * 0.5 + 27);
  const from = Math.round(x + size * 0.5 + 27);
  return {
    tall,
    pan: { x, y: Math.round(h / 2 + 4), size },
    words: { x: from, y: 13, w: w - from - 15, h: h - 24 },
    knob: 54,
    title: w < 320 ? 20 : 23,
  };
}


/** What the big ring needs below it for that many answers, when there is no room for them on it. */
export function answerRoom({ big, grow }: HobLayout, answers: number): number {
  if (answers === 0 || big.tall) return 0;
  return Math.round((answers > 2 ? 112 : 58) * grow);
}

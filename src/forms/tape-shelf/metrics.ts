import { faceHeight } from './draw/size';

/** A row of the pile, and so a tape's height: as tall as a finger, and taller for bigger writing (`Metrics.row`). */
export const ROW = 44;
export const REGULAR = 600;
const SLOT = { x: 11, y: 14, rim: 5 };
const BUTTON = 44;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Metrics {
  width: number;
  height: number;
  /** `tall`: a phone. `lying` and `standing`: an iPad, which has room for the telly. */
  shape: 'tall' | 'lying' | 'standing';
  side: number;
  head: Box;
  telly: Box | null;
  screen: Box | null;
  deck: Box;
  /** Within the deck. */
  slot: Box;
  readout: Box | null;
  note: Box;
  views: { x: number; y: number; each: number; many: number };
  /** The shelf the tabs are stuck on, and the pile below it. */
  shelf: Box;
  pile: Box;
  columns: number;
  row: number;
  tape: number;
  /** The big key on its board. */
  foot: Box;
  key: Box;
  /** Lying down only: the cupboard under the machine, and how many of the other tab's tapes go in it. */
  cupboard: (Box & { many: number }) | null;
  post: Box | null;
  /** Lying down only: the board the pile stands on, which on the others is the one with the key. */
  floor: Box | null;
  front: { width: number; height: number };
}

/** The deck, `w` wide, with a tape in its mouth and `many` keys for the other views. */
function deckOf(w: number, tape: number, many: number, grown: number) {
  const slot = { x: SLOT.x, y: SLOT.y, w: tape + SLOT.rim * 2, h: Math.round(ROW * grown) + 7 };
  const y = slot.y + slot.h + 9;
  // The keys are as much bigger as still leaves the note its room.
  const each = Math.max(BUTTON, Math.min(Math.round(BUTTON * grown), Math.floor((w - 31 - 150) / Math.max(1, many))));
  const views = { x: w - 10 - many * each, y, each, many };
  const glass = { w: 76, h: 28 };
  const noteAt = 12;
  const free = views.x - (many ? 9 : 4) - noteAt;
  const readout = free - glass.w - 9 >= 104 ? { x: noteAt + free - glass.w, y: y + 8, ...glass } : null;
  // Bigger, it stops short of the maker's name beside the display.
  const long = readout ? Math.min(150 * grown, Math.max(150, readout.x - noteAt - 84)) : 150 * grown;
  const note = { x: noteAt, y: y + 5, w: Math.min(Math.round(long), readout ? readout.x - noteAt - 9 : free), h: Math.round(36 * grown) };
  return { slot, readout, note, views, h: y + Math.max(each, note.h + 8) + 8 };
}

export function measure(width: number, height: number, insets: { top: number; bottom: number }, many: number, grown = 1): Metrics {
  return width >= REGULAR ? wide(width, height, insets, grown) : tall(width, height, insets, many, grown);
}

function tall(width: number, height: number, insets: { top: number; bottom: number }, many: number, grown: number): Metrics {
  const side = 9;
  const head = { x: side, y: insets.top + 3, w: width - side * 2, h: Math.round(46 * grown) };
  const x = Math.round((width - Math.min(420, width - 26)) / 2);
  const usual = Math.min(312, Math.round((width - side * 2) * 0.82));
  // With bigger writing on it, as long as the deck will take beside its lamp.
  const tape = grown > 1 ? Math.max(usual, Math.min(Math.round(312 * grown), width - x * 2 - 58)) : usual;
  const parts = deckOf(width - x * 2, tape, many, grown);
  const keyH = Math.round(40 * grown);
  // How to tick, on the foot board under the key.
  const howTo = Math.round(30 * grown);
  const deck = { x, y: head.y + head.h + 13, w: width - x * 2, h: parts.h };
  const shelf = { x: 0, y: deck.y + deck.h + 5, w: width, h: Math.round(54 * grown) };
  const foot = { x: 0, y: height - insets.bottom - 12 - keyH - howTo, w: width, h: insets.bottom + 12 + keyH + howTo };
  const front = Math.min(width - 40, 380);
  return {
    width, height, shape: 'tall', side, head, telly: null, screen: null, deck, ...parts, shelf, columns: 1, row: Math.round(ROW * grown), tape, foot,
    pile: { x: 0, y: shelf.y + shelf.h, w: width, h: foot.y - shelf.y - shelf.h },
    key: { x: 14, y: 7, w: width - 28, h: keyH },
    cupboard: null, post: null, floor: null,
    front: { width: front, height: faceHeight(front) + Math.round(292 * grown) },
  };
}

function screenOf(telly: Box): Box {
  const h = telly.h - 46;
  const w = Math.min(Math.round((h * 4) / 3), telly.w - 100);
  return { x: 22, y: 23, w, h };
}

function wide(width: number, height: number, insets: { top: number; bottom: number }, grown: number): Metrics {
  const side = 14;
  const row = Math.round(ROW * grown);
  const lying = height < 1000;
  const head = { x: side, y: insets.top + 8, w: width - side * 2, h: Math.round(46 * grown) };
  const front = { width: 470, height: faceHeight(470) + Math.round(300 * grown) };
  if (lying) {
    const post = { x: Math.round(width * 0.53), y: 0, w: 16, h: height };
    const left = post.x - side;
    const w = left - 26;
    const x = side + 13;
    const tape = Math.min(318, w - 40);
    const parts = deckOf(w, tape, 0, grown);
    // The cupboard keeps two at least; the telly gives way first.
    const roomy = height - insets.top - insets.bottom;
    const tellyH = Math.round(Math.min(w * 0.66, Math.max(150, roomy - 16 - head.h - 44 - parts.h - Math.round(230 * grown))));
    const telly = { x, y: head.y + head.h + 44, w, h: tellyH };
    const deck = { x, y: telly.y + telly.h + 4, w, h: parts.h };
    const cupY = deck.y + deck.h + 5;
    const keyH = Math.round(44 * grown);
    const howTo = Math.round(30 * grown);
    const foot = { x: 0, y: height - insets.bottom - 24 - keyH - howTo, w: post.x, h: insets.bottom + 24 + keyH + howTo };
    const boardH = Math.round(36 * grown);
    const cupboard = { x: 0, y: cupY, w: post.x, h: foot.y - cupY, many: Math.max(0, Math.floor((foot.y - cupY - boardH - 4) / row)) };
    const right = post.x + post.w;
    const shelf = { x: right, y: head.y + head.h + 12, w: width - right, h: Math.round(56 * grown) };
    return {
      width, height, shape: 'lying', side, head, telly, screen: screenOf(telly), deck, ...parts, shelf, columns: 1, row,
      tape: Math.min(312, width - right - side - 18), post, cupboard, foot,
      pile: { x: right, y: shelf.y + shelf.h, w: width - right - side, h: height - shelf.y - shelf.h - 24 - insets.bottom },
      floor: { x: right, y: height - insets.bottom - 24, w: width - right, h: 24 + insets.bottom },
      key: { x, y: 11, w, h: keyH },
      front,
    };
  }
  const w = width - side * 2 - 36;
  const x = side + 18;
  const tape = Math.min(300, Math.floor((width - side * 2) / 2) - 18);
  const parts = deckOf(w, tape, 0, grown);
  const telly = { x, y: head.y + head.h + 44, w, h: Math.round(Math.min(w * 0.66, height * 0.34)) };
  const deck = { x, y: telly.y + telly.h + 4, w, h: parts.h };
  const shelf = { x: 0, y: deck.y + deck.h + 5, w: width, h: Math.round(58 * grown) };
  const keyH = Math.round(46 * grown);
  const howTo = Math.round(30 * grown);
  const foot = { x: 0, y: height - insets.bottom - 26 - keyH - howTo, w: width, h: insets.bottom + 26 + keyH + howTo };
  return {
    width, height, shape: 'standing', side, head, telly, screen: screenOf(telly), deck, ...parts, shelf, columns: 2, row, tape,
    pile: { x: 0, y: shelf.y + shelf.h, w: width, h: foot.y - shelf.y - shelf.h },
    key: { x, y: 12, w, h: keyH }, foot, cupboard: null, post: null, floor: null, front,
  };
}

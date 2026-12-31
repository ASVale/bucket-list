export interface Insets {
  top: number;
  bottom: number;
}

/** Where everything is on the board, for a stage of this size, with words `grown` times their usual size. */
function phoneBoard(width: number, height: number, insets: Insets, grown: number) {
  const base = Math.min(1.2, Math.max(0.82, width / 393));
  const short = height < 700;
  const side = Math.round(15 * base);
  const railH = Math.max(insets.top, 4) + 44;
  const shelfH = 24;
  const lipH = Math.round(52 * grown);
  const ledgeH = shelfH + lipH + (insets.bottom > 0 ? insets.bottom - 10 : 2);
  const slate = { x: side, y: railH, w: width - side * 2, h: height - railH - ledgeH };
  const pad = Math.round(16 * base);
  /** Of everything written: the lettering, and the room for it. */
  const scale = base * grown;
  const board = { width, height, scale, grown, short, side, railH, shelfH, lipH, ledgeH, slate, pad, ...writingArea(slate.w, pad, scale, grown, short) };
  return { ...board, spread: null as Spread | null };
}

/** The room there is to write in on a piece of slate, and the special's box in it. */
function writingArea(w: number, pad: number, scale: number, grown: number, short: boolean) {
  const inner = w - pad * 2;
  const captionH = Math.round(30 * scale);
  const titleH = Math.round((short ? 78 : 94) * scale);
  const factsH = Math.round(26 * scale);
  const box = {
    x: pad - 6,
    w: inner + 12,
    captionH,
    titleY: 8 + captionH,
    titleH,
    factsY: 8 + captionH + titleH,
    factsH,
    footY: 8 + captionH + titleH + factsH,
    /** Height with the one-row footer, and what a pick's two extra rows add. */
    h: 8 + captionH + titleH + factsH + Math.round(52 * grown) + 6,
    extra: Math.round(90 * grown),
  };
  return { inner, box };
}

type Board = ReturnType<typeof phoneBoard>;

/** Part of a wide board, written on as if it were a board of its own. */
export interface Part extends Board {
  x: number;
  w: number;
}

/**
 * A wide board has its courses beside something else. Lying down: the special
 * with what has been cooked under it on the left, the courses on the right.
 * Upright: the special right across, then the courses, then what has been cooked.
 */
export interface Spread {
  low: boolean;
  special: Part;
  courses: Part;
  cooked: Part;
}

export type BoardLayout = Board;

const REGULAR = 600;
const LOW = 1000;

export function layoutBoard(width: number, height: number, insets: Insets, grown = 1): BoardLayout {
  const board = phoneBoard(width, height, insets, grown);
  if (width < REGULAR) return board;
  const { slate } = board;
  const part = (x: number, w: number, base: number): Part => {
    const pad = Math.round(16 * base);
    const scale = base * grown;
    return { ...board, x, w, scale, pad, ...writingArea(w, pad, scale, grown, false) };
  };
  const low = height < LOW;
  if (low) {
    const half = Math.round(slate.w * 0.51);
    const [left, right] = [part(0, half, Math.min(1.12, half / 372)), part(half, slate.w - half, Math.min(1.12, (slate.w - half) / 362))];
    return { ...board, spread: { low, special: left, cooked: left, courses: right } };
  }
  const most = Math.round(slate.w * 0.6);
  return {
    ...board,
    spread: { low, special: part(0, slate.w, 1.4), courses: part(0, most, Math.min(1.12, most / 355)), cooked: part(most, slate.w - most, 1) },
  };
}

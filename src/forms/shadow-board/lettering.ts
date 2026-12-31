/**
 * How wide the board's two faces run, so words can be sized before they are
 * drawn. Widths are thousandths of the font size, taken from the fonts.
 */
type Widths = Readonly<Record<string, number>>;

const table = (list: string): Widths =>
  Object.fromEntries(list.split(' ').map((entry) => [entry[0], Number(entry.slice(1))]));

/** Stardos Stencil bold. Only capitals are ever painted. */
const STENCIL = table(
  "0563 1563 2563 3563 4563 5563 6563 7563 8563 9563 A656 B688 C626 D740 E656 F604 G688 H750 I375 J532 K739 L573 M862 N708 O719 P604 Q719 R690 S594 T626 U688 V594 W875 X656 Y563 Z563 &781 '250 -312 .281 ,282 !333 ?542 /313 (500 )500 :281 +675",
);
/** Barlow Condensed semibold: everything on a label that has to be read. */
const LABEL = table(
  "0450 1274 2425 3426 4459 5428 6429 7392 8434 9423 a434 b437 c422 d437 e426 f291 g431 h439 i215 j211 k433 l199 m665 n439 o432 p441 q441 r313 s398 t282 u438 v415 w592 x417 y403 z368 A456 B462 C457 D472 E435 F415 G462 H477 I224 J443 K477 L415 M538 N507 O467 P457 Q455 R461 S434 T452 U478 V471 W665 X460 Y456 Z406 &581 '152 -325 .211 ,199 !269 ?413 /386 (279 )279 :252 +439 £512 ·215",
);

/** Letters without their accents; curly quotes and long dashes made plain. */
const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’ʼ`]/g, "'").replace(/[–—]/g, '-');

const widthIn = (widths: Widths, space: number, unknown: number, text: string) =>
  [...plain(text)].reduce((sum, letter) => sum + (letter === ' ' ? space : (widths[letter] ?? unknown)), 0) / 1000;

// ---- labels -------------------------------------------------------------------

/** Width of a line on a label, in font sizes. */
export const labelWidth = (text: string) => widthIn(LABEL, 200, 1000, text);
/** From one line on a label to the next, in font sizes. */
export const LABEL_LEADING = 1.06;

/** Room under a last line for its tails, which are cut off without it. */
export const LABEL_TAIL = { paddingBottom: 5, marginBottom: -5 } as const;

/** What a line can be broken between: words, and the halves of "jet-wash". A space goes with what follows it. */
const piecesOf = (text: string) => text.trim().match(/\s*(?:[^\s-]+-*|-+)/g) ?? [];

/** How many lines words take in a width given in font sizes. */
export function linesFor(text: string, room: number): number {
  let lines = 1;
  let used = 0;
  for (const piece of piecesOf(text)) {
    const width = labelWidth(piece.trim());
    const next = used === 0 ? width : used + labelWidth(piece.replace(/\s+/, ' '));
    if (next <= room || used === 0) used = next;
    else {
      lines += 1;
      used = width;
    }
  }
  return lines;
}

/**
 * The narrowest a title can be set without taking another line, so that its
 * lines come out even and no word is left on its own. Widths in points.
 */
export function evenWidth(text: string, size: number, most: number, lines: number): number {
  const needed = linesFor(text, most / size);
  // One line needs no evening out, and a title that is cut short needs all the room.
  if (needed === 1 || needed > lines) return most;
  let width = most;
  // Never narrower than its longest word, which would be broken in two.
  const least = Math.max(most * 0.5, Math.max(...piecesOf(text).map((piece) => labelWidth(piece.trim()))) * size + 4);
  while (width > least && linesFor(text, (width - 3) / size) === needed) width -= 1;
  return width;
}

const LEAST = 0.86;

/**
 * The largest lettering that gets a title on its label, down to `LEAST` of the
 * usual size; after that it is cut short rather than made too small to read.
 */
export function fitLines(text: string, { width, height, size, least = LEAST }: { width: number; height: number; size: number; least?: number }): { size: number; lines: number } {
  const longest = Math.max(...piecesOf(text).map((piece) => labelWidth(piece.trim())));
  for (let at = size; at >= size * least; at -= 0.5) {
    const most = Math.max(1, Math.floor(height / (at * LABEL_LEADING)));
    // A whisker over, as the browser rounds each letter in its own way.
    const room = (width - 2) / at;
    if (longest <= room && linesFor(text, room) <= most) return { size: at, lines: most };
  }
  const smallest = size * least;
  return { size: smallest, lines: Math.max(1, Math.floor(height / (smallest * LABEL_LEADING))) };
}

// ---- stencil --------------------------------------------------------------------

/** Height of a stencilled capital, in font sizes. */
export const CAPITAL = 0.703;
/** Space between stencilled letters, in font sizes. */
export const STENCIL_SPACING = 0.045;

/** Whether the face has every letter. Other alphabets are set in the plain sans. */
export const canStencil = (text: string) =>
  text.trim() !== '' && [...plain(text).toUpperCase()].every((letter) => /\s/.test(letter) || letter in STENCIL);

/** Width of a stencilled line, in font sizes. */
export const stencilWidth = (text: string) =>
  widthIn(STENCIL, 281, 700, text.toUpperCase()) + [...text].length * STENCIL_SPACING;

export interface StencilFit {
  lines: string[];
  /** Height of a capital. */
  size: number;
  /** Width of the longest line, in points. */
  width: number;
}

/**
 * The biggest lettering that fits a space, on one line or two. Two only when
 * that is a good deal bigger. Null when it will not go in legibly or has
 * letters there are no stencils for.
 */
export function fitStencil(
  text: string,
  { width, max, min, maxLines = 1, twoLineMax = max }: { width: number; max: number; min: number; maxLines?: 1 | 2; twoLineMax?: number },
): StencilFit | null {
  if (!canStencil(text)) return null;
  const words = text.trim().split(/\s+/);
  const fit = (lines: string[], most: number): StencilFit => {
    const widest = Math.max(...lines.map(stencilWidth));
    const size = Math.min(most, ((width - 2) / widest) * CAPITAL);
    return { lines, size, width: (widest * size) / CAPITAL };
  };
  let best = fit([words.join(' ')], max);
  if (maxLines === 2) {
    const single = best.size;
    for (let cut = 1; cut < words.length; cut++) {
      const pair = fit([words.slice(0, cut).join(' '), words.slice(cut).join(' ')], twoLineMax);
      const evener = pair.size === best.size && pair.width < best.width;
      if (pair.size > single * 1.15 && (pair.size > best.size || evener)) best = pair;
    }
  }
  return best.size < min ? null : best;
}

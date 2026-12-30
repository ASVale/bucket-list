import type { ItemView } from '@/core';

import { contrast, WOOLS, woolOf } from './palette';
import { seededFrom } from './seed';

/**
 * What is knitted into a scarf, stitch by stitch: nothing here knows about
 * points or pixels. A scarf is `ACROSS` stitches wide and as long as it has to
 * be. The patterns are the ones anybody's nan could knit (bars, hoops, college
 * stripes, chequers); they are given out by rule and are nobody's own design.
 */
export const ACROSS = 32;
/** A knitted stitch is wider than it is tall. */
export const SQUAT = 0.8;

export const KINDS = ['bars', 'college', 'hoops', 'tramlines', 'halves', 'chequers', 'zigzag', 'graded', 'panel'] as const;
export type Kind = (typeof KINDS)[number];

export interface Look {
  /** Everything that changes the drawing. */
  key: string;
  kind: Kind;
  /** The body of the scarf, and the other wool. */
  a: string;
  b: string;
  /** What the name is worked in. */
  ink: string;
  /** Tassels: all one wool, all the other, or turn about. */
  fringe: 'a' | 'b' | 'both';
  /** How deep this one's bars are, about 1. */
  gauge: number;
  seed: number;
  /** As it is woven: capitals. */
  words: string;
}

export interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  b: boolean;
}

const factOf = (item: ItemView, ...names: string[]): unknown => names.map((name) => item.facts?.[name]).find((one) => one !== undefined);

/** Easy to read across a room, or failing that whichever wool is. */
function inkFor(a: string, b: string): string {
  if (contrast(a, b) >= 2.3) return b;
  const [pale, dark] = ['#F0E8D6', '#1F1B1F'];
  return contrast(a, pale) >= contrast(a, dark) ? pale : dark;
}

/** `at`: its place in the collection. Neighbours get patterns far apart. */
export function lookOf(item: ItemView, at: number): Look {
  const random = seededFrom(item.id);
  const spare = WOOLS[Math.floor(random() * WOOLS.length)];
  const a = woolOf(factOf(item, 'colourA', 'colour'), spare[0]);
  const b = woolOf(factOf(item, 'colourB'), factOf(item, 'colourA', 'colour') ? '#F2EAD3' : spare[1]);
  const kind = KINDS[(((at * 4 + Math.floor(at / KINDS.length)) % KINDS.length) + KINDS.length) % KINDS.length];
  const short = factOf(item, 'short');
  const words = (typeof short === 'string' && short.trim() ? short : item.title).trim().toLocaleUpperCase('en-GB');
  const fringe = (['both', 'b', 'a'] as const)[Math.floor(random() * 3)];
  const gauge = 0.86 + random() * 0.3;
  const ink = inkFor(a, b);
  return { key: `${kind}-${a}-${b}-${fringe}-${gauge.toFixed(2)}-${words}`, kind, a, b, ink, fringe, gauge, seed: Math.floor(random() * 997), words };
}

/** A scarf of the clubhouse's own, for saying things with. */
export const ownScarf = (words: string, kind: Kind = 'college'): Look => ({
  key: `own-${kind}-${words}`, kind, a: '#6E1628', b: '#E2BC55', ink: '#E2BC55', fringe: 'both', gauge: 1, seed: 92, words,
});

/** Rows of an end, from the tassels in: how deep, and in which wool. */
function endOf(kind: Kind): [rows: number, b: boolean][] {
  switch (kind) {
    case 'bars': return [[9, true], [8, false], [9, true]];
    case 'college': return [[4, false], [3, true], [2, false], [3, true], [9, false], [3, true], [2, false], [3, true]];
    case 'hoops': return [];
    case 'tramlines': return [[11, true], [3, false], [3, true]];
    case 'halves': return [[7, true], [6, false]];
    case 'chequers': return [[3, true], [20, false], [3, true]];
    case 'zigzag': return [[5, true], [18, false], [3, true]];
    case 'graded': return [[10, true], [3, false], [7, true], [4, false], [4, true], [5, false], [2, true]];
    case 'panel': return [[4, false], [14, true], [2, false], [2, true]];
  }
}

export interface Weave {
  /** Laid in order over a body of `a`. */
  blocks: Block[];
  /** The rows the name has to itself. */
  from: number;
  to: number;
  /** From this row the body is in the other wool, and so is the name. */
  turn?: number;
}

/** `foot` rows are kept clear at the lower end, for the label that is sewn on. */
export function weave(look: Look, rows: number, foot = 0): Weave {
  const { kind, gauge } = look;
  const blocks: Block[] = [];
  const both = (x: number, y: number, w: number, h: number, b = true) => {
    blocks.push({ x, y, w, h, b }, { x, y: rows - y - h, w, h, b });
  };
  // No more than a third of a short one goes on its two ends.
  const squeeze = Math.min(1, (rows * 0.17) / 26);
  let y = 0;
  for (const [deep, b] of endOf(kind)) {
    const h = Math.max(1, Math.round(deep * gauge * squeeze));
    if (kind === 'chequers' && !b) {
      const side = 4;
      const steps = Math.max(2, Math.round(h / side));
      for (let step = 0; step < steps; step++) {
        for (let x = (step % 2) * side; x < ACROSS; x += side * 2) both(x, y + step * side, side, side);
      }
      y += steps * side;
      continue;
    }
    if (kind === 'zigzag' && !b) {
      const thick = Math.max(3, Math.round(4 * squeeze));
      const gap = thick + 4;
      const tall = 5;
      for (let line = 0; line < 2; line++) {
        for (let x = 0; x < ACROSS; x++) both(x, y + 1 + line * gap + Math.abs((x % 10) - 5), 1, thick);
      }
      y += gap * 2 + tall;
      continue;
    }
    if (b) both(0, y, ACROSS, h);
    y += h;
  }

  if (kind === 'hoops') {
    const deep = Math.max(9, Math.round(13 * gauge));
    // A whole number of hoops, the same at both ends.
    const count = Math.max(5, Math.round(rows / deep) | 1);
    const each = rows / count;
    for (let hoop = 0; hoop < count; hoop += 2) {
      const at = Math.round(hoop * each);
      blocks.push({ x: 0, y: at, w: ACROSS, h: Math.round((hoop + 1) * each) - at, b: true });
    }
    y = Math.round(each * 1.5);
    const [from, to] = [y, rows - Math.max(y, foot + Math.round(each * 0.6))];
    // The name sits on a panel of its own, with a line round it.
    blocks.push({ x: 2, y: from, w: ACROSS - 4, h: to - from, b: true }, { x: 4, y: from + 2, w: ACROSS - 8, h: to - from - 4, b: false });
    return { blocks, from: from + 5, to: to - 5 };
  }
  if (kind === 'tramlines') {
    blocks.push({ x: 2, y, w: 3, h: rows - y * 2, b: true }, { x: ACROSS - 5, y, w: 3, h: rows - y * 2, b: true });
  }
  const [from, to] = [y + 4, rows - y - 4 - foot];
  if (kind === 'halves') {
    const turn = Math.round((from + to) / 2);
    blocks.unshift({ x: 0, y: turn, w: ACROSS, h: rows - turn, b: true });
    // The far end of this one is the other way about.
    blocks.filter(({ y: at }) => at > turn).forEach((block) => (block.b = !block.b));
    return { blocks, from, to, turn };
  }
  if (kind === 'panel') {
    const edge = y + 3;
    blocks.push({ x: 0, y: edge, w: ACROSS, h: 1, b: true }, { x: 0, y: rows - edge - 1, w: ACROSS, h: 1, b: true });
    return { blocks, from: edge + 4, to: rows - edge - 4 - foot };
  }
  return { blocks, from, to };
}

export interface Lettering {
  lines: string[];
  /** Height of a capital, in stitches. */
  cap: number;
}

/**
 * A name set to a length of wool: one line as tall as goes, or two smaller
 * ones, or as much of it as there is room for. `widthOf` measures at a cap
 * height, in rows of knitting.
 */
export function letter(words: string, room: number, widthOf: (text: string, cap: number) => number, tallest: number): Lettering {
  for (let cap = tallest; cap >= 13; cap--) if (widthOf(words, cap) <= room) return { lines: [words], cap };
  const parts = words.split(/\s+/);
  const most = Math.min(11, Math.floor((tallest - 1) / 2) + 1);
  for (let cap = most; cap >= 9; cap--) {
    for (let at = 1; at < parts.length; at++) {
      const lines = [parts.slice(0, at).join(' '), parts.slice(at).join(' ')];
      if (lines.every((line) => widthOf(line, cap) <= room)) return { lines, cap };
    }
  }
  for (let cap = 12; cap >= 8; cap--) if (widthOf(words, cap) <= room) return { lines: [words], cap };
  // Too much for any scarf: as many whole words as go, and a trail of dots.
  const cap = 9;
  const lines: string[] = [];
  let left = parts;
  for (let line = 0; line < 2 && left.length > 0; line++) {
    const last = line === 1;
    let take = left.length;
    const written = () => left.slice(0, take).join(' ') + (last && take < left.length ? '…' : '');
    while (take > 1 && widthOf(written(), cap) > room) take--;
    let text = written();
    while (text.length > 2 && widthOf(text, cap) > room) text = `${text.replace(/…$/, '').slice(0, -1)}…`;
    lines.push(text);
    left = left.slice(take);
  }
  return { lines, cap };
}

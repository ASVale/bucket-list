import type { ItemView, Stats, Wording } from '@/core';

/** Keeps a line's height before there is anything to write on it. */
export const BLANK = '\u00A0';

/** "12 of 30 watched" */
export function progressLine(stats: Stats | null, wording: Wording): string {
  if (!stats) return BLANK;
  if (stats.total === 0) return 'nothing on it yet';
  if (stats.todo === 0) return `all ${stats.total} ${wording.done}`;
  return `${stats.done} of ${stats.total} ${wording.done}`;
}

/** "12 of 30", for objects with no room for the word. */
export function shortProgress(stats: Stats | null): string {
  if (!stats) return BLANK;
  if (stats.total === 0) return 'empty';
  return stats.todo === 0 ? `all ${stats.total}` : `${stats.done} of ${stats.total}`;
}

/** A text fact, if the item has it. */
export function textFact(item: ItemView | null, key: string): string | undefined {
  const value = item?.facts?.[key];
  return typeof value === 'string' && value ? value : undefined;
}

/** The short form of a title where the data has one. */
export function shortTitle(item: ItemView): string {
  return textFact(item, 'short') ?? item.title;
}

/**
 * A font size that fits `text` on one line. `ratio` is the typeface's average
 * character width as a share of its size. (`adjustsFontSizeToFit` does nothing
 * on web.)
 */
export function fitSize(text: string, width: number, ratio: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, width / (Math.max(1, text.length) * ratio)));
}

/**
 * A font size at which `text` wraps into `lines` lines without breaking a
 * word: its longest word must fit across, and all of it must fit in the area.
 */
export function fitWords(
  text: string,
  width: number,
  ratio: number,
  min: number,
  max: number,
  lines = 2,
): number {
  const longest = Math.max(1, ...text.split(/\s+/).map((word) => word.length));
  const across = width / (longest * ratio);
  // Wrapping leaves ragged ends, so a line is never quite full.
  const inArea = (width * lines * 0.8) / (Math.max(1, text.length) * ratio);
  const oneLine = width / (Math.max(1, text.length) * ratio);
  return Math.max(min, Math.min(max, across, Math.max(inArea, oneLine)));
}

/** Words nobody would end a shortened name on. */
const LOOSE = /^(A|AN|AND|&|AT|BY|FOR|FROM|IN|OF|ON|OR|SO|THE|TO|WITH|[-\u2013\u2014\u00B7:,])$/;

interface Setting {
  /** The room across, and down if that matters too. */
  width: number;
  height?: number;
  /** The typeface's average character width, as a share of its size. */
  ratio: number;
  /** Line height, as a share of the size. */
  leading?: number;
  min: number;
  max: number;
  lines: number;
}

/**
 * A name set as large as its room sensibly allows, over as many as `lines` lines
 * and never broken inside a word. If it cannot all go in at the smallest size it is
 * shortened after a whole word, not in the middle of one.
 */
export function setName(name: string, { width, height = Infinity, ratio, leading = 1.05, min, max, lines }: Setting) {
  const words = name.trim().split(/\s+/);
  /** How many lines the words take at a size; more than any limit if one is too long. */
  const rows = (some: readonly string[], size: number) => {
    const across = Math.floor(width / (size * ratio));
    let count = 1;
    let used = -1;
    for (const word of some) {
      // Capitals after the first are wider than the average letter.
      const length = word.length + Math.max(0, (word.match(/[A-Z]/g)?.length ?? 0) - 1) * 0.3;
      if (length > across) return Infinity;
      if (used + 1 + length > across) {
        count += 1;
        used = length;
      } else used += 1 + length;
    }
    return count;
  };
  let best: { text: string; size: number; lines: number } | undefined;
  for (let size = max; size >= min; size -= 0.5) {
    const count = rows(words, size);
    if (count > lines || count * size * leading > height) continue;
    // A line fewer is worth a somewhat smaller size, but not a much smaller one.
    if (!best || (count < best.lines && size >= best.size * 0.72)) best = { text: name, size, lines: count };
  }
  if (best) return best;
  const most = Math.max(1, Math.min(lines, Math.floor(height / (min * leading))));
  for (let keep = words.length - 1; keep > 0; keep -= 1) {
    if (LOOSE.test(words[keep - 1].toUpperCase())) continue;
    const some = [...words.slice(0, keep - 1), `${words[keep - 1]}\u2026`];
    if (rows(some, min) <= most) return { text: some.join(' '), size: min, lines: rows(some, min) };
  }
  // One word longer than the object is wide: it has to break somewhere.
  return { text: name, size: min, lines: most };
}

/**
 * Words set on a split-flap board, a letter to a flap and never broken across
 * rows: on the fewest and so the largest flaps that take them all, between
 * `least` and `most` to a row. What cannot be fitted is left off at the end of a
 * word, as a real board does; only a single word too long for a row is cut.
 */
export function flapLines(text: string, rows: number, least: number, most: number): { lines: string[]; across: number } {
  const words = text.toUpperCase().split(/\s+/).filter(Boolean);
  const set = (across: number) => {
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.at(-1);
      if (last !== undefined && last.length + 1 + word.length <= across) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    return lines;
  };
  for (let across = least; across <= most; across += 1) {
    const lines = set(across);
    if (lines.length <= rows && lines.every((line) => line.length <= across)) return { lines, across };
  }
  const kept = set(most).slice(0, rows).map((line) => (line.length > most ? `${line.slice(0, most - 1)}.` : line));
  const end = (kept.at(-1) ?? '').split(' ');
  while (end.length > 1 && LOOSE.test(end[end.length - 1])) end.pop();
  return { lines: [...kept.slice(0, -1), end.join(' ')], across: most };
}

/** Text colour that reads on a "#rrggbb" background. */
export function isLight(hex: string): boolean {
  const value = parseInt(hex.slice(1), 16);
  if (Number.isNaN(value) || hex.length !== 7) return false;
  const [r, g, b] = [value >> 16, (value >> 8) & 255, value & 255];
  return r * 0.299 + g * 0.587 + b * 0.114 > 150;
}

/**
 * Room at the ends of a line of handwriting. Its last letter leans out past its
 * own width ("cooked", "read"), and in a browser a line that may be cut short is
 * clipped at exactly that width. Count both ends when fitting a size.
 */
export const HAND_ROOM = 6;

import type { FontName } from '@/theme/fonts';

/**
 * Cinzel's lower case is drawn as small capitals, so a name set as it is written
 * comes out in true small caps. The quotes and asides are Bodoni italic, and
 * "The End" is Pinyon, a copperplate script: a title house's three drawers.
 */
export const face = {
  name: 'Cinzel_700Bold',
  role: 'Cinzel_500Medium',
  aside: 'BodoniModa_600SemiBold_Italic',
  script: 'PinyonScript_400Regular',
} as const satisfies Record<string, FontName>;

/** Advance widths of the printable ASCII characters, in thousandths of the size, read from the font files. */
const WIDTHS = {
  name: [250,269,363,575,558,740,807,200,423,423,388,481,231,380,222,426,653,393,617,563,619,554,630,545,603,630,222,231,493,481,481,462,990,717,674,780,828,632,596,836,862,387,385,757,617,953,865,879,656,883,747,578,667,821,728,971,729,702,661,417,426,417,553,500,537,644,604,683,748,564,535,730,751,352,341,673,549,863,779,777,586,767,658,515,599,705,637,870,650,636,607,380,257,380,494],
  aside: [250,355,435,630,582,1000,817,234,369,369,635,530,255,360,236,520,644,471,583,554,634,538,590,536,586,590,234,255,560,560,560,571,1010,753,660,688,732,608,585,765,754,384,487,724,597,886,746,737,644,728,746,578,669,708,757,1045,759,741,583,356,520,346,545,560,500,562,510,465,568,483,381,604,576,308,276,529,303,831,580,510,559,516,441,435,340,581,528,758,553,554,461,302,230,302,688],
} as const;
export type Measured = keyof typeof WIDTHS;

/** How wide a run of text is at a size, with its tracking (in ems). */
export function widthOf(text: string, set: Measured, size: number, track = 0): number {
  let sum = 0;
  let count = 0;
  // An accented letter is as wide as the plain one; its accent is a mark of its own once taken apart.
  for (const one of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    sum += WIDTHS[set][one.charCodeAt(0) - 32] ?? 720;
    count += 1;
  }
  return (sum / 1000 + track * count) * size;
}

/** How many lines a text takes in a column, breaking between words as the page does. */
export function linesIn(text: string, set: Measured, size: number, width: number, track = 0): number {
  const room = width * 0.97;
  let lines = 1;
  let used = 0;
  for (const word of text.trim().split(/\s+/)) {
    const wide = widthOf(word, set, size, track);
    const space = used ? widthOf(' ', set, size, track) : 0;
    if (used && used + space + wide > room) {
      lines += 1;
      used = 0;
    }
    if (wide > room) {
      lines += Math.ceil(wide / room) - 1;
      used = wide % room;
    } else used += (used ? space : 0) + wide;
  }
  return lines;
}

export interface Fitted {
  size: number;
  lines: number;
  /** The name with its lines broken by hand, so that none is left with one short word. */
  text: string;
  /** It will not go in even so: cut it short at this many lines. */
  cut?: number;
}

/** Break a name into so many lines, as even as they can be. Null when a line will not fit. */
function evenly(words: readonly string[], lines: number, wide: (from: number, to: number) => number, room: number): number[] | null {
  // best[l][i]: the widest line when the first i words are on l lines.
  const best: number[][] = [[0]];
  const from: number[][] = [[]];
  for (let l = 1; l <= lines; l += 1) {
    best.push([]);
    from.push([]);
    for (let i = l; i <= words.length; i += 1) {
      for (let j = l - 1; j < i; j += 1) {
        const before = best[l - 1][j];
        const own = before === undefined ? Infinity : wide(j, i);
        if (own > room) continue;
        const most = Math.max(before, own);
        if (best[l][i] === undefined || most < best[l][i]) [best[l][i], from[l][i]] = [most, j];
      }
    }
  }
  if (best[lines][words.length] === undefined) return null;
  const breaks: number[] = [];
  for (let l = lines, i = words.length; l > 0; l -= 1) breaks.unshift((i = from[l][i]));
  return breaks;
}

/** A sentence in the italic with its lines about as long as each other, so that none ends on one word. */
export function evenText(text: string, width: number, size: number, most = 4): string {
  const words = text.trim().split(/\s+/);
  const lines = linesIn(text, 'aside', size, width);
  if (lines < 2 || lines > most) return text;
  const breaks = evenly(words, lines, (from, to) => widthOf(words.slice(from, to).join(' '), 'aside', size), width * 0.97);
  return breaks ? breaks.map((from, at) => words.slice(from, breaks[at + 1]).join(' ')).join('\n') : text;
}

/**
 * How a name is set: as large as it can be with every word whole, though one
 * line fewer is worth a slightly smaller letter. At the smallest size a name that
 * still will not go in is cut short.
 */
export function fitName(text: string, width: number, max: number, min: number, most: number, track: number): Fitted {
  const words = text.trim().split(/\s+/);
  const room = width * 0.97;
  // Everything grows with the size, so it is measured once.
  const each = words.map((word) => widthOf(word, 'name', 1, track));
  const space = widthOf(' ', 'name', 1, track);
  const wide = (from: number, to: number) => each.slice(from, to).reduce((a, b) => a + b, 0) + space * (to - from - 1);
  let chosen: Fitted | null = null;
  for (let lines = 1; lines <= Math.min(most, words.length); lines += 1) {
    for (let size = max; size >= min; size -= 1) {
      const breaks = evenly(words, lines, (from, to) => wide(from, to) * size, room);
      if (!breaks) continue;
      if (!chosen || size > chosen.size * 1.3) {
        chosen = { size, lines, text: breaks.map((from, at) => words.slice(from, breaks[at + 1]).join(' ')).join('\n') };
      }
      break;
    }
  }
  if (chosen) return chosen;
  const lines = Math.min(most, linesIn(text, 'name', min, width, track));
  return { size: min, lines, text, cut: lines };
}

/** A size at which a label goes on one line. (A browser will not shrink it by itself.) */
export function fitLine(text: string, width: number, size: number, track: number): number {
  const wide = widthOf(text, 'name', size, track);
  return wide <= width ? size : Math.max(8, Math.floor((size * width * 2) / wide) / 2);
}

/** A label as it goes on its plate. Set larger than usual it may take two lines, where one would have to be shrunk to fit. */
export function fitLabel(text: string, width: number, size: number, track: number, scale: number): { text: string; size: number; lines: 1 | 2 } {
  const one = fitLine(text, width, size, track);
  const words = text.trim().split(/\s+/);
  if (scale > 1 && words.length > 1) {
    for (let at = size; at > one; at -= 0.5) {
      const breaks = evenly(words, 2, (from, to) => widthOf(words.slice(from, to).join(' '), 'name', at, track), width);
      if (breaks) return { text: `${words.slice(0, breaks[1]).join(' ')}\n${words.slice(breaks[1]).join(' ')}`, size: at, lines: 2 };
    }
  }
  return { text, size: one, lines: 1 };
}

/** Bodoni's point leans on what follows it, so it is given a little more on that side. */
const POINT = '\u00a0·\u2009 ';

/**
 * The parts of an aside, "directed by King · 104 minutes · Rachel’s pick": on one
 * line if a slightly smaller letter will do it, or else broken between parts, with
 * no point left hanging at the end of a line.
 */
export function setAside(given: readonly string[], width: number, size: number): { text: string; lines: number; size: number } {
  const parts = given.filter(Boolean);
  if (!parts.length) return { text: '', lines: 0, size };
  const wide = (some: readonly string[], at: number) => widthOf(some.join(' ·  '), 'aside', at);
  for (const at of [size, size * 0.96, size * 0.92]) if (wide(parts, at) <= width) return { text: parts.join(POINT), lines: 1, size: at };
  const rows: string[][] = [[]];
  for (const part of parts) {
    const row = rows[rows.length - 1];
    if (row.length && wide([...row, part], size) > width) rows.push([part]);
    else row.push(part);
  }
  return { text: rows.map((row) => row.join(POINT)).join('\n'), lines: rows.reduce((sum, row) => sum + linesIn(row.join(' ·  '), 'aside', size, width), 0), size };
}

/** Leading for Cinzel, whose capitals have no descenders to clear. */
export const leading = (size: number) => Math.round(size * 1.26);

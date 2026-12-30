import { WIDTHS } from './widths';

/** Setting type to a measure: sizes and line breaks worked out from the letters' own widths. */
export type Face = keyof typeof WIDTHS;

const tables = new Map<Face, number[]>();
function tableOf(face: Face): number[] {
  let table = tables.get(face);
  if (!table) tables.set(face, (table = WIDTHS[face].wide.split(' ').map((one) => parseInt(one, 36) / 1000)));
  return table;
}

/** Letters with accents are as wide as those without. Whatever is not Latin is taken for a square. */
export function widthOf(text: string, face: Face, size: number, track = 0): number {
  const table = tableOf(face);
  let em = 0;
  for (const letter of text.normalize('NFD')) {
    const code = letter.codePointAt(0)!;
    if (code >= 0x300 && code < 0x370) continue;
    if (letter === '’' || letter === '‘') em += table[7];
    else if (letter === '…') em += table[14] * 3;
    else em += table[code - 32] ?? 1;
    em += track;
  }
  return em * size;
}

export interface Setting {
  width: number;
  height: number;
  lines: number;
  max: number;
  min: number;
  /** Line to line, in ems. */
  lead?: number;
  /** Between letters, in ems. */
  track?: number;
}

export interface SetType {
  lines: string[];
  size: number;
  lead: number;
  track: number;
  /** Its longest line. */
  width: number;
  height: number;
  /** Some of it had to be left off. */
  cut: boolean;
}

function greedy(words: string[], width: number, measure: (text: string) => number): string[] {
  const lines: string[] = [];
  for (const word of words) {
    const joined = lines.length > 0 ? `${lines[lines.length - 1]} ${word}` : null;
    if (joined !== null && measure(joined) <= width) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

/** The same number of lines, as nearly equal as the words allow, never ending on a lone little word. */
function even(words: string[], count: number, width: number, measure: (text: string) => number): string[] {
  let best = greedy(words, width, measure);
  if (count < 2) return best;
  let least = Math.max(...best.map(measure));
  for (let share = 0.95; share > 0.4; share -= 0.05) {
    const next = greedy(words, width * share, measure);
    if (next.length > count) break;
    const widest = Math.max(...next.map(measure));
    if (widest < least) [best, least] = [next, widest];
  }
  return best;
}

/** The largest size at which it fits, broken well. */
export function setType(text: string, face: Face, { width, height, lines: most, max, min, lead = 1.08, track = 0 }: Setting): SetType {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const done = (lines: string[], size: number, cut = false): SetType => ({
    lines, size, lead, track, cut, height: lines.length * size * lead,
    width: Math.max(0, ...lines.map((line) => widthOf(line, face, size, track))),
  });
  if (words.length === 0) return done([], max);
  const step = Math.max(0.5, max * 0.03);
  for (let size = max; size >= min; size -= step) {
    const measure = (one: string) => widthOf(one, face, size, track);
    const lines = greedy(words, width, measure);
    if (lines.length <= most && lines.length * size * lead <= height + 0.5 && lines.every((line) => measure(line) <= width)) {
      return done(even(words, lines.length, width, measure), Math.floor(size * 2) / 2);
    }
  }
  const measure = (one: string) => widthOf(one, face, min, track);
  const all = greedy(words, width, measure);
  const kept = all.slice(0, Math.max(1, Math.min(most, Math.floor(height / (min * lead)))));
  const last = kept.length - 1;
  const lines = kept.map((line, at) => {
    const more = at === last && all.length > kept.length;
    if (!more && measure(line) <= width) return line;
    let short = line;
    while (short.length > 1 && measure(`${short}…`) > width) short = short.slice(0, -1);
    return `${short.trimEnd()}…`;
  });
  return done(lines, min, lines.some((line, at) => line !== all[at]) || all.length > kept.length);
}

/** How far down to move a line so that its capitals sit in the middle of it. */
export function middle(face: Face, size: number): number {
  const { cap, up, down } = WIDTHS[face];
  return -((up - down) / 2 - cap / 2) * size;
}

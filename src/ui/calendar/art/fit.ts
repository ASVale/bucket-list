/**
 * Words on a drawing, set as large as they go. Worked out from the widths of the
 * letters, which are the same on every device, so nothing has to be measured.
 */
import { CHARS, FACE_METRICS } from './metrics';

const places = new Map([...CHARS].map((char, at) => [char, at]));

/** How wide words are, in ems. */
function ems(text: string, face: string): number {
  const widths = FACE_METRICS[face]?.widths;
  let sum = 0;
  // An accented letter is as wide as the letter.
  for (const char of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) sum += widths?.[places.get(char) ?? -1] ?? 700;
  return sum / 1000;
}

export interface Setting {
  /** A font's own name, from `font`. */
  face: string;
  fill: string;
  /** The largest and smallest it is set. */
  max: number;
  min?: number;
  /** The most lines. */
  lines?: number;
  /** From one line to the next, of the size. */
  lead?: number;
  caps?: boolean;
}

interface Fitted {
  size: number;
  lines: string[];
}

function laid(words: readonly string[], widths: readonly number[], space: number, room: number): { lines: string[]; widest: number } {
  const lines: string[] = [];
  let widest = 0;
  let width = 0;
  words.forEach((word, i) => {
    const longer = width + space + widths[i]!;
    if (lines.length > 0 && longer <= room) {
      lines[lines.length - 1] += ` ${word}`;
      width = longer;
    } else {
      lines.push(word);
      width = widths[i]!;
    }
    widest = Math.max(widest, width);
  });
  return { lines, widest };
}

/** Words that will not go in at the smallest size lose their end, not their edge. */
export function cutTo(text: string, face: string, size: number, room: number): string {
  if (ems(text, face) * size <= room) return text;
  let short = text;
  while (short.length > 1 && ems(`${short}…`, face) * size > room) short = short.slice(0, -1);
  return `${short.trimEnd()}…`;
}

export function fit(text: string, width: number, height: number, { face, max, min = 5, lines: most = 3, lead = 1.05 }: Omit<Setting, 'fill' | 'caps'>): Fitted {
  const words = text.split(/\s+/).filter(Boolean);
  const widths = words.map((word) => ems(word, face));
  const space = ems(' ', face);
  for (let size = max; ; size -= 0.5) {
    const { lines, widest } = laid(words, widths, space, width / size);
    if (lines.length <= most && lines.length * size * lead <= height && widest * size <= width) return { size, lines };
    if (size > min) continue;
    const kept = lines.slice(0, most);
    if (lines.length > most) kept[most - 1] += '…';
    return { size, lines: kept.map((line) => cutTo(line, face, size, width)) };
  }
}

const ESCAPED: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '~': '&#126;' };
/** Somebody's own words, safe inside a drawing. (`~` stands for the drawing's own name.) */
export const escaped = (text: string): string => text.replace(/[&<>"'~]/g, (char) => ESCAPED[char]!);

const tenth = (value: number) => Math.round(value * 10) / 10;

/** The words, in the middle of a box. */
export function words(text: string, x: number, y: number, width: number, height: number, setting: Setting): string {
  const { face, fill, lead = 1.05, caps } = setting;
  const { size, lines } = fit(caps ? text.toUpperCase() : text, width, height, setting);
  const top = y + (height - lines.length * size * lead) / 2;
  return lines
    .map((line, i) => `<text x="${tenth(x + width / 2)}" y="${tenth(top + size * (0.8 + i * lead) + (size * (lead - 1)) / 2)}" text-anchor="middle" font-family="${face}" font-size="${size}" fill="${fill}">${escaped(line)}</text>`)
    .join('');
}

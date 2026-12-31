/** Measuring handwriting, so that lines can be broken and struck without a layout pass. */

// Advance widths of Caveat Bold for ASCII 32–126, in hundredths of an em, read
// from the font file. (The chalkboard keeps the same table for its own fitting.)
const WIDTHS = [
  24, 21, 24, 56, 45, 60, 56, 12, 33, 33, 36, 45, 20, 33, 20, 33, 45, 45, 45, 45, 45, 43, 47, 45, 45,
  44, 20, 20, 45, 45, 45, 37, 64, 51, 52, 48, 59, 53, 47, 49, 57, 41, 32, 51, 43, 73, 62, 51, 47, 49,
  54, 50, 46, 48, 49, 72, 52, 50, 52, 33, 33, 33, 45, 45, 35, 45, 44, 36, 40, 33, 30, 36, 47, 20, 21,
  37, 18, 57, 46, 36, 38, 38, 36, 35, 33, 37, 33, 52, 34, 34, 32, 33, 33, 33, 45,
];

/** Width of `text` at `size`, in points. */
export function widthOf(text: string, size: number): number {
  return measure(text, WIDTHS, size);
}

function measure(text: string, widths: readonly number[], size: number): number {
  let sum = 0;
  for (const letter of text.normalize('NFD')) {
    const code = letter.codePointAt(0) ?? 0;
    if (code >= 0x300 && code <= 0x36f) continue; // accents sit on the letter before
    sum += widths[code - 32] ?? 58;
  }
  return (sum * size) / 100;
}

// The same for Yeseva One, which the pad is printed in.
const PRINTED = [
  28, 31, 37, 65, 60, 75, 69, 21, 36, 36, 39, 52, 24, 47, 24, 35, 67, 42, 58, 58, 60, 57, 62, 53, 62,
  62, 24, 24, 50, 46, 50, 56, 84, 68, 68, 65, 72, 64, 61, 70, 76, 38, 55, 69, 61, 98, 74, 74, 68, 74,
  70, 60, 64, 71, 66, 98, 66, 66, 64, 35, 35, 35, 48, 39, 22, 60, 62, 53, 62, 56, 42, 60, 66, 34, 33,
  60, 34, 95, 66, 61, 62, 62, 50, 54, 45, 65, 56, 84, 56, 56, 54, 37, 22, 37, 52,
];

/** Width of printed `text` at `size`, in points. */
export function printedWidth(text: string, size: number): number {
  return measure(text, PRINTED, size);
}

/** No larger than `size`, and small enough to go on one line of `room`. */
export const fitted = (text: string, size: number, room: number) => Math.min(size, room / widthOf(text, 1));

/** Cut to fit on one line, with an ellipsis if anything was lost. */
export function trimTo(text: string, size: number, width: number): string {
  if (widthOf(text, size) <= width) return text;
  const letters = [...text];
  while (letters.length > 1 && widthOf(`${letters.join('').trimEnd()}…`, size) > width) letters.pop();
  return `${letters.join('').trimEnd()}…`;
}

/** Break into at most `most` lines; the last is cut short if there is more. */
export function breakLines(text: string, size: number, width: number, most: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (let at = 0; at < words.length; at++) {
    const longer = line ? `${line} ${words[at]}` : words[at];
    if (!line || widthOf(longer, size) <= width) {
      line = longer;
      continue;
    }
    if (lines.length === most - 1) {
      line = [line, ...words.slice(at)].join(' ');
      break;
    }
    lines.push(trimTo(line, size, width));
    line = words[at];
  }
  lines.push(trimTo(line, size, width));
  return lines;
}

export function hash(text: string): number {
  let value = 2166136261;
  for (let at = 0; at < text.length; at++) value = Math.imul(value ^ text.charCodeAt(at), 16777619);
  value ^= value >>> 15;
  return ((Math.imul(value, 2246822519) >>> 0) ^ (value >>> 13)) >>> 0;
}

/** Repeatable random numbers from 0 to 1. */
export function randomFrom(seed: number): () => number {
  let state = (seed ^ 0x9e3779b9) | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Measuring the felt-tip, so that a name can be broken into lines without a layout pass. */

// Advance widths of Gochi Hand for ASCII 32–126, in hundredths of an em, read from the font file.
const WIDTHS = [
  24, 25, 42, 45, 45, 64, 46, 25, 28, 28, 35, 49, 31, 31, 31, 24, 57, 40, 49, 52, 47, 53, 51, 52, 55,
  50, 31, 31, 33, 45, 33, 50, 99, 59, 51, 54, 65, 62, 51, 63, 57, 24, 53, 55, 37, 69, 65, 60, 55, 67,
  52, 46, 38, 58, 56, 85, 53, 46, 65, 34, 29, 34, 45, 51, 42, 56, 53, 34, 59, 52, 31, 57, 54, 22, 29,
  45, 22, 71, 48, 52, 49, 60, 35, 37, 41, 47, 44, 77, 53, 49, 44, 36, 25, 36, 47,
];
const OTHERS: Record<string, number> = { '£': 44, '…': 71, '’': 31, '‘': 31 };

/** Width of `text` at `size`, in points. */
export function widthOf(text: string, size: number): number {
  let sum = 0;
  for (const letter of text.normalize('NFD')) {
    const code = letter.codePointAt(0) ?? 0;
    if (code >= 0x300 && code <= 0x36f) continue; // accents sit on the letter before
    sum += WIDTHS[code - 32] ?? OTHERS[letter] ?? 62;
  }
  // Written by hand it takes a little more than it measures.
  return (sum * size * 1.03) / 100;
}

function trimTo(text: string, size: number, width: number, more: boolean): string {
  if (!more && widthOf(text, size) <= width) return text;
  const letters = [...text];
  while (letters.length > 1 && widthOf(`${letters.join('').trimEnd()}…`, size) > width) letters.pop();
  return `${letters.join('').trimEnd()}…`;
}

export interface Fitted {
  lines: string[];
  size: number;
}

/** The largest size between `max` and `min` at which it fits; cut short with an ellipsis if none does. */
export function fitHand(text: string, { width, lines: most, max, min }: { width: number; lines: number; max: number; min: number }): Fitted {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wrap = (size: number) => {
    const lines: string[] = [];
    for (const word of words) {
      const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
      if (lines.length && widthOf(longer, size) <= width) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
    return lines;
  };
  for (let size = max; size > min; size -= 1) {
    const lines = wrap(size);
    if (lines.length <= most && lines.every((line) => widthOf(line, size) <= width)) return { lines, size };
  }
  const lines = wrap(min);
  const kept = lines.slice(0, most);
  return { lines: kept.map((line, at) => trimTo(line, min, width, at === most - 1 && lines.length > most)), size: min };
}

/**
 * Fits a name on a mat. React Native's own shrink-to-fit does nothing on web
 * and never re-wraps, so the size and the line breaks are worked out here from
 * approximate letter widths (Barlow Condensed bold capitals, erring wide).
 */
const WIDTHS: Record<string, number> = { ' ': 0.2, I: 0.26, "'": 0.2, '’': 0.2, '.': 0.24, '-': 0.32, J: 0.44, L: 0.42, E: 0.45, F: 0.43, M: 0.64, W: 0.74, '&': 0.56 };
const USUAL = 0.51;

export function widthOf(text: string, size: number, spacing = 0.03): number {
  let em = 0;
  for (const letter of text.toUpperCase()) em += (WIDTHS[letter] ?? USUAL) + spacing;
  return em * size;
}

export interface Fitted {
  lines: string[];
  size: number;
}

function wrap(words: string[], size: number, width: number): string[] {
  const lines: string[] = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last !== undefined && widthOf(`${last} ${word}`, size) <= width) {
      lines[lines.length - 1] = `${last} ${word}`;
    } else {
      lines.push(word);
    }
  }
  return lines;
}

/** One line of typewriting made as much bigger as its room allows, and never smaller than usual. */
export const typed = (text: string, size: number, room: number, grown: number): number =>
  Math.max(size, Math.min(size * grown, room / Math.max(1, text.length * 0.62)));

/** The biggest size, between `max` and `min`, at which the text fits. */
export function fitText(
  text: string,
  { width, maxLines, max, min }: { width: number; maxLines: number; max: number; min: number },
): Fitted {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: [], size: max };
  for (let size = max; size >= min; size -= 0.5) {
    const lines = wrap(words, size, width);
    if (lines.length <= maxLines && lines.every((line) => widthOf(line, size) <= width)) {
      return { lines, size };
    }
  }
  const lines = wrap(words, min, width);
  const kept = lines.slice(0, maxLines).map((line) => trim(line, min, width, false));
  if (lines.length > maxLines) {
    kept[maxLines - 1] = trim(lines[maxLines - 1], min, width, true);
  }
  return { lines: kept, size: min };
}

function trim(line: string, size: number, width: number, more: boolean): string {
  if (!more && widthOf(line, size) <= width) return line;
  let cut = line;
  while (cut.length > 1 && widthOf(`${cut}…`, size) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

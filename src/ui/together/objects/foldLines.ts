/**
 * Lay words out on a board of so many letters across: whole words on a line,
 * a word too long for the board cut at its edge, as a real board would.
 */
export function foldLines(text: string, columns: number, most: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + 1 + word.length <= columns) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word.slice(0, columns));
  }
  return lines.length === 0 ? [''] : lines.slice(0, most);
}

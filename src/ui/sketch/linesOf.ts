/** How many lines words take when each line holds so many letters. */
export function linesOf(words: string, across: number): number {
  let lines = 1;
  let used = -1;
  for (const word of words.trim().split(/\s+/)) {
    if (used >= 0 && used + 1 + word.length <= across) {
      used += 1 + word.length;
      continue;
    }
    if (used >= 0) lines += 1;
    // A word too long for a line is broken, and goes on over the next.
    lines += Math.max(0, Math.ceil(word.length / across) - 1);
    used = word.length % across || word.length;
  }
  return lines;
}

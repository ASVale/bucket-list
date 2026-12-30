import { countOf, foldForSearch, normaliseLine } from '@/core';

/** The most lines taken from one paste, so a stray document cannot swamp a list. */
export const PASTE_LIMIT = 500;

export interface LinesRead {
  /** Tidied titles to add, in order. */
  add: string[];
  /** Already on the list, or repeated within what was pasted. */
  duplicates: number;
  blanks: number;
  /** Cut to the longest title allowed (these are still in `add`). */
  shortened: number;
  /** Lines past `PASTE_LIMIT`, not added. */
  over: number;
}

/** Bullets, numbering and tick boxes that come along when a list is copied. */
const MARKER = /^(?:[-*•·–—▪◦‣]\s+|\d{1,3}[.)]\s+)?(?:\[[ xX]?\]\s*|[☐☑☒✓✔]\s*)?/;

const keyOf = (title: string) => foldForSearch(title);

/**
 * Split typed or pasted text into item titles: one per line, tidied, without
 * blanks or anything already there (ignoring case and accents). List markers
 * are only removed when there are several lines, so "3) Men" typed on its own
 * stays as it is.
 */
export function readLines(text: string, existing: readonly string[], maxLength: number): LinesRead {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
  const many = lines.length > 1;
  const seen = new Set(existing.map(keyOf));
  const read: LinesRead = { add: [], duplicates: 0, blanks: 0, shortened: 0, over: 0 };

  for (const line of lines) {
    const tidy = normaliseLine(line);
    const letters = [...(many ? tidy.replace(MARKER, '') : tidy)];
    const title = letters.slice(0, maxLength).join('').trimEnd();
    if (!title) {
      read.blanks++;
    } else if (seen.has(keyOf(title))) {
      read.duplicates++;
    } else if (read.add.length >= PASTE_LIMIT) {
      read.over++;
    } else {
      seen.add(keyOf(title));
      read.add.push(title);
      if (letters.length > maxLength) read.shortened++;
    }
  }
  return read;
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What happened to the lines, in a sentence or two. Null when it went without saying. */
export function tellLines(read: LinesRead, noun: string, maxLength: number): string | null {
  const skipped = [
    read.duplicates > 0 ? `${read.duplicates} already on the list` : null,
    read.blanks > 0 ? `${read.blanks} blank` : null,
    read.over > 0 ? `${read.over} past the ${PASTE_LIMIT} that fit in one go` : null,
  ].filter(Boolean);
  const total = read.duplicates + read.blanks + read.over;
  if (read.add.length === 1 && total === 0 && read.shortened === 0) return null;
  if (read.add.length === 0 && read.duplicates === 0) return null;

  const added = read.add.length === 0 ? 'Nothing added.' : `Added ${countOf(read.add.length, noun)}.`;
  const left = total === 0 ? '' : total === read.duplicates && total === 1 && read.add.length === 0
    ? ' That one is already on the list.'
    : ` Skipped ${total}: ${skipped.join(', ')}.`;
  const cut = read.shortened === 0
    ? ''
    : ` ${plural(read.shortened, 'was', 'were')} too long, so cut to ${maxLength} letters.`;
  return `${added}${left}${cut}`;
}

/** Telling whether what was found is the thing meant. A wrong picture is worse than none. */
import type { Known, Match } from './types';

export const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    // The two spellings of a film's name.
    .replace(/(neighbo|colo|favo|harbo|hono)ur/g, '$1r')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9\u00df-\u024f]+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');

/** "The Office (UK)" and "Dune (2021 film)" without what is in the brackets. */
export const bare = (title: string) => title.replace(/\s*\([^)]*\)\s*$/, '');

/** A book's title without what follows it: ": a life", "or, The Modern Prometheus". */
const short = (title: string) => title.split(/\s*[:;]\s*|,?\s+or[,;]?\s+(?=the\s)/i)[0];

export function sameTitle(a: string, b: string, subtitled = false): boolean {
  const key = (title: string) => plain(bare(title)).replace(/ /g, '');
  if (key(a) === key(b)) return true;
  return subtitled && key(short(a)) === key(short(b));
}

/**
 * Every name the list gives is among those found: "Bong" is in "Bong Joon Ho",
 * "Kwan & Scheinert" needs both, and "Emily Brontë" is not "Charlotte Brontë".
 * Initials are not looked at: they are written too many ways.
 */
export function samePeople(known: string, found: readonly string[]): boolean {
  const words = new Set(found.flatMap((name) => plain(name).split(' ')));
  return known
    .split(/\s*(?:&|,| and )\s*/)
    .every((person) => plain(person.replace(/\b[A-Z]\.\s*/g, '')).split(' ').filter(Boolean).every((word) => words.has(word)));
}

/** Those whose title, and year or names where both are known, agree. */
export function candidates(matches: readonly Match[], title: string, known: Known): Match[] {
  return matches.filter((match) => {
    if (!sameTitle(match.title, title, match.topic === 'book' && Boolean(known.by))) return false;
    const year = match.facts.year;
    // A book's first year is too often wrong to turn one away for it.
    if (match.topic !== 'book' && known.year !== undefined && (typeof year !== 'number' || Math.abs(year - known.year) > 1)) return false;
    return !known.by || !match.by?.length || samePeople(known.by, match.by);
  });
}

/** The one among the candidates, or null where it could be more than one. */
export function theOne(found: readonly Match[], known: Known): Match | null {
  if (found.length === 0) return null;
  const topic = found[0].topic;
  if (topic === 'book') {
    // The same author's book twice is one book listed twice: take the fuller entry.
    const [first, second] = [...found].sort((a, b) => (b.editions ?? 0) - (a.editions ?? 0));
    if (known.by) return first.by?.length ? first : null;
    return !second || (first.editions ?? 0) >= 5 * Math.max(second.editions ?? 0, 1) ? first : null;
  }
  // A director can only vouch for one whose directors are known.
  if (known.year === undefined && known.by) return found.length === 1 && found[0].by?.length ? found[0] : null;
  if (found.length === 1) return found[0];
  const exact = found.filter((match) => match.facts.year === known.year);
  return known.year !== undefined && exact.length === 1 ? exact[0] : null;
}

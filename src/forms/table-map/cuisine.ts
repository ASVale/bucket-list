import { RIM_INKS } from './palette';

/**
 * How a plate says what is cooked there, without leaning on colour: two letters
 * in the well of the plate, and a pattern round its rim. The colour of the rim
 * is a third hint, never the only one.
 */
export type Rim = 'band' | 'rings' | 'dots' | 'checks' | 'ticks';

export interface Mark {
  /** As the list writes it: "Middle Eastern". */
  name: string;
  /** "ME", "It": never the same letters twice on one list. */
  letters: string;
  rim: Rim;
  colour: string;
}

const RIMS: readonly Rim[] = ['band', 'rings', 'dots', 'checks', 'ticks'];

/** Kitchens common enough to be given a rim of their own choosing; anything else takes one by its name. */
const KNOWN: Readonly<Record<string, readonly [rim: Rim, colour: string]>> = {
  italian: ['band', '#B5402B'],
  japanese: ['rings', '#24445C'],
  indian: ['dots', '#C98A1B'],
  thai: ['ticks', '#5E7F2E'],
  chinese: ['checks', '#1F6F54'],
  spanish: ['band', '#B9742A'],
  french: ['rings', '#2B3F7A'],
  greek: ['checks', '#2E6F95'],
  mexican: ['ticks', '#A4532B'],
  'middle eastern': ['dots', '#8B1E3F'],
  korean: ['band', '#6A3F7A'],
  british: ['rings', '#7A4E2D'],
};

const key = (name: string) => name.trim().toLowerCase();

/** A small steady number from a word (FNV-1a), so the same word always dresses the same way. */
export function numberOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let at = 0; at < text.length; at++) {
    hash ^= text.charCodeAt(at);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const lettersOnly = (word: string) => [...word].filter((one) => /\p{L}|\p{N}/u.test(one));

/** Every pair of letters a name could go by, best first. */
function candidates(name: string): string[] {
  const words = name.trim().split(/[\s\-/&]+/).map(lettersOnly).filter((word) => word.length > 0);
  if (words.length === 0) return [];
  const out: string[] = [];
  const first = words[0];
  if (words.length > 1) out.push((first[0] + words[1][0]).toUpperCase());
  const rest = words.flat().slice(1);
  // "It", then the first letter with each later one in turn: "Mx" before "Mi" would be nicer, but steadier wins.
  for (const letter of rest) out.push(first[0].toUpperCase() + letter.toLowerCase());
  if (rest.length === 0) out.push(first[0].toUpperCase());
  return [...new Set(out)];
}

/**
 * The marks for every cuisine on a list. Letters are handed out in alphabetical
 * order of the names, so adding a place does not change the letters of a
 * cuisine that sorts before it.
 */
export function marksFor(cuisines: readonly string[]): Map<string, Mark> {
  const names = [...new Map(cuisines.filter((one) => one.trim()).map((one) => [key(one), one.trim()])).values()].sort((a, b) =>
    a.localeCompare(b, 'en'),
  );
  const taken = new Set<string>();
  const marks = new Map<string, Mark>();
  for (const name of names) {
    const options = candidates(name);
    let letters = options.find((one) => !taken.has(one.toLowerCase()));
    for (let n = 2; !letters && n < 100; n++) {
      const numbered = `${(options[0] ?? '?')[0]}${n}`;
      if (!taken.has(numbered.toLowerCase())) letters = numbered;
    }
    letters ??= '?';
    taken.add(letters.toLowerCase());
    const known = KNOWN[key(name)];
    const n = numberOf(key(name));
    marks.set(key(name), {
      name,
      letters,
      rim: known?.[0] ?? RIMS[n % RIMS.length],
      colour: known?.[1] ?? RIM_INKS[(n >>> 3) % RIM_INKS.length],
    });
  }
  return marks;
}

/** The mark of one cuisine, or undefined for a place that does not say. */
export function markOf(marks: ReadonlyMap<string, Mark>, cuisine: string | undefined): Mark | undefined {
  return cuisine ? marks.get(key(cuisine)) : undefined;
}

/** What a screen reader is told a rim looks like, for the key to the map. */
export const RIM_WORDS: Readonly<Record<Rim, string>> = {
  band: 'a solid band',
  rings: 'two thin rings',
  dots: 'a ring of dots',
  checks: 'a checked border',
  ticks: 'a fine fluted edge',
};

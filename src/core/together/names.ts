import { LIMITS } from '../social/validate';
import { lengthOf, normaliseLine } from '../social/text';

export const MAX_CHOOSERS = 4;
/** Short enough to be written on the front of an envelope. */
export const CHOOSER_NAME_MAX = Math.min(16, LIMITS.displayName);

const STAND_INS = ['You', 'Them', 'Somebody else', 'One more'] as const;

/** What to call the person at this place (from 0) if they are given no name. */
export const standInName = (place: number): string => STAND_INS[place] ?? `Person ${place + 1}`;

/**
 * Names as typed → names to use: tidied, cut to length, blanks filled in, and
 * two people of the same name told apart ("Sam", "Sam 2"), because the phone is
 * handed over by name.
 */
export function tidyChoosers(typed: readonly string[]): string[] {
  const used = new Set<string>();
  return typed.slice(0, MAX_CHOOSERS).map((name, place) => {
    const line = normaliseLine(name);
    const cut = lengthOf(line) > CHOOSER_NAME_MAX ? [...line].slice(0, CHOOSER_NAME_MAX).join('').trimEnd() : line;
    const base = cut || standInName(place);
    let unique = base;
    for (let n = 2; used.has(unique.toLowerCase()); n++) unique = `${base} ${n}`;
    used.add(unique.toLowerCase());
    return unique;
  });
}

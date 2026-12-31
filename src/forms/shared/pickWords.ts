import type { Collection } from '@/core';

import { oneOf } from '../words';

/** What the button that chooses for you says, the same on every list. */
export interface PickWords {
  /** On the button: "Pick a film for me". */
  full: string;
  /** Where there is no room for that: "Pick a film". */
  short: string;
  /** Read out, whichever of the two is showing. */
  spoken: string;
  /** Where it chooses from what is done: "Pick a film to watch again". */
  again: string;
}

/** Longer than these and the button says "one" instead. */
const [LONGEST, LONGEST_SHORT] = [18, 13];

/** Where the place is not what is chosen: nobody says “pick a water”. By the list's word for a thing, and for done. */
const DOING: Record<string, string> = { 'water swum': 'swim' };
/** Say nothing about what is on the list. */
const EMPTY = /^(things?|ones?|entry|entries|others?|stuff|)$/i;
/** End in an s, and are one of something. */
const ONE_ALREADY = /(ss|us|is|series|species|news|gas|lens|atlas|canvas|christmas)$/i;
const ODD: Record<string, string> = { people: 'person', children: 'child', men: 'man', women: 'woman', knives: 'knife', shelves: 'shelf', loaves: 'loaf' };

/** One of them, if somebody wrote down the word for several: "films" is "film", and "series" is as it was. */
function singular(noun: string): string {
  const [, lead, word] = /^(.*?)(\S*)$/.exec(noun)!;
  const odd = ODD[word.toLowerCase()];
  if (odd) return lead + odd;
  if (!/s$/i.test(word) || ONE_ALREADY.test(word)) return noun;
  if (/(mov|cook|brown|p|t|l|smooth|zomb)ies$/i.test(word)) return noun.slice(0, -1);
  if (/ies$/i.test(word)) return `${noun.slice(0, -3)}y`;
  return noun.slice(0, /(ch|sh|x|ss|zz)es$/i.test(word) ? -2 : -1);
}

/**
 * The words for a list's pick button. Plain, and the same everywhere: what a
 * form adds of its own is how the thing is chosen, never a joke in this place.
 */
export function pickWords({ wording }: Pick<Collection, 'wording'>): PickWords {
  const one = singular((wording.noun ?? '').replace(/\s+/g, ' ').trim());
  const noun = DOING[`${one} ${wording.done ?? ''}`.trim().toLowerCase()] ?? one;
  const said = (most: number) => (EMPTY.test(noun) || noun.length > most ? 'one' : oneOf(noun));
  const full = `Pick ${said(LONGEST)} for me`;
  const todo = wording.todo?.trim() ?? '';
  return {
    full,
    short: `Pick ${said(LONGEST_SHORT)}`,
    spoken: full,
    again: `Pick ${said(LONGEST)} ${todo.startsWith('to ') ? todo : 'to do'} again`,
  };
}

import type { Collection } from '@/core';

import { capital, oneOf, wordsFor, type FormWords } from '../words';
import { pickWords, type PickWords } from '../shared/pickWords';
import type { Facet } from './filter';
import type { ProviderId } from './provider/types';

/**
 * Everything the form says. Any list can be given this style, so what is about
 * the list comes from its own words; the trade's own phrases (a table, the
 * kitchen, what is cooked) are only for a list that is about eating out (`home`).
 * `foreignWords.test.tsx` holds it to that.
 */
export interface Words extends FormWords {
  /** The heading over what a place cooks: "Cuisine", or "Kind" on any other list. */
  kind: string;
  facet: Readonly<Record<Facet, string>>;
  /** "Any cuisine" */
  anyFacet: Readonly<Record<Facet, string>>;
  pick: PickWords;
  bellHint: string;
  chosen: string;
  again: string;
  makeNext: string;
  isNext: string;
  tick: string;
  untick: string;
  /** The pin on the map: told apart from the plus in the header, which asks for no place. */
  dropPin: string;
  addTitle: string;
  nameLabel: string;
  kindPlaceholder: string;
  emptyTodo: string;
  emptyDone: string;
  allDone: string;
  nothingMatches: string;
  takeAway: string;
}

export function wordsOf(collection: Collection): Words {
  const base = wordsFor(collection, 'table-map');
  const { home, noun, nouns, done, todo } = base;
  const kind = home ? 'Cuisine' : 'Kind';
  return {
    ...base,
    kind,
    facet: { areas: 'Area', cuisines: kind, prices: 'Price', tags: 'Tags' },
    anyFacet: { areas: 'Anywhere', cuisines: home ? 'Any cuisine' : 'Any kind', prices: 'Any price', tags: 'Any tag' },
    pick: pickWords(collection),
    bellHint: home ? 'Chooses somewhere to eat from what the filters show' : `Chooses ${oneOf(noun)} from what the filters show`,
    chosen: home ? 'Your table awaits' : 'The bell says',
    again: 'Pick another',
    makeNext: home ? 'Make it the next booking' : 'Make it next',
    isNext: home ? 'The next booking' : 'Next',
    tick: home ? 'We’ve eaten here' : capital(done),
    untick: home ? 'We haven’t, after all' : `Not ${done} after all`,
    dropPin: `Drop a pin for ${oneOf(noun)}`,
    addTitle: home ? 'Somewhere new to eat' : `A new ${noun}`,
    nameLabel: home ? 'What is it called?' : `Name of the ${noun}`,
    kindPlaceholder: home ? 'Italian, Thai, chippy…' : 'What kind it is',
    emptyTodo: home
      ? 'Nowhere to try yet. Add somewhere with the plus at the top, or drop a pin for it on the map, and it gets a place setting.'
      : `Nothing ${todo} yet. Add ${oneOf(noun)} with the plus at the top, or drop a pin for it on the map.`,
    emptyDone: home ? 'Nowhere eaten at yet. The washing-up can wait.' : `Nothing ${done} yet.`,
    allDone: home ? 'Every plate cleared. Time to find somewhere new.' : `Every one ${done}. Add another when you hear of one.`,
    nothingMatches: `No ${nouns} match. Loosen a filter.`,
    takeAway: 'Take it to another map',
  };
}

/** What each map is called, in a sentence and on a button. */
export const MAP_NAMES: Readonly<Record<ProviderId, string>> = {
  drawn: 'Our own drawing',
  google: 'Google’s map',
  apple: 'Apple’s map',
};

/** A map's name in the middle of a sentence: "our own drawing", "Google’s map". */
export const mapInSentence = (provider: ProviderId): string => (provider === 'drawn' ? 'our own drawing' : MAP_NAMES[provider]);

export const price = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** "been 3 times" for a place gone back to; '' for the first and only time. */
export function timesWord(visits: number): string {
  if (visits <= 0) return '';
  return visits === 1 ? 'been twice' : `been ${visits + 1} times`;
}

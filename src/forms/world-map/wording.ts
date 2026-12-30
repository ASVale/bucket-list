import type { Collection } from '@/core';

import { oneOf, wordsFor } from '../words';

/**
 * What the poster says. The list's own words everywhere; the traveller's turns
 * of phrase only on a list of places to travel to (`home`). The poster's own
 * objects (leaf, coin, pin) can be named on any list.
 */
export interface PosterWords {
  home: boolean;
  noun: string;
  nouns: string;
  done: string;
  Done: string;
  todo: string;
  Todo: string;
  /** Under the title. */
  strap: string;
  /** Section headings in the drawer. */
  shortlist: string;
  rest: string;
  /** Said beside an empty shortlist, where the list keeps one. */
  noShortlist: string;
  /** The tick. */
  rub: string;
  rubbing: string;
  /** Heading the done card: "Been 14 Mar 2026". */
  been(date: string): string;
  /** "been 3 times" */
  times(count: number): string;
  again: string;
  /** The randomiser. */
  toss: string;
  tossed: string;
  tossAgain: string;
  nothingLeft: string;
  /** The link to the timeline. */
  years: string;
  yearsHint: string;
  /** When everything is done. */
  finished: string;
  finishedLine: string;
  /** When the list has nothing on it. */
  empty: string;
  /** Under a thing with nowhere to draw it. */
  offMap: string;
  loading: string;
}

const count = (times: number) => (times === 2 ? 'twice' : `${times} times`);

export function posterWords(collection: Collection): PosterWords {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'world-map');
  const own = { home, noun, nouns, done, Done, todo, Todo: todo.charAt(0).toUpperCase() + todo.slice(1) };
  if (home) {
    return {
      ...own,
      strap: 'gold leaf = not yet',
      shortlist: 'The shortlist',
      rest: 'Still under the leaf',
      noShortlist: 'Nowhere shortlisted. Flag a few below and they come up here, ahead of the rest of the world.',
      rub: 'Rub the leaf off',
      rubbing: 'Scratching…',
      been: (date) => (date ? `Been ${date}` : 'Been, some time or other'),
      times: (times) => `been ${count(times)}`,
      again: 'Went again?',
      toss: 'Toss the coin',
      tossed: 'Heads. The coin says',
      tossAgain: 'Toss again',
      nothingLeft: 'No leaf left to land on. The coin has retired.',
      years: 'The trips, year by year',
      yearsHint: 'Opens the timeline of your travels',
      finished: 'The whole world, scratched.',
      finishedLine: 'Not a fleck of leaf left. Frame it.',
      empty: 'A blank poster. Turn it over and write somewhere in.',
      offMap: 'Not on the poster: it has no place to pin it to.',
      loading: 'Unrolling the poster',
    };
  }
  return {
    ...own,
    strap: `gold leaf = ${todo}`,
    shortlist: 'The shortlist',
    rest: 'Everything else',
    noShortlist: `Nothing shortlisted. Flag ${oneOf(noun)} below and it comes up here, ahead of the rest.`,
    rub: 'Rub the leaf off',
    rubbing: 'Scratching…',
    been: (date) => (date ? `${Done} ${date}` : `${Done}, some time or other`),
    times: (times) => `${done} ${count(times)}`,
    again: 'Again since?',
    toss: 'Toss the coin',
    tossed: 'Heads. The coin says',
    tossAgain: 'Toss again',
    nothingLeft: 'No leaf left to land on. The coin has retired.',
    years: 'Year by year',
    yearsHint: 'Opens the timeline',
    finished: `Every ${noun} ${done}.`,
    finishedLine: 'Not a fleck of leaf left. Frame it.',
    empty: 'A blank poster. Turn it over and write something in.',
    offMap: 'Not on the poster: it has no place to pin it to.',
    loading: 'Unrolling the poster',
  };
}

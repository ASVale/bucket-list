import type { Collection } from '@/core';

import { pickWords } from '../shared/pickWords';
import { capital, oneOf, wordsFor } from '../words';

/**
 * What the chart says. The list's own words everywhere; a swimmer's turns of
 * phrase only on a list of places to swim (`home`). The chart's own things
 * (the ring, the line, the marker) can be named on any list.
 */
export interface ChartWords {
  home: boolean;
  noun: string;
  nouns: string;
  done: string;
  Done: string;
  todo: string;
  Todo: string;
  /** Section headings in the drawer. */
  shortlist: string;
  rest: string;
  noShortlist: string;
  /** The tick. */
  dive: string;
  diveHint: string;
  diving: string;
  /** The ring was let go of before the water closed over. */
  diveShort: string;
  /** "Swum 5 Sep 2026" */
  been(date: string): string;
  /** "3 dips" */
  times(count: number): string;
  again: string;
  /** The randomiser: plain on its button, in the swimmer's own way once it has landed. */
  pick: string;
  /** The same, on the tab of what is done. */
  pickDone: string;
  pickHint: string;
  picked: string;
  pickAgain: string;
  nothingLeft: string;
  finished: string;
  finishedLine: string;
  empty: string;
  noneDone: string;
  offMap: string;
  loading: string;
  failed: string;
  find: string;
  nothingFound(query: string): string;
  /** Adding one of your own. */
  add: string;
  /** The button that starts it: told apart from the plus in the header, which asks for no place. */
  dropPin: string;
  addHint: string;
  addName: string;
  addDrop: string;
  /** The honest line; empty where it has nothing to be honest about. */
  honest: string;
  /** Under the title: how much of the world's water that is. */
  share(percent: string): string;
  whole: string;
}

const count = (times: number) => (times === 2 ? 'twice' : `${times} times`);

export function chartWords(collection: Collection): ChartWords {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'water-map');
  const chosen = pickWords(collection);
  const own = { home, noun, nouns, done, Done, todo, Todo: capital(todo), pick: chosen.full, pickDone: chosen.again };
  if (home) {
    return {
      ...own,
      shortlist: 'The shortlist',
      rest: 'Every other water',
      noShortlist: 'Nothing shortlisted. Give a water a buoy and it floats up here, ahead of the rest of the world.',
      dive: 'Hold the ring to dive in',
      diveHint: 'Fills it in on the chart',
      diving: 'Going under…',
      diveShort: 'Keep hold until you are under',
      been: (date) => (date ? `Swum ${date}` : 'Swum, some time or other'),
      times: (times) => (times === 2 ? 'two dips' : `${times} dips`),
      again: 'Swam it again?',
      pickHint: 'Surface in a different water',
      picked: 'You surface in',
      pickAgain: 'Pick another',
      nothingLeft: 'Nowhere left to come up. You have swum the lot.',
      finished: 'Every water swum.',
      finishedLine: 'Nothing left to do but dry off.',
      empty: 'A dry world. Add a water with the plus at the top, or drop a pin on the chart.',
      noneDone: 'Not so much as a toe in yet.',
      offMap: 'Not on the chart: it was never given a place.',
      loading: 'Sounding the waters',
      failed: 'The chart would not unroll',
      find: 'Find a water',
      nothingFound: (query) => `No water called “${query}” on this chart. You could add it.`,
      add: 'Add a water of your own',
      dropPin: 'Drop a pin on the map for a water of your own',
      addHint: 'A tarn, a lido, a river pool: slide the chart until the ring is over it.',
      addName: 'What is it called?',
      addDrop: 'Drop it here',
      honest: 'A water being on this chart is not advice that it is safe, or allowed, to swim there. Check locally.',
      share: (percent) => `${percent} of the world’s water`,
      whole: 'Show the whole world',
    };
  }
  return {
    ...own,
    shortlist: 'The shortlist',
    rest: 'Everything else',
    noShortlist: `Nothing shortlisted. Give ${oneOf(noun)} a buoy and it floats up here, ahead of the rest.`,
    dive: 'Hold the ring',
    diveHint: `Marks it ${done}`,
    diving: 'Going under…',
    diveShort: 'Keep hold until it is under',
    been: (date) => (date ? `${Done} ${date}` : `${Done}, some time or other`),
    times: (times) => count(times),
    again: 'Again since?',
    pickHint: `Surface at a different ${noun}`,
    picked: 'You surface at',
    pickAgain: 'Pick another',
    nothingLeft: 'Nowhere left to come up. That is the lot.',
    finished: `Every ${noun} ${done}.`,
    finishedLine: 'Nothing left to do but dry off.',
    empty: 'A dry chart. Add something with the plus at the top, or drop a pin on it.',
    noneDone: `Nothing ${done} yet. All still dry.`,
    offMap: 'Not on the chart: it was never given a place.',
    loading: 'Unrolling the chart',
    failed: 'The chart would not unroll',
    find: `Find ${oneOf(noun)}`,
    nothingFound: (query) => `Nothing called “${query}” on this chart.`,
    add: `Add ${oneOf(noun)} of your own`,
    dropPin: `Drop a pin on the map for ${oneOf(noun)} of your own`,
    addHint: 'Slide the chart until the ring is over the place.',
    addName: 'What is it called?',
    addDrop: 'Drop it here',
    honest: '',
    share: () => '',
    whole: 'Show the whole world',
  };
}

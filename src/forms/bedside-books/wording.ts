import type { Collection, ItemView } from '@/core';

import { wordsFor } from '../words';

/** What the room says: a reader's words for a list of books, the list's own for anything else. */
export interface BedWords {
  home: boolean;
  noun: string;
  nouns: string;
  /** On the tag at the end of the lamp's cord, a line at a time. */
  dip: [string, string];
  dipLabel: string;
  dipAgain: [string, string];
  dipAgainLabel: string;
  /** Pencilled on the wall by the top of the pile. */
  hint: [string, string];
  /** Buttons on the paper band. */
  finish: string;
  next: string;
  isNext: string;
  card: string;
  undo: string;
  /** Under one that the dark chose. */
  takeIt: string;
  dipOnceMore: string;
  together: string;
  /** Beside the cover on the ledge. */
  upNext: string;
  then: string;
  bare: { title: string; text: string; button: string };
  clear: { title: string; text: string };
  noneYet: { title: string; text: string };
  /** On the table's plate. */
  left(count: number): string;
  best(item: ItemView): string;
  finished(date: string): string;
  times(count: number): string;
  undated: string;
}

const TIMES = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times', 'nine times', 'ten times'];
const times = (count: number) => TIMES[count] ?? `${count} times`;

export function bedWords(collection: Collection): BedWords {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'bedside-books');
  const best = (item: ItemView) => `best so far: ${item.title}, ${item.score?.toFixed(1)}`;
  const common = { home, noun, nouns, best, left: (count: number) => (count > 0 ? `${count} ${todo}` : 'Vacant'), times: (count: number) => `${done} ${times(count)}` };
  if (home) {
    return {
      ...common,
      dip: ['Lights out,', 'lucky dip'],
      dipLabel: 'Lights out, lucky dip: pick one from the pile',
      dipAgain: ['One to', 'read again?'],
      dipAgainLabel: 'Lights out: pick one to read again',
      hint: ['finished it?', 'slide it off the pile'],
      finish: collection.sharedWith ? 'We finished it' : 'Finished it',
      next: 'Read it next',
      isNext: 'Top of the pile',
      card: 'Its card',
      undo: 'Back on the pile',
      takeIt: 'Read this one next',
      dipOnceMore: 'Dip again',
      together: 'Decide it together',
      upNext: 'Next up',
      then: 'and after that',
      bare: { title: 'Nothing by the bed', text: 'Every pile starts with one.', button: 'Write one down' },
      clear: { title: 'You’ve read the lot', text: 'The mug has the table to itself.' },
      noneYet: { title: 'Room for the first', text: 'Finish one and it goes up here.' },
      finished: (date) => (date ? `finished ${date}` : 'finished, some time ago'),
      undated: 'Some time ago',
    };
  }
  return {
    ...common,
    dip: ['Lights out,', 'lucky dip'],
    dipLabel: 'Lights out, lucky dip: pick one from the pile',
    dipAgain: ['One to do', 'over again?'],
    dipAgainLabel: `Lights out: pick one already ${done}`,
    hint: [`${done} one?`, 'slide it off the pile'],
    finish: Done,
    next: 'Make it next',
    isNext: 'Top of the pile',
    card: 'Its card',
    undo: 'Back on the pile',
    takeIt: 'Do this one next',
    dipOnceMore: 'Dip again',
    together: 'Decide it together',
    upNext: 'Next up',
    then: 'and after that',
    bare: { title: 'Nothing here yet', text: 'Every pile starts with one.', button: 'Write one down' },
    clear: { title: 'That’s the lot', text: 'The mug has the table to itself.' },
    noneYet: { title: 'Room for the first', text: `The first one ${done} goes up here.` },
    finished: (date) => (date ? `${done} ${date}` : `${done} some time ago`),
    undated: 'Some time ago',
  };
}

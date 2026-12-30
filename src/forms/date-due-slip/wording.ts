import { createContext } from 'react';

import type { Collection } from '@/core';

import { wordsFor } from '../words';

/** What is printed, stamped and said: a lending library's for books, plain for anything else. */
export interface SlipWords {
  home: boolean;
  /** The sentence at the head of the slip. */
  preamble: string;
  /** Column heads. */
  titles: string;
  dates: string;
  /** Typed beside the list's name. */
  counts(done: number, todo: number): string;
  noneYet: string;
  /** On the red stamp, and how the row it is on is read out. */
  next: string;
  waiting: string;
  /** Stamped where there is no date. Nine letters at most. */
  undated: string;
  /** Struck across the foot at the end. */
  finished: string;
  shelf: string;
  returns: string;
  noReturns: string;
  /** What the pocket says, line by line. */
  empty: [string, string];
  looking: [string, string];
  suggests: [string, string];
  again: [string, string];
  how: [string, string];
  left: [string, string];
  ask: [string, string];
  choose: string;
  accept: string;
  /** Before a day: "back by 3 Jan". */
  by: string;
  today: string;
  unread: string;
}

export function slipWords(collection: Collection): SlipWords {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'date-due-slip');
  const unread = todo === 'to read' ? 'Unread' : todo.charAt(0).toUpperCase() + todo.slice(1);
  if (home) {
    return {
      home,
      preamble: `This reader finished each ${noun} on the date last stamped below.`,
      titles: 'Title & author',
      dates: 'Returned',
      counts: (got, left) => (got + left === 0 ? 'nothing out' : `${got} returned, ${left} reserved`),
      noneYet: `No ${nouns} on this slip yet.\nThe first one goes here.`,
      next: 'ON LOAN',
      waiting: 'reserved',
      undated: 'RETURNED',
      finished: 'ALL RETURNED',
      shelf: 'From the shelves',
      returns: 'Lately returned',
      noReturns: 'Cards come back here once a book is stamped.',
      empty: ['An empty pocket', 'Write the first title on the back.'],
      looking: ['One moment', 'The librarian is looking.'],
      suggests: ['The librarian suggests', 'Take this one out next?'],
      again: ['From the returns', 'One to take out again?'],
      how: ['To stamp a book', 'Press and hold, or drag it to a row.'],
      left: ['Nothing on reserve', 'Have an old favourite pulled.'],
      ask: ['Can’t choose?', 'Have the librarian pull a card.'],
      choose: 'Librarian’s choice',
      accept: 'Borrow it',
      by: 'back by',
      today: 'back today',
      unread,
    };
  }
  const short = done.toUpperCase();
  return {
    home,
    preamble: `Each ${noun} is stamped here with the day it was ${done}.`,
    titles: noun.charAt(0).toUpperCase() + noun.slice(1),
    dates: Done.length <= 10 ? Done : 'Done',
    counts: (got, left) => (got + left === 0 ? 'nothing yet' : `${got} ${done}, ${left} to go`),
    noneYet: `No ${nouns} on this slip yet.\nThe first one goes here.`,
    next: 'NEXT UP',
    waiting: todo,
    undated: short.length <= 9 ? short : 'DONE',
    finished: 'EVERY ONE',
    shelf: noun.charAt(0).toUpperCase() + noun.slice(1),
    returns: `Last ${done}`,
    noReturns: 'Cards come here once they are stamped.',
    empty: ['An empty pocket', `Write the first ${noun} on the back.`],
    looking: ['One moment', 'Going through the cards.'],
    suggests: ['This one came up', 'Make it the next one?'],
    again: [`Already ${done}`, 'Once more?'],
    how: ['To stamp one', 'Press and hold, or drag it to a row.'],
    left: ['Nothing left to do', 'Have an old favourite pulled.'],
    ask: ['Can’t choose?', 'Have a card pulled for you.'],
    choose: 'Pull a card',
    accept: 'Do it next',
    by: 'by',
    today: 'today',
    unread,
  };
}

export const SlipWordsContext = createContext<SlipWords>(null as never);

import { createContext } from 'react';

import type { Collection, Wording } from '@/core';

import { wordsFor } from '../words';

/** What the bar says: the list's own words, and the pub's only for a list of pubs. */
export interface BarWords extends Wording {
  nouns: string;
  /** Before the name of the one at the front of the queue. */
  nextUp: string;
  /** Pencilled in red on its mat. */
  nextNote: string;
  /** The button that flips it. */
  went: string;
  /** On the towel once every mat is flipped. */
  finished: string;
  bell: string;
  chalked: string;
  isNext: string;
  makeNext: string;
  /** Over what the person means to do, and over everything else. */
  shortlist: string;
  others: string;
  /** On a bar with nothing on it: none flipped yet, or every one. */
  noneDone: [string, string];
  toTodo: string;
  toDone: string;
  notNow: string;
  /** "Been 3 May 2026 · back again?" */
  again(date: string): string;
}

export function barWords(collection: Collection): BarWords {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'beer-mats');
  const own = { ...collection.wording, noun, nouns, done, todo };
  if (home) {
    return {
      ...own,
      nextUp: 'Next round',
      nextNote: 'next round',
      went: collection.sharedWith ? 'We went' : 'I went',
      finished: 'Last orders!',
      bell: 'Whose round?',
      chalked: 'been to one? hold its mat to flip it',
      isNext: 'It is the next round',
      makeNext: 'Make it the next round',
      shortlist: 'the shortlist',
      others: 'everywhere else',
      noneDone: ['no mats flipped yet', `hold one once you have been`],
      toTodo: 'See where to go',
      toDone: 'See every mat',
      notNow: 'not tonight',
      again: (date) => (date ? `Been ${date} · back again?` : 'Been before · back again?'),
    };
  }
  return {
    ...own,
    nextUp: 'Next up',
    nextNote: 'next up',
    went: Done,
    finished: 'That is the lot!',
    bell: 'Which one?',
    chalked: `${done} one? hold its mat to flip it`,
    isNext: 'It is next already',
    makeNext: 'Make it the next one',
    shortlist: 'the shortlist',
    others: 'everything else',
    noneDone: [`none ${done} yet`, 'hold a mat to flip it over'],
    toTodo: `See what is ${todo}`,
    toDone: `See the ones ${done}`,
    notNow: 'not now',
    again: (date) => (date ? `${Done} ${date} · again?` : `${Done} before · again?`),
  };
}

/** What is pencilled on the mat that is next, wherever that mat is drawn. */
export const NextNote = createContext('next round');

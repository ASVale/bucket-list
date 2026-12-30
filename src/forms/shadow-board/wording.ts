import { createContext } from 'react';

import type { Collection, Stats } from '@/core';

import { oneOf, wordsFor } from '../words';

/** What is painted, stencilled and said: a workshop's for jobs, the list's own words for anything else. */
export interface BoardWords {
  home: boolean;
  noun: string;
  /** In the list's own words: "to do". */
  todo: string;
  /** Under the name on the sign: "7 back · 15 still out". */
  standing(stats: Stats): string;
  /** What is filed under no room, when others are. */
  loose: string;
  /** Beside a room's name. */
  allBack: string;
  back: string;
  /** Read out for one whose tool is up, and what hanging it does. */
  up: string;
  hangs(tool: string): string;
  next: string;
  hint: string;
  lands: string;
  landsDone: string;
  swing: string;
  swingDone: string;
  finished: string;
  last: string;
  done: string;
  open: string;
  accept: string;
  /** On the batten above everything that is not on the shortlist. */
  others: string;
  /** On the board when one of its two tabs has nothing on it. */
  noneDone: [string, string];
  /** On the button that goes to the other tab from one with nothing on it. */
  toOther: { todo: string; done: string };
}

export function boardWords(collection: Collection): BoardWords {
  const { home, noun, nouns, done, todo } = wordsFor(collection, 'shadow-board');
  if (home) {
    return {
      home,
      noun,
      todo,
      standing: ({ total, done: got, todo: left }) => {
        if (total === 0) return 'nothing on the board yet';
        if (left === 0) return 'every tool back on its hook';
        if (got === 0) return `${left} ${left === 1 ? 'tool' : 'tools'} still out`;
        return `${got} back · ${left} still out`;
      },
      loose: 'Odd jobs',
      allBack: 'all back',
      back: ' back',
      up: 'back on the board',
      hangs: (tool) => `Hangs the ${tool} up: marks the job done`,
      next: 'Do next',
      hint: 'done it? hang it on its outline',
      lands: 'It lands on your next job',
      landsDone: 'It lands on one you did',
      swing: 'Swing the lamp: pick a job for me',
      swingDone: 'Swing the lamp over the jobs you have done',
      finished: 'Every tool back on its hook',
      last: 'the last went up on',
      done: 'done',
      open: 'Open the job',
      accept: 'Do this next',
      others: 'Everything else to do',
      noneDone: ['nothing back on its hook yet', 'hang a tool up and it is kept here'],
      toOther: { todo: 'See what is still to do', done: 'See them on the board' },
    };
  }
  return {
    home,
    noun,
    todo,
    standing: ({ total, done: got, todo: left }) => {
      if (total === 0) return 'nothing on the board yet';
      if (left === 0) return `every one ${done}`;
      if (got === 0) return `${left} ${todo}`;
      return `${got} ${done} · ${left} ${todo}`;
    },
    loose: 'The rest',
    allBack: 'all up',
    back: ' up',
    up: done,
    hangs: () => `Hangs it up: marks it ${done}`,
    next: 'Next up',
    hint: 'hang each on its outline',
    lands: `It lands on ${oneOf(noun)}`,
    landsDone: `It lands on one already ${done}`,
    swing: `Swing the lamp: pick ${oneOf(noun)} for me`,
    swingDone: `Swing the lamp over the ${nouns} already ${done}`,
    finished: `Every one ${done}`,
    last: 'the last went up on',
    done,
    open: `Open the ${noun}`,
    accept: 'Make this next',
    others: `Everything else ${todo}`,
    noneDone: [`none ${done} yet`, 'hang one up and it is kept here'],
    toOther: { todo: `See what is ${todo}`, done: `See the ones ${done}` },
  };
}

export const BoardWordsContext = createContext<BoardWords>(null as never);

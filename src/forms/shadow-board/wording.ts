import { createContext } from 'react';

import type { Collection, Stats } from '@/core';

import { pickWords, type PickWords } from '../shared/pickWords';
import { wordsFor } from '../words';

/** What is painted, stencilled and said: a workshop's for jobs, the list's own words for anything else. */
export interface BoardWords {
  home: boolean;
  /** The list's name, which says what sort of tool a job takes when the job does not. */
  list: string;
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
  /** On the front of the box, which works the lamp. */
  pick: PickWords;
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
  const { home, noun, done, todo } = wordsFor(collection, 'shadow-board');
  if (home) {
    return {
      home,
      list: collection.title,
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
      pick: pickWords(collection),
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
    list: collection.title,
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
    pick: pickWords(collection),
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

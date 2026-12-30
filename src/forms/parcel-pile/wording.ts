import type { Collection } from '@/core';

import { wordsFor } from '../words';

/**
 * What the cupboard says: the list's own words, and the talk of presents only on
 * a list of them. A pile is a person there, and just a pile anywhere else.
 */
export interface PileWords {
  home: boolean;
  noun: string;
  nouns: string;
  todo: string;
  done: string;
  /** Written on a pile whose things belong to nobody in particular. */
  nobody: string;
  everyone: string;
  /** The button that wraps it, and the one that undoes that. */
  wrap: string;
  unwrap: string;
  /** Printed small, before the name: "FOR". */
  before: string;
  /** Said of the one at the top of the queue. */
  first: string;
  makeFirst: string;
  isFirst: string;
  stuck(name: string | null): string;
  stuckSmall: string;
  /** Read out for the same control. */
  pick(name: string | null): string;
  /** A name after "for": "For Mum". */
  forWhom(name: string): string;
  left(count: number): string;
  wrapped(count: number): string;
  nothingLeft(name: string | null): [string, string];
  nothingYet(name: string | null): [string, string];
  empty: [string, string, string];
  restHead: [string, string];
  addToPile: string;
  hint: string;
  /** What every parcel says while somebody is looking over your shoulder. */
  decoys: readonly string[];
  hide: string;
  show: string;
  hidden: string;
  /** Why nothing can be opened or wrapped just now. */
  notNow: [string, string];
}

export function pileWords(collection: Collection): PileWords {
  const { home, noun, nouns, done, Done, todo } = wordsFor(collection, 'parcel-pile');
  const same = {
    home, noun, nouns, todo, done,
    everyone: home ? 'Everyone' : 'All of it',
    left: (count: number) => `${count} ${todo}`,
    makeFirst: 'Put it first',
    addToPile: 'Put it on the pile',
    restHead: ['Still flat-packed', `the ${nouns} you have not put on the pile`] as [string, string],
    hide: 'Somebody is coming: disguise the parcels',
    show: 'Coast is clear: show the parcels',
    hidden: 'disguised',
    notNow: ['Not while they’re looking', 'press the eye when the coast is clear'] as [string, string],
  };
  if (home) {
    return {
      ...same,
      nobody: 'Somebody',
      wrap: 'Wrap it up',
      unwrap: 'Unwrap it',
      before: 'FOR',
      first: 'this one first',
      isFirst: 'First on the list',
      stuck: (name) => (name ? `I’m stuck. One for ${name}?` : 'I’m stuck. Any ideas?'),
      stuckSmall: 'the parcels get a shake, and one rattles',
      pick: (name) => (name ? `Pick one for ${name}` : 'Pick one for me'),
      forWhom: (name) => `For ${name}`,
      wrapped: (count) => (count ? `${count} wrapped` : 'nothing wrapped yet'),
      nothingLeft: (name) =>
        name ? [`${name} is sorted.`, 'Every last one wrapped. Look at you.'] : ['All wrapped.', 'Put the scissors away. If you can find them.'],
      nothingYet: (name) => [name ? `Nothing wrapped for ${name}.` : 'Nothing wrapped yet.', 'There is still time. There is always still time, until there isn’t.'],
      empty: ['A very tidy cupboard.', 'Somebody will mention something they would like, in passing, in July. Write it down here.', 'Write one down'],
      hint: 'found it? pull the paper across to wrap it',
      decoys: ['socks', 'definitely socks', 'more socks', 'boring socks', 'just socks', 'socks (grey)'],
    };
  }
  return {
    ...same,
    nobody: 'The rest',
    wrap: Done,
    unwrap: `Not ${done} after all`,
    before: 'IN',
    first: 'this one first',
    isFirst: 'First on the list',
    stuck: (name) => (name ? `Which one from ${name}?` : 'Which one next?'),
    stuckSmall: 'the parcels get a shake, and one rattles',
    pick: (name) => (name ? `Pick one from ${name}` : 'Pick one for me'),
    forWhom: (name) => name,
    wrapped: (count) => (count ? `${count} ${done}` : `none ${done} yet`),
    nothingLeft: (name) => [name ? `${name}: all ${done}.` : `All ${done}.`, 'Put the string away. If you can find it.'],
    nothingYet: (name) => [name ? `None ${done} in ${name}.` : `Nothing ${done} yet.`, 'They will turn up here, tied with a bow.'],
    empty: ['A very tidy cupboard.', `Room for as many ${nouns} as you like.`, 'Write one down'],
    hint: `${done} one? pull the paper across`,
    decoys: ['string', 'just string', 'more string', 'string (short bits)', 'odd bits of string'],
  };
}


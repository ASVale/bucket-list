import type { Collection } from '@/core';

import { pickWords, type PickWords } from '../shared/pickWords';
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
  /** On the tag that chooses for you. */
  pick: PickWords;
  /** Under that: whose pile it takes one from. */
  from(name: string | null): string;
  /** A name after "for": "For Mum". */
  forWhom(name: string): string;
  left(count: number): string;
  wrapped(count: number): string;
  nothingLeft(name: string | null): [string, string];
  nothingYet(name: string | null): [string, string];
  empty: [string, string, string];
  restHead: [string, string];
  addToPile: string;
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
    pick: pickWords(collection),
    from: (name: string | null) => (name ? `from ${name}’s pile` : ''),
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
      forWhom: (name) => `For ${name}`,
      wrapped: (count) => (count ? `${count} wrapped` : 'nothing wrapped yet'),
      nothingLeft: (name) =>
        name ? [`${name} is sorted.`, 'Every last one wrapped. Look at you.'] : ['All wrapped.', 'Put the scissors away. If you can find them.'],
      nothingYet: (name) => [name ? `Nothing wrapped for ${name}.` : 'Nothing wrapped yet.', 'There is still time. There is always still time, until there isn’t.'],
      empty: ['A very tidy cupboard.', 'Somebody will mention something they would like, in passing, in July. Write it down here.', 'Write one down'],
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
    from: (name) => (name ? `from ${name}` : ''),
    forWhom: (name) => name,
    wrapped: (count) => (count ? `${count} ${done}` : `none ${done} yet`),
    nothingLeft: (name) => [name ? `${name}: all ${done}.` : `All ${done}.`, 'Put the string away. If you can find it.'],
    nothingYet: (name) => [name ? `None ${done} in ${name}.` : `Nothing ${done} yet.`, 'They will turn up here, tied with a bow.'],
    empty: ['A very tidy cupboard.', `Room for as many ${nouns} as you like.`, 'Write one down'],
    decoys: ['string', 'just string', 'more string', 'string (short bits)', 'odd bits of string'],
  };
}


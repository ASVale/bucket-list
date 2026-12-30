import type { Collection } from '@/core';

import { atHome, oneOf, wordsFor } from '../words';

const list = (title: string, noun: string, done = 'done', todo = 'to do') =>
  ({ title, wording: { done, todo, noun } }) as Collection;

describe('atHome', () => {
  test('goes by what the list holds, one or several', () => {
    expect(atHome(list('Saturday', 'pub'), 'beer-mats')).toBe(true);
    expect(atHome(list('Pub quiz books', 'book'), 'beer-mats')).toBe(false);
    expect(atHome(list('Around the world', 'country'), 'departure-board')).toBe(true);
  });

  test('asks the name when the noun says nothing', () => {
    expect(atHome(list('Cities to see', 'place'), 'departure-board')).toBe(true);
    expect(atHome(list('Cities to see', 'place'), 'water-vials')).toBe(false);
    expect(atHome(list('Weekly shop', 'item'), 'fridge-pad')).toBe(true);
  });
});

test('wordsFor gives the list’s own words', () => {
  expect(wordsFor(list('Reading', 'book', 'read', 'to read'), 'chalkboard-menu')).toEqual({
    home: false, noun: 'book', nouns: 'books', done: 'read', Done: 'Read', todo: 'to read',
  });
  expect(wordsFor(list('Bits', ' '), 'beer-mats').noun).toBe('thing');
});

test('oneOf', () => {
  expect([oneOf('pub'), oneOf('album')]).toEqual(['a pub', 'an album']);
});

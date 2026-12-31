import type { ItemView } from '@/core';

import { inHeldOrder, worthALook } from '../order';

const thing = (id: string, status: 'todo' | 'done' = 'todo') => ({ id, title: id, status }) as ItemView;
const ids = (items: readonly ItemView[]) => items.map((item) => item.id);

test('what is to do keeps its order, with anything new on top', () => {
  expect(ids(inHeldOrder([thing('a'), thing('b'), thing('new')], ['b', 'a'], []))).toEqual(['new', 'b', 'a']);
});

test('a thing ticked just now stays where it was, and one ticked before does not', () => {
  const items = [thing('a'), thing('b', 'done'), thing('c', 'done')];
  expect(ids(inHeldOrder(items, ['a', 'b', 'c'], ['b']))).toEqual(['a', 'b']);
});

test('what has gone from the list goes from sight, held or not', () => {
  expect(ids(inHeldOrder([thing('a')], ['a', 'gone'], ['gone']))).toEqual(['a']);
});

test('the last said is looked for on the thing ticked last, then where most is said', () => {
  expect(worthALook({ a: 1, b: 5, c: 0, d: 2, e: 3, f: 4 }, 'a')).toEqual(['a', 'b', 'f', 'e']);
  expect(worthALook({ a: 1, c: 0 }, 'c')).toEqual(['a']);
  expect(worthALook({}, undefined)).toEqual([]);
});

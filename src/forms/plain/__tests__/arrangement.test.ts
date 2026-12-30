import { act, renderHook } from '@testing-library/react-native';

import type { ItemView } from '@/core';

import { useArrangement } from '../useArrangement';
import { shortlistHeadings } from '../wording';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const items: ItemView[] = [
  { id: 'fr', title: 'France', status: 'todo', rank: 1, shortlisted: true, group: 'Europe' },
  { id: 'jp', title: 'Japan', status: 'todo', rank: 2, shortlisted: true, group: 'Asia' },
  { id: 'al', title: 'Albania', status: 'todo', rank: 3, group: 'Europe' },
  { id: 'bt', title: 'Bhutan', status: 'todo', rank: 4, group: 'Asia' },
  { id: 'es', title: 'Spain', status: 'done', group: 'Europe' },
];
const ids = (list: ItemView[]) => list.map(({ id }) => id);

it('keeps the shortlist of a set apart, and searches and filters both', async () => {
  const { result } = await renderHook(() => useArrangement(items, false, true));
  expect([ids(result.current.main), ids(result.current.rest), ids(result.current.done)]).toEqual([['fr', 'jp'], ['al', 'bt'], ['es']]);
  await act(async () => result.current.change({ group: 'Asia' }));
  expect([ids(result.current.main), ids(result.current.rest)]).toEqual([['jp'], ['bt']]);
  await act(async () => result.current.change({ group: undefined, query: 'alb' }));
  expect([ids(result.current.main), ids(result.current.rest)]).toEqual([[], ['al']]);
  await act(async () => result.current.uncover('bt'));
  expect(ids(result.current.rest)).toEqual(['al', 'bt']);
  await act(async () => result.current.change({ sort: 'az' }));
  expect([ids(result.current.main), result.current.rest]).toEqual([['al', 'bt', 'fr', 'jp', 'es'], []]);
});

it('is one list on any other kind', async () => {
  const { result } = await renderHook(() => useArrangement(items));
  expect([ids(result.current.main), result.current.rest]).toEqual([['fr', 'jp', 'al', 'bt'], []]);
});

it('heads the two parts in the list’s own words', () => {
  expect(shortlistHeadings({ wording: { done: 'visited', todo: 'to visit', noun: 'country' }, sharedWith: 'Rachel' })).toEqual({
    chosen: 'Our shortlist', rest: 'Everything else still to visit',
  });
  expect(shortlistHeadings({ wording: { done: 'got', todo: 'need', noun: 'ground' } })).toEqual({
    chosen: 'My shortlist', rest: 'Everything else still to do',
  });
});

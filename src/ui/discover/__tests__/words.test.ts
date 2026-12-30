import type { CommunityListSummary } from '@/services/backend/types';

import { countLine, fieldProblem, freshFirst, inRows, mixed, topicsFor } from '../words';

const list = (id: string, topic: string, savedByYou = false) =>
  ({ id, interests: [topic], savedByYou }) as unknown as CommunityListSummary;
const ids = (lists: readonly CommunityListSummary[]) => lists.map(({ id }) => id);

test('counts in the list’s own word', () => {
  const wording = { noun: 'film', done: 'watched', todo: 'to watch' };
  expect(countLine(1, wording)).toBe('1 film');
  expect(countLine(30, wording)).toBe('30 films');
});

test('a mixed shelf takes one list from each topic before a second from any', () => {
  const lists = [list('f1', 'films'), list('f2', 'films'), list('b1', 'books'), list('f3', 'films')];
  expect(ids(mixed(lists, 3))).toEqual(['f1', 'b1', 'f2']);
  expect(ids(mixed(lists, 10))).toEqual(['f1', 'b1', 'f2', 'f3']);
  expect(mixed([], 4)).toEqual([]);
});

test('lists already taken go to the back, otherwise in the same order', () => {
  expect(ids(freshFirst([list('a', 'x', true), list('b', 'x'), list('c', 'x')]))).toEqual(['b', 'c', 'a']);
});

test('rows are filled in order', () => {
  expect(inRows([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
});

test('your topics come first and none is lost', () => {
  const topics = topicsFor(['books']);
  expect(topics[0]!.id).toBe('books');
  expect(new Set(topics.map(({ id }) => id)).size).toBe(topicsFor([]).length);
});

test('a problem names the field and the limit', () => {
  expect(fieldProblem('The name', 'too-long', 60)).toBe('The name is too long: 60 characters is the most.');
});

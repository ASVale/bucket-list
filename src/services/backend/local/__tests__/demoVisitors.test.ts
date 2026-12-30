import { INTERESTS } from '@/core';

import { communityIndex } from '../community';
import { demoCommentAuthor, demoCommentsOn } from '../demoComments';
import { visitorsBooks } from '../demoVisitors';
import { PEOPLE } from '../people';

const books = Object.entries(visitorsBooks);

it.each(books)('keeps the visitors’ book of %s to what that list is about', (id, { about, lines }) => {
  const list = communityIndex.find((one) => one.id === id);
  expect(list?.interests).toContain(about);
  expect(INTERESTS.map((one) => one.id)).toContain(about);
  expect(lines.length).toBeGreaterThan(0);
});

it('never says the same thing under two lists', () => {
  const said = books.flatMap(([, { lines }]) => lines.map(([, , body]) => body));
  expect(new Set(said).size).toBe(said.length);
});

it('is written by the demo people, one line each to a list', () => {
  for (const [, { lines }] of books) {
    const who = lines.map(([username]) => username);
    expect(new Set(who).size).toBe(who.length);
    for (const one of who) expect(PEOPLE.map(({ username }) => username)).toContain(one);
  }
});

it('leaves the book empty for a list nobody has written about', () => {
  for (const id of ['mine-1', 'invented', 'constructor']) expect(demoCommentsOn(`community:${id}`)).toEqual([]);
  for (const { id, authorId } of demoCommentsOn('community:munros')) expect(demoCommentAuthor(id)).toBe(authorId);
});

import type { ItemView } from '@/core';
import { collection } from '@/data/sample/swims';

import { doneRows, offsetsOf, rowHeight, sectionsOf, todoRows } from '../rows';

const views = collection.items.map((item, index) => ({ ...item, status: index % 9 === 0 ? 'done' : 'todo', shortlisted: index % 40 === 1 }) as unknown as ItemView);
const todo = views.filter((item) => item.status !== 'done');
const words = { shortlist: 'The shortlist', rest: 'Every other water', noShortlist: 'Nothing shortlisted.', todo: 'to swim', honest: 'Check locally.', nothingFound: (query: string) => `No ${query}` };
const { sections, of } = sectionsOf(views, true);
const input = { shortlist: todo.filter((item) => item.shortlisted), rest: todo.filter((item) => !item.shortlisted), sections, of, columns: 1, words, keepsShortlist: true, home: true, only: null, query: '' };
const listed = (rows: ReturnType<typeof todoRows>['rows']) => rows.flatMap((row) => (row.kind === 'todo' || row.kind === 'done' ? row.items.map((item) => item.id) : []));

test('every water that is not done has a row, the shortlist first', () => {
  const { rows, shown } = todoRows(input);
  expect(listed(rows).sort()).toEqual(todo.map((item) => item.id).sort());
  expect(shown).toHaveLength(todo.length);
  expect(rows[0]).toMatchObject({ kind: 'head', title: 'The shortlist' });
  expect(listed(rows).slice(0, input.shortlist.length)).toEqual(input.shortlist.map((item) => item.id));
  expect(rows[rows.length - 1]).toMatchObject({ kind: 'note', text: 'Check locally.' });
});

test('a part of the world and a search both narrow it', () => {
  const med = todoRows({ ...input, only: 'med' });
  expect(med.shown.length).toBeGreaterThan(0);
  expect(med.shown.every((item) => of.get(item.id) === 'med')).toBe(true);
  const found = todoRows({ ...input, query: ' BAIK ' });
  expect(found.shown.map((item) => item.title)).toEqual(['Lake Baikal']);
  const none = todoRows({ ...input, query: 'zzzz' });
  expect(none.rows).toEqual([{ kind: 'note', key: 'none-found', text: 'No zzzz' }]);
});

test('side by side when the drawer is wide, and every row has a known place', () => {
  const { rows } = todoRows({ ...input, columns: 2 });
  expect(listed(rows)).toHaveLength(todo.length);
  expect(rows.every((row) => row.kind !== 'todo' || row.items.length <= 2)).toBe(true);
  const offsets = offsetsOf(rows);
  expect(offsets[0]).toBe(0);
  expect(offsets[1]).toBe(rowHeight(rows[0].kind));
  expect(new Set(rows.map((row) => row.key)).size).toBe(rows.length);
});

test('the done tab keeps the order it is given', () => {
  const done = views.filter((item) => item.status === 'done');
  const { rows, shown } = doneRows({ done, columns: 1, query: '', words });
  expect(listed(rows)).toEqual(done.map((item) => item.id));
  expect(shown).toHaveLength(done.length);
  expect(doneRows({ done, columns: 1, query: 'zzzz', words }).rows).toEqual([{ kind: 'note', key: 'none-found', text: 'No zzzz' }]);
});

test('a list of another topic is filed by its own groups, in its own order', () => {
  const films = [
    { id: 'a', title: 'A', group: 'Westerns', status: 'todo' },
    { id: 'b', title: 'B', group: 'Musicals', status: 'done' },
    { id: 'c', title: 'C', status: 'todo' },
  ] as unknown as ItemView[];
  const filed = sectionsOf(films, false);
  expect(filed.sections.map((section) => section.title)).toEqual(['Westerns', 'Musicals', 'Everything else']);
  expect(filed.sections[1]).toMatchObject({ done: 1, total: 1 });
});

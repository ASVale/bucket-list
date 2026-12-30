import type { ItemView } from '@/core';

import { editRows, finds, lossOf, sectionsOf, tagsOf, tagSpread, toggleAll, withTag } from '../edit/bulk';

const item = (id: string, more: Partial<ItemView> = {}) => ({ id, title: id, status: 'todo', ...more }) as ItemView;

const items = [
  item('Mayflower', { group: 'South', tags: ['river'] }),
  item('Flask', { group: 'North', tags: ['garden', 'river'] }),
  item('Café Pub'),
  item('Prospect', { group: 'South' }),
];

test('sections keep the order they turn up in, with the loose ones last', () => {
  expect(sectionsOf(items)).toEqual(['South', 'North']);
  expect(editRows(items).map((row) => row.key)).toEqual([
    'section:South', 'Mayflower', 'Prospect', 'section:North', 'Flask', 'section:', 'Café Pub',
  ]);
  expect(editRows([item('a')]).map((row) => row.kind)).toEqual(['item']);
});

test('finding looks at names, sections and tags, whatever the accents', () => {
  expect(finds(items, 'cafe').map(({ id }) => id)).toEqual(['Café Pub']);
  expect(finds(items, ' river north').map(({ id }) => id)).toEqual(['Flask']);
  expect(finds(items, '  ')).toHaveLength(4);
});

test('tags: most used first, on all, some or none, put on and taken off', () => {
  expect(tagsOf(items)).toEqual(['river', 'garden']);
  expect(tagSpread(items.slice(0, 2), 'river')).toBe('all');
  expect(tagSpread(items, 'river')).toBe('some');
  expect(tagSpread(items, 'x')).toBe('none');
  expect(withTag(items[1], 'river', true)).toEqual(['garden', 'river']);
  expect(withTag(items[1], 'river', false)).toEqual(['garden']);
});

test('choosing a group fills it up before it empties it', () => {
  expect([...toggleAll(new Set(['a']), ['a', 'b'])]).toEqual(['a', 'b']);
  expect([...toggleAll(new Set(['a', 'b', 'c']), ['a', 'b'])]).toEqual(['c']);
});

test('deleting says what else goes', () => {
  expect(lossOf([item('a')], 'visited')).toBe('It cannot be undone.');
  expect(lossOf([item('a', { status: 'done', doneAt: '2026-01-01', score: 8, note: 'x' })], 'visited')).toBe(
    'Its tick, date, rating and note go with it. It cannot be undone.',
  );
  expect(lossOf([item('a', { status: 'done', note: 'x' }), item('b')], 'visited')).toBe(
    '1 of them is visited, and the dates and ratings go too. One note will be lost. It cannot be undone.',
  );
});

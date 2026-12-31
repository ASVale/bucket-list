import type { Collection, Item, Tracker } from '@/core';
import { sampleCollections } from '@/data/sample';

import { marked, plain, searchLists, whyOf } from '../search';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const list = (id: string, title: string, items: (string | Item)[]) =>
  ({
    id, title, formId: 'plain', kind: 'set', wording: { done: 'done', todo: 'to do', noun: 'thing' },
    items: items.map((one) => (typeof one === 'string' ? { id: one, title: one } : one)),
  }) as unknown as Collection;
const kept = (entries: object, customItems: Item[] = []) => ({ customItems, entries }) as unknown as Tracker;

const films = list('films', 'Films', ['Amélie', 'Jaws', 'The Milk of Sorrow']);
const shopping = list('shopping', 'Shopping', ['Milk', 'Bread']);
const both = [films, shopping];
const titles = (found: ReturnType<typeof searchLists>) => found.groups.flatMap(({ hits }) => hits.map(({ item }) => item.title));
/** The first thing found, with what is said about why. */
const first = (text: string, collections = sampleCollections, trackers = {}) => {
  const { groups, words } = searchLists(text, collections, trackers);
  const [group] = groups;
  return group && { list: group.collection.id, title: group.hits[0].item.title, why: whyOf(group.hits[0], words), count: group.hits.length };
};

it('ignores accents and case', () => {
  expect(plain(' Amélie ')).toBe('amelie');
  const found = searchLists('AMELIE', both, {});
  expect(found.lists).toEqual([]);
  expect(titles(found)).toEqual(['Amélie']);
});

it('has what the name starts with first, then what the name has, then the rest', () => {
  const tagged = list('t', 'Tagged', [{ id: 'a', title: 'Porridge', tags: ['milk'] }]);
  expect(titles(searchLists('milk', [tagged, ...both], {}))).toEqual(['Milk', 'The Milk of Sorrow', 'Porridge']);
});

it('has things still to do before done ones when equal', () => {
  const films_ = { films: kept({ Amélie: { status: 'done' } }) };
  const two = list('films', 'Films', ['Amélie', 'Amélie again']);
  expect(titles(searchLists('amelie', [two], films_))).toEqual(['Amélie again', 'Amélie']);
});

it('finds lists by name, and nothing for nothing', () => {
  expect(searchLists('shop', both, {}).lists).toEqual([shopping]);
  expect(searchLists('  ', both, {})).toMatchObject({ lists: [], groups: [], things: 0 });
});

it('looks inside: words spread over a name and what else is on a thing', () => {
  expect(first('west ham')).toMatchObject({ list: 'grounds', title: 'West Ham United', why: null });
  expect(first('west ham london')).toMatchObject({ list: 'grounds', title: 'West Ham United', why: 'London Stadium' });
  expect(first('premier league')).toMatchObject({ list: 'grounds', count: 20, why: 'Premier League' });
  expect(first('italian')).toMatchObject({ why: 'Italian' });
  expect(first('date night')).toMatchObject({ why: 'date night' });
  expect(first('eliot')).toMatchObject({ list: 'books', title: 'Middlemarch', why: 'George Eliot' });
  expect(first('gruyere')).toMatchObject({ list: 'recipes', title: 'French onion soup', why: expect.stringContaining('ingredient: Gruyère') });
  expect(first('1871')).toMatchObject({ title: 'Middlemarch', why: '1871' });
});

it('finds words elsewhere than the name only from their start', () => {
  expect(searchLists('west ham', sampleCollections, {}).groups.flatMap(({ hits }) => hits.map(({ item }) => item.title))).not.toContain('West Bromwich Albion');
});

it('does not look at colours, sizes or codes', () => {
  expect(searchLists('#EF0107', sampleCollections, {}).things).toBe(0);
});

it('looks in notes, later visits and things the person added, and again once they change', () => {
  const before = { films: kept({ Jaws: { status: 'done', note: 'We watched it on the ferry home, which was a mistake.' } }) };
  expect(first('ferry', [films], before)).toMatchObject({ title: 'Jaws', why: expect.stringMatching(/^note: …/) });
  const after = { films: kept({ Jaws: { status: 'done', visits: [{ id: 'v', at: '2026-01-02T10:00:00.000Z', note: 'Again, on a barge.' }] } }, [{ id: 'own', title: 'Heat' }]) };
  expect(searchLists('ferry', [films], after).things).toBe(0);
  expect(first('barge', [films], after)).toMatchObject({ title: 'Jaws' });
  expect(first('heat', [films], after)).toMatchObject({ title: 'Heat', why: null });
});

it('marks the words, accents and all', () => {
  expect(marked('Amélie and Zoë', ['amelie', 'zo'])).toEqual([
    { text: 'Amélie', marked: true }, { text: ' and ', marked: false }, { text: 'Zo', marked: true }, { text: 'ë', marked: false },
  ]);
});

it('leaves out later-visit notes that the card does not show', () => {
  const unticked = { films: kept({ Jaws: { status: 'todo', visits: [{ id: 'v', at: '2026-01-02T10:00:00.000Z', note: 'On a barge.' }] } }) };
  expect(searchLists('barge', [films], unticked).things).toBe(0);
});

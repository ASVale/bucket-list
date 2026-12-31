import type { Collection, FormId, ItemView, Tracker } from '@/core';
import { communityLists } from '@/data/community';
import { sampleCollections } from '@/data/sample';

import { withWords } from '../Faces';
import { doFirst, dueMark, listDue, shownNow, sideNote } from '../errandPicks';
import { MOST_HITS, plain, searchLists } from '../search';
import { bucketSections, errandOrder, headingOf, inRows, moved, placeAlong } from '../sections';
import { split, tabOf } from '../sorts';
import { tilesFor } from '../tiles';

// Dates are off in the app as it ships (`flags.dueDates`): dates.test.tsx looks at that. What they did is kept working here.
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const list = (id: string, title: string, noun = 'thing', formId: FormId = 'plain', items: string[] = []) =>
  ({
    id, title, formId, kind: 'set', wording: { done: 'done', todo: 'to do', noun },
    items: items.map((name) => ({ id: name, title: name })),
  }) as unknown as Collection;
const ids = (lists: readonly { id: string }[]) => lists.map(({ id }) => id);

describe('which tab', () => {
  it('goes by `looksBack` alone: shopping, jobs and presents are errands, the rest are not', () => {
    const { lookBack, errands } = split(sampleCollections, {});
    expect(ids(errands).sort()).toEqual(['diy', 'gifts', 'shopping']);
    expect(lookBack).toHaveLength(sampleCollections.length - 3);
  });
  it('does as its owner says, whatever its name', () => {
    const films = list('films', 'Films', 'film');
    expect(tabOf(films, {})).toBe('lookBack');
    expect(tabOf(films, { films: false })).toBe('errands');
    expect(tabOf(list('diy', 'DIY', 'job'), { diy: true })).toBe('lookBack');
  });
  it('keeps the order within each', () => {
    const lists = [list('b', 'Books'), list('s', 'Shopping'), list('a', 'Albums'), list('d', 'DIY jobs')];
    const sorts = split(lists, {});
    expect([ids(sorts.lookBack), ids(sorts.errands)]).toEqual([['b', 'a'], ['s', 'd']]);
  });
});

describe('headings', () => {
  it.each([
    ['Films', 'film', 'watch'],
    ['Albums to hear', 'album', 'watch'],
    ['Shakespeare’s plays', 'play', 'watch'],
    ['Pubs', 'pub', 'food'],
    ['Whiskies to try', 'thing', 'food'],
    ['Countries', 'country', 'travel'],
    ['World Heritage Sites in Greece', 'site', 'travel'],
    ['Capitals of Europe', 'capital', 'travel'],
    ['The Munros', 'Munro', 'sport'],
    ['World Marathon Majors', 'marathon', 'sport'],
    ['The chemical elements', 'element', 'else'],
    ['Before I am forty', 'thing', 'else'],
  ])('%s (%s) is under %s', (title, noun, heading) => expect(headingOf(list('x', title, noun))).toBe(heading));

  const many = [
    list('a', 'Alphabet things'), list('w', 'Swims', 'swim'), list('f', 'Films', 'film'), list('p', 'Pubs', 'pub'),
    list('c', 'Countries', 'country'), list('b', 'Books', 'book'), list('g', 'Grounds', 'ground'), list('r', 'Recipes', 'recipe'),
  ];
  it('are always in the same order, with what has no topic last, and lists in their owner’s order', () => {
    const sections = bucketSections(many, []);
    expect(sections.map(({ title }) => title)).toEqual(['Films, telly and books', 'Food and drink', 'Travel', 'Sport and outdoors', 'Everything else']);
    expect(sections.map(({ lists }) => ids(lists))).toEqual([['f', 'b'], ['p', 'r'], ['c'], ['w', 'g'], ['a']]);
  });
  it('are left out where there would be one for nearly every list', () => {
    expect(bucketSections([many[1], many[2], many[3]], [])).toEqual([{ id: 'all', title: null, lists: [many[1], many[2], many[3]] }]);
    expect(bucketSections([many[2]], [])[0].title).toBeNull();
    // Two of a sort are worth one.
    expect(bucketSections([many[1], many[2], many[5], many[6]], []).map(({ id }) => id)).toEqual(['watch', 'sport']);
  });
  it('put pinned lists first, once only', () => {
    const sections = bucketSections(many, ['r', 'gone']);
    expect(sections[0]).toMatchObject({ id: 'pinned', title: 'Pinned' });
    expect(ids(sections[0].lists)).toEqual(['r']);
    expect(sections.flatMap(({ lists }) => ids(lists)).sort()).toEqual(ids(many).sort());
    expect(bucketSections([many[0]], ['a'])).toHaveLength(1);
    expect(bucketSections([], [])).toEqual([]);
  });
  it('never come to more than five for everything there is to add, and lose none of it', () => {
    const all = [...sampleCollections, ...(communityLists as unknown as Collection[])];
    const sections = bucketSections(all, []);
    expect(sections.length).toBeLessThanOrEqual(5);
    expect(sections.flatMap(({ lists }) => lists)).toHaveLength(all.length);
  });
});

describe('order', () => {
  const lists = ['a', 'b', 'c'].map((id) => list(id, `Jobs ${id}`, 'job'));
  it('has pinned errands first', () => expect(ids(errandOrder(lists, ['c']))).toEqual(['c', 'a', 'b']));
  it('moves one place, and stops at the ends', () => {
    expect(moved(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moved(['a', 'b', 'c'], 'a', -1)).toBeNull();
    expect(moved(['a', 'b', 'c'], 'c', 1)).toBeNull();
    expect(moved(['a'], 'z', 1)).toBeNull();
  });
  it('moves among the lists it stands with, not all of them', () => {
    expect(placeAlong('errands', lists, ['c'], 'a', -1)).toBeNull();
    expect(placeAlong('errands', lists, ['c'], 'a', 1)).toEqual(['b', 'a']);
    expect(placeAlong('errands', lists, [], 'nowhere', 1)).toBeNull();
  });
});

describe('tiles', () => {
  it.each([[353, 2], [288, 2], [520, 3], [660, 3], [900, 5]])('in %i points there are %i across, and they fill it', (width, across) => {
    const { across: got, tile, beside } = tilesFor(width, 1);
    expect(got).toBe(across);
    expect(got * tile.width + (got - 1) * 14).toBeCloseTo(width);
    expect(tile.width / tile.height).toBeCloseTo(169.5 / 128);
    expect(beside).toBe(0);
  });
  it('stand one to a row with their names beside them in very large text', () => {
    const { across, tile, beside } = tilesFor(353, 2);
    expect(across).toBe(1);
    expect(tile.width + beside).toBeCloseTo(353);
    expect(beside).toBeGreaterThan(150);
  });
  it('are cut into rows', () => expect(inRows([1, 2, 3], 2)).toEqual([[1, 2], [3]]));
});

describe('what to do next', () => {
  const item = (id: string, more: Partial<ItemView> = {}) => ({ id, title: id, status: 'todo', ...more }) as ItemView;
  const [a, b, c, d, e] = ['a', 'b', 'c', 'd', 'e'].map((id) => item(id));
  const today = '2026-12-31'; // a Thursday

  it('is what has a date, soonest first, then the list’s own order', () => {
    expect(ids(doFirst([d, b], [a, b, c, d]))).toEqual(['d', 'b', 'a', 'c']);
  });
  it('shows a few', () => expect(ids(shownNow([a, b, c, d], [], 3))).toEqual(['a', 'b', 'c']));
  it('keeps what was just ticked where it was, and brings nothing in until it has gone', () => {
    expect(ids(shownNow([a, c, d, e], [{ item: b, at: 1 }], 3))).toEqual(['a', 'b', 'c']);
    expect(ids(shownNow([c, d, e], [{ item: b, at: 1 }, { item: a, at: 0 }], 3))).toEqual(['a', 'b', 'c']);
    expect(ids(shownNow([a, c, d, e], [], 3))).toEqual(['a', 'c', 'd']);
    // The last thing on the list.
    expect(ids(shownNow([], [{ item: a, at: 0 }], 3))).toEqual(['a']);
  });
  it('shows what was just written in, wherever it comes', () => {
    expect(ids(shownNow([a, b, c, d, e], [], 3, ['e']))).toEqual(['a', 'b', 'c', 'e']);
    expect(ids(shownNow([a, b], [], 3, ['b']))).toEqual(['a', 'b']);
  });
  it.each([
    [{ dueOn: '2026-12-23', due: 'overdue' }, '8 days late', 'late'],
    [{ dueOn: '2026-12-30', due: 'overdue' }, '1 day late', 'late'],
    [{ dueOn: '2026-12-08', due: 'overdue' }, '3 weeks late', 'late'],
    [{ dueOn: '2026-12-31', due: 'today' }, 'Today', 'today'],
    [{ dueOn: '2026-12-31', dueAt: '19:30', due: 'today' }, 'Today 19:30', 'today'],
    [{ dueOn: '2026-12-31', dueAt: '09:00', due: 'overdue' }, 'Since 09:00', 'late'],
    [{ dueOn: '2027-01-01', due: 'soon' }, 'Tomorrow', 'later'],
    [{ dueOn: '2027-01-03', due: 'soon' }, 'Sun 3 Jan', 'later'],
    [{ dueOn: '2027-01-21', due: 'later' }, '21 Jan', 'later'],
    [{ dueOn: '2028-02-01', due: 'later' }, '1 Feb 2028', 'later'],
  ] as const)('marks %j', (when, text, kind) => expect(dueMark(when, today)).toEqual({ text, kind }));
  it('marks nothing that has no day', () => expect(dueMark({}, today)).toBeNull());

  it('has one mark for a whole list, and none for what can wait', () => {
    const late = item('Aftersun', { dueOn: '2026-12-28', due: 'overdue' });
    const now = item('Arrival', { dueOn: '2026-12-31', due: 'today' });
    const soon = item('Heat', { dueOn: '2027-01-02', due: 'soon' });
    expect(listDue([soon], today)).toBeNull();
    expect(listDue([late, soon], today)).toEqual({ text: '3 days late', kind: 'late', spoken: 'Aftersun, 3 days late' });
    expect(listDue([late, now, soon], today)).toMatchObject({ text: '2 due', kind: 'late' });
    expect(listDue([now, { ...now, id: 'other' }], today)).toMatchObject({ text: '2 today', kind: 'today', spoken: '2 things due, all today' });
  });
  it('says how many to get, or whom it is for', () => {
    expect(sideNote({ facts: { qty: 6 }, group: 'Dairy' }, false)).toBe('\u00d7 6');
    expect(sideNote({ facts: { qty: '2 kg' } }, false)).toBe('2 kg');
    expect(sideNote({ facts: { qty: '1' } }, false)).toBeNull();
    expect(sideNote({ group: 'Dairy' }, false)).toBeNull();
    expect(sideNote({ group: 'Mum' }, true)).toBe('Mum');
  });
});

describe('search', () => {
  const films = list('films', 'Films', 'film', 'plain', ['Amélie', 'Jaws', 'The Milk of Sorrow']);
  const shopping = list('shopping', 'Shopping', 'item', 'plain', ['Milk', 'Bread']);
  const both = [films, shopping];

  it('ignores accents and case', () => {
    expect(plain(' Amélie ')).toBe('amelie');
    const { lists, hits } = searchLists('AMELIE', both, {});
    expect(lists).toEqual([]);
    expect(hits.map((hit) => hit.item.title)).toEqual(['Amélie']);
  });
  it('looks on both tabs, and has what starts with the words first', () => {
    const { hits } = searchLists('milk', both, {});
    expect(hits.map(({ item, collection }) => [item.title, tabOf(collection, {})])).toEqual([['Milk', 'errands'], ['The Milk of Sorrow', 'lookBack']]);
  });
  it('finds lists by name, and says what is done', () => {
    expect(searchLists('shop', both, {}).lists).toEqual([shopping]);
    const tracker = { customItems: [], entries: { Jaws: { itemId: 'Jaws', status: 'done' } } } as unknown as Tracker;
    expect(searchLists('jaws', both, { films: tracker }).hits[0].done).toBe(true);
  });
  it('finds nothing for nothing, and stops at so many', () => {
    expect(searchLists('  ', both, {})).toEqual({ lists: [], hits: [], more: 0 });
    const long = list('l', 'Long', 'thing', 'plain', Array.from({ length: MOST_HITS + 5 }, (_, i) => `Thing ${i}`));
    expect(searchLists('thing', [long], {})).toMatchObject({ more: 5 });
  });
});

it('names the people a list is kept with', () => {
  expect(withWords(['Rachel'])).toBe('with Rachel');
  expect(withWords(['Rachel', 'Tom'])).toBe('with Rachel and Tom');
  expect(withWords(['Rachel', 'Tom', 'Ann'])).toBe('with Rachel and 2 others');
});

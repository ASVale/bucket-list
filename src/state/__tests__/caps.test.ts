/** What the store turns away because the shared database would, and that it says so. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { CAPS, type RecipeDetails } from '@/core';
import { bring } from '@/ui/import/bring';

import { useSaving } from '../saving';
import { getCollection, useStore } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const store = () => useStore.getState();
const over = () => useSaving.getState().over;
const plain = { kind: 'queue', formId: 'plain', ranked: false, wording: { done: 'done', todo: 'to do', noun: 'job' } } as const;
const make = (title = 'Jobs', items: string[] = ['Soup']) => store().createList({ title, ...plain, items });
const added = (id: string) => store().trackers[id].customItems;
const long: RecipeDetails = { kind: 'recipe', ingredients: [{ name: '米' }], method: Array.from({ length: 30 }, () => '味'.repeat(500)) };
const thousands = Array.from({ length: CAPS.items_on_a_list }, (_, at) => ({ item: { title: `Thing ${at}` }, done: false }));

beforeEach(async () => {
  await AsyncStorage.clear();
  await store().eraseAll();
  useSaving.setState({ over: null });
});

it('does not keep a recipe that is too long, leaves the old one, and says which', () => {
  const id = make()!;
  const [soup] = added(id);
  const short: RecipeDetails = { kind: 'recipe', ingredients: [{ name: 'onions' }], method: ['Fry.'] };
  expect(store().setRecipe(id, soup.id, short)).toBe(true);
  expect(store().setRecipe(id, soup.id, long)).toBe(false);
  expect(added(id)[0].details).toEqual(short);
  expect(over()).toEqual({ what: '“Soup”', why: 'item' });
});

it('leaves no empty list behind when what was to go on it is turned away', () => {
  const before = store().order;
  expect(bring({ list: { title: 'Suppers', ...plain }, sees: 'public' }, [{ item: { title: 'Rice', details: long }, done: false }])).toBeNull();
  expect(store().order).toEqual(before);
  expect(over()).toEqual({ what: '“Rice”', why: 'item' });
  expect(bring({ list: { title: 'Suppers', ...plain }, sees: 'public' }, [{ item: { title: 'Rice' }, done: false }])?.itemIds).toHaveLength(1);
});

it('has a most of lists, and room again when one goes', () => {
  while (store().order.length < CAPS.lists_each) expect(make()).not.toBeNull();
  const last = store().order[0];
  expect(make('One more')).toBeNull();
  expect(over()).toEqual({ what: '“One more”', why: 'lists' });
  expect(store().duplicateList(last)).toBeNull();
  store().deleteList(last);
  expect(make('One more')).not.toBeNull();
});

it('fills a list others can see up to the most, and lets one kept private be longer', () => {
  const id = make('Films', [])!;
  expect(store().addMany(id, thousands)).toHaveLength(thousands.length);
  store().setVisibility(id, 'friends');
  expect(store().addItem(id, 'One more')).toBeNull();
  expect(over()).toEqual({ what: '“One more”', why: 'items' });
  store().removeMany(id, [added(id)[0].id]);
  expect(store().addItem(id, 'In its place')).not.toBeNull();
  store().setVisibility(id, 'private');
  expect(store().addItem(id, 'One more')).not.toBeNull();
});

it('takes no more writing than a list others can see may hold', () => {
  const id = make('Notes', Array.from({ length: 200 }, (_, at) => `Thing ${at}`))!;
  store().setVisibility(id, 'group', 'g');
  const items = added(id);
  let kept = 0;
  for (const item of items) {
    store().setNote(id, item.id, '味'.repeat(2000));
    if (over()) break;
    kept++;
  }
  expect(over()).toEqual({ what: 'Your note', why: 'text' });
  expect(kept).toBe(Math.floor((CAPS.list_bytes - 2000) / 6000));
  expect(store().trackers[id].entries[items[kept].id]?.note).toBeUndefined();
  store().setNote(id, items[0].id, 'Shorter');
  expect(store().trackers[id].entries[items[0].id]?.note).toBe('Shorter');
});

it('puts no web address on a list everybody can see, which friends may have', () => {
  const id = make()!;
  const [{ id: soup }] = added(id);
  store().setVisibility(id, 'public');
  store().setItemDetails(id, soup, { subtitle: 'www.example.com' });
  expect(added(id)[0].subtitle).toBeUndefined();
  expect(over()).toEqual({ what: '“Soup”', why: 'link' });
  store().setListDetails(id, { wording: { done: 'www.a.com', todo: 'to do', noun: 'job' } });
  expect(getCollection(id)!.wording.done).toBe('done');
  store().setVisibility(id, 'friends');
  store().setItemDetails(id, soup, { subtitle: 'www.example.com' });
  expect(added(id)[0].subtitle).toBe('www.example.com');
});

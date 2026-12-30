import AsyncStorage from '@react-native-async-storage/async-storage';

import { cleanRecipe, type RecipeDetails } from '@/core';
import { sampleCollections } from '@/data/sample';

import { relaunchWith, savedNow as saved } from '../saving/testing';
import { getCollection, migrate, STORAGE_VERSION, useStore } from '../store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const shipped = sampleCollections.find(({ id }) => id === 'recipes')!;
const soup: RecipeDetails = { kind: 'recipe', serves: 2, ingredients: [{ quantity: '2', name: 'onions' }], method: ['Chop.', 'Fry.'] };
const store = () => useStore.getState();
const recipeOf = (listId: string, itemId: string) =>
  [...getCollection(listId)!.items, ...store().trackers[listId].customItems].find(({ id }) => id === itemId)?.details;
const makeList = () =>
  store().createList({ title: 'Suppers', kind: 'queue', formId: 'chalkboard-menu', ranked: false, wording: { done: 'cooked', todo: 'to try', noun: 'supper' }, items: ['Soup'] })!;

beforeEach(async () => {
  await AsyncStorage.clear();
  await store().eraseAll();
});

it('writes a recipe down, cleaned, and takes it off again', () => {
  const list = makeList();
  const [{ id }] = store().trackers[list].customItems;
  store().setRecipe(list, id, { ...soup, source: ' Nan\u202e ', sourceUrl: 'javascript:alert(1)', method: [' Chop. ', '', 'Fry.'] });
  expect(recipeOf(list, id)).toEqual({ ...soup, source: 'Nan' });
  store().setRecipe(list, id, { kind: 'recipe', ingredients: [], method: [' '] });
  expect(recipeOf(list, id)).toBeUndefined();
  store().setRecipe(list, id, soup);
  store().setRecipe(list, id, null);
  expect(recipeOf(list, id)).toBeUndefined();
});

it('leaves the items of a ready-made set alone until it is made their own', () => {
  const [{ id }] = getCollection('grounds')!.items;
  store().setRecipe('grounds', id, soup);
  expect(recipeOf('grounds', id)).toBeUndefined();
  store().makeOwn('grounds');
  store().setRecipe('grounds', id, soup);
  expect(recipeOf('grounds', id)).toEqual(soup);
});

it('keeps an example’s recipe through ticking, relaunching and "Make it my own"', async () => {
  store().setRecipe('recipes', 'shakshuka', soup);
  store().tick('recipes', 'shakshuka');
  await relaunchWith(await saved());
  expect(recipeOf('recipes', 'shakshuka')).toEqual(soup);
  expect(recipeOf('recipes', 'fish-pie')).toEqual(shipped.items.find(({ id }) => id === 'fish-pie')!.details);
});

it('carries recipes into a copy, a new list and a list from somebody else', () => {
  store().setRecipe('recipes', 'shakshuka', soup);
  const copy = store().duplicateList('recipes')!;
  expect(recipeOf(copy, 'shakshuka')).toEqual(soup);
  const made = store().createList({ ...shipped, title: 'x', items: [{ title: 'Soup', details: { ...soup, sourceUrl: 'http://example.com' } }] })!;
  expect(store().trackers[made].customItems[0].details).toEqual({ ...soup, sourceUrl: 'https://example.com' });
  const list = { ...shipped, id: 'theirs', items: [{ id: 'a', title: 'A', details: { ...soup, extra: 'x', serves: -1 } as RecipeDetails }, { id: 'b', title: 'B', details: { kind: 'film' } as never }] };
  store().addList(list);
  const { serves: _none, ...rest } = soup;
  expect(getCollection('theirs')!.items).toEqual([{ id: 'a', title: 'A', details: rest }, { id: 'b', title: 'B' }]);
});

it('drops damaged details when it loads, and nothing else', async () => {
  const list = makeList();
  const state = await saved();
  const [item] = state.trackers[list].customItems;
  state.trackers[list].customItems = [
    { ...item, details: { kind: 'recipe', ingredients: 'oops', method: ['Eat.'] } as never }, { ...item, id: 'b', details: 5 as never }, { ...item, id: 'c' },
  ];
  await relaunchWith(state);
  expect(store().trackers[list].customItems.map(({ details }) => details)).toEqual([cleanRecipe({ method: ['Eat.'] }), undefined, undefined]);
});

describe('from version 3, before there were recipes', () => {
  const old = (id: string, title: string) => ({ id, title, group: 'Mains', facts: { minutes: 30 } });
  const state = {
    trackers: {}, lists: {}, removed: [], meta: {}, order: [],
    samples: { recipes: { title: 'Kitchen', edited: [old('shakshuka', 'Shakshuka, hot')], gone: ['fish-pie'] }, films: { title: 'Films' }, gone: { edited: [old('x', 'X')] } },
  };

  it('gives a changed example the recipe it now ships with, and keeps the change', async () => {
    await relaunchWith(state, 3);
    const list = getCollection('recipes')!;
    expect(list.title).toBe('Kitchen');
    expect(list.items).toHaveLength(shipped.items.length - 1);
    expect(list.items.find(({ id }) => id === 'shakshuka')).toMatchObject({
      title: 'Shakshuka, hot', details: shipped.items.find(({ id }) => id === 'shakshuka')!.details,
    });
    expect(list.items.every(({ details }) => details)).toBe(true);
    expect(getCollection('films')!.title).toBe('Films');
  });

  it('does it once: a recipe taken off later stays off', async () => {
    await relaunchWith(state, 3);
    store().setRecipe('recipes', 'shakshuka', null);
    const now = await saved();
    await relaunchWith(now);
    expect(recipeOf('recipes', 'shakshuka')).toBeUndefined();
    expect(migrate(now, STORAGE_VERSION)).toBe(now);
  });

  it('copes with nonsense', () => {
    expect(migrate({ samples: { recipes: { edited: [null, 4, { id: 'shakshuka' }] }, films: 3 } }, 3).samples?.recipes.edited).toHaveLength(3);
    expect(migrate({ samples: 'x' }, 3)).toEqual({ samples: 'x' });
    expect(migrate(null, 3)).toEqual({});
  });

  it('also does it from version 2', () => {
    expect(migrate(state, 2).samples!.recipes.edited![0].details).toBeDefined();
  });
});

it('adds shopping with how much of each', () => {
  const ids = store().addShopping('shopping', [{ title: 'Harissa', quantity: '1 tbsp' }, { title: ' ' }, { title: 'Mint' }]);
  expect(ids).toHaveLength(2);
  const { customItems, queue } = store().trackers.shopping;
  expect(customItems).toEqual([{ id: ids[0], title: 'Harissa', facts: { qty: '1 tbsp' } }, { id: ids[1], title: 'Mint' }]);
  expect(queue.slice(-2)).toEqual(ids);
  expect(store().addShopping('nowhere', [{ title: 'Mint' }])).toEqual([]);
});

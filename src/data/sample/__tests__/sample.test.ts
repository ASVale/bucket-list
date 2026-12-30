import { cleanRecipe, isHeading } from '@/core/recipes';
import { createTracker } from '@/core/tracker';
import type { Item } from '@/core/types';

import { sampleCollections, sampleSeeds } from '..';
import { laterVisits } from '../visits';

const HEX = /^#[0-9A-F]{6}$/i;

const text = (max = Infinity) => (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value.length <= max;
const num = (value: unknown) => typeof value === 'number' && Number.isFinite(value);
const hex = (value: unknown) => typeof value === 'string' && HEX.test(value);
const oneOf = (...options: string[]) => (value: unknown) => options.includes(value as string);

const optional = (rule: (value: unknown) => boolean) => (value: unknown) =>
  value === undefined || rule(value);
const year = (v: unknown) => Number.isInteger(v) && (v as number) >= 1800 && (v as number) <= 2026;
const positive = (v: unknown) => num(v) && (v as number) > 0;

const factRules: Record<string, Record<string, (value: unknown) => boolean>> = {
  films: { year: num, minutes: num },
  recipes: { minutes: num },
  countries: {
    iso2: (v) => typeof v === 'string' && /^[A-Z]{2}$/.test(v),
    board: (v) => text(12)(v) && /^[A-Z ]+$/.test(v as string),
  },
  grounds: { number: num, short: text(12), colourA: hex, colourB: hex },
  pubs: {
    colour: oneOf('#A3162A', '#0B4F3C', '#1D3A6E', '#B57A00'),
    shape: oneOf('round', 'square'),
    short: text(16),
  },
  swims: {
    kind: oneOf(
      'ocean', 'sea', 'gulf-or-bay', 'strait', 'sound-or-fjord', 'lagoon', 'reef', 'lake', 'reservoir', 'river', 'lido', 'pond',
    ),
    areaKm2: optional(positive), colour: optional(hex), tempC: optional(num), short: optional(text(11)),
  },
  books: { year, pages: positive, spine: hex, short: text(16) },
  shopping: { qty: optional(text(10)) },
  diy: { effort: oneOf('an hour', 'an afternoon', 'a weekend'), cost: optional(positive) },
  restaurants: { price: oneOf('£', '££', '£££', '££££'), colour: hex, short: text(16) },
  tv: { year, seasons: optional(positive), colour: hex },
  parks: { year, colour: hex, short: text(16) },
  fells: { heightM: positive, prominenceM: optional(positive), heightFrom: optional(text(20)) },
  gifts: { occasion: oneOf('birthday', 'Christmas', 'just because'), price: positive, colour: hex },
};

const counts: Record<string, [items: number, done: number]> = {
  films: [30, 12],
  recipes: [20, 7],
  countries: [195, 34],
  grounds: [92, 41],
  pubs: [40, 12],
  // 521 from the world's map, and 10 small ones.
  swims: [531, 14],
  books: [31, 11],
  shopping: [36, 9],
  diy: [22, 7],
  restaurants: [24, 8],
  tv: [26, 10],
  parks: [15, 6],
  fells: [214, 12],
  gifts: [18, 5],
};

const find = (id: string) => sampleCollections.find((c) => c.id === id)!;
const groupCounts = (items: Item[]) =>
  items.reduce<Record<string, number>>((all, item) => {
    all[item.group!] = (all[item.group!] ?? 0) + 1;
    return all;
  }, {});

it('exports the collections in order, each with a seed', () => {
  const ids = [
    'films', 'recipes', 'countries', 'grounds', 'pubs', 'swims',
    'books', 'shopping', 'diy', 'restaurants', 'tv', 'parks', 'fells', 'gifts',
  ];
  expect(sampleCollections.map((c) => c.id)).toEqual(ids);
  expect(Object.keys(sampleSeeds)).toEqual(ids);
});

describe.each(sampleCollections.map((c) => [c.id, c] as const))('%s', (id, collection) => {
  const seed = sampleSeeds[id];
  const ids = collection.items.map((item) => item.id);
  const done = (seed.done ?? []).map((entry) => entry.itemId);

  it('has the expected counts', () => {
    expect([ids.length, done.length]).toEqual(counts[id]);
  });

  it('has unique kebab-case ids', () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((i) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(i))).toEqual([]);
  });

  it('has a consistent seed', () => {
    const queueFirst = seed.queueFirst ?? [];
    expect([...done, ...queueFirst].filter((i) => !ids.includes(i))).toEqual([]);
    expect(new Set(done).size).toBe(done.length);
    expect(queueFirst.filter((i) => done.includes(i))).toEqual([]);
    for (const entry of seed.done ?? []) {
      expect(Date.parse(entry.doneAt)).toBeGreaterThanOrEqual(Date.parse('2024-01-01T00:00:00Z'));
      expect(Date.parse(entry.doneAt)).toBeLessThan(Date.parse('2026-12-29T00:00:00Z'));
      expect((entry.note ?? '').length).toBeLessThan(80);
    }
  });

  it('has every required fact', () => {
    const bad = collection.items.flatMap((item) =>
      Object.entries(factRules[id])
        .filter(([key, ok]) => !ok(item.facts?.[key]))
        .map(([key]) => `${item.id}.${key}`),
    );
    expect(bad).toEqual([]);
  });

  it('builds a tracker that accounts for every item', () => {
    const tracker = createTracker(collection, seed);
    const ticked = Object.values(tracker.entries).filter((e) => e.status === 'done').length;
    expect(tracker.queue.length + ticked).toBe(collection.items.length);
  });
});

it('has a few things gone back to, each after the time before', () => {
  const again = sampleCollections.flatMap(({ id, items }) => items.flatMap((item) => {
    const visits = laterVisits(id, item.id);
    return visits ? [{ id: item.id, first: sampleSeeds[id].done!.find((one) => one.itemId === item.id), visits }] : [];
  }));
  expect(again.map((one) => `${one.id} ${one.visits.length + 1}`).sort()).toEqual([
    'dal-makhani 3', 'english-channel 3', 'france 3', 'fulham 2', 'italy 2', 'spirited-away 2', 'the-blackfriar 2', 'the-harp 2',
  ]);
  for (const { first, visits } of again) {
    const days = [first!.doneAt, ...visits.map(({ at }) => at)];
    expect([...days].sort()).toEqual(days);
    expect(Date.parse(days.at(-1)!)).toBeLessThan(Date.parse('2026-12-29T00:00:00Z'));
    for (const { note } of visits) expect((note ?? '').length).toBeLessThan(80);
    expect(first).toHaveProperty('visits', visits);
  }
});

it('dates four jobs from the day the sample is made', () => {
  jest.useFakeTimers({ now: new Date(2027, 2, 5, 12) });
  const dates = () => Object.values(createTracker(find('diy'), sampleSeeds.diy).entries).flatMap(({ due }) => due?.on ?? []);
  expect(dates()).toEqual(['2027-02-25', '2027-03-05', '2027-03-08', '2027-03-26']);
  jest.setSystemTime(new Date(2027, 2, 6, 12));
  expect(dates()[1]).toBe('2027-03-06');
  jest.useRealTimers();
});

it('splits recipes into courses', () => {
  expect(groupCounts(find('recipes').items)).toEqual({ Starters: 4, Mains: 11, Puddings: 5 });
});

it('has 195 unique country codes', () => {
  expect(new Set(find('countries').items.map((i) => i.facts!.iso2)).size).toBe(195);
});

it('numbers the grounds 1 to 92 across four divisions', () => {
  const { items } = find('grounds');
  expect(groupCounts(items)).toEqual({
    'Premier League': 20,
    Championship: 24,
    'League One': 24,
    'League Two': 24,
  });
  expect(items.map((i) => i.facts!.number)).toEqual(Array.from({ length: 92 }, (_, n) => n + 1));
});

it('has exactly the ten named Premier League grounds', () => {
  const premier = find('grounds').items.filter((i) => i.group === 'Premier League').map((i) => i.id);
  const got = sampleSeeds.grounds.done!.map((e) => e.itemId).filter((i) => premier.includes(i));
  expect(got.sort()).toEqual(
    [
      'arsenal', 'brentford', 'brighton', 'chelsea', 'crystal-palace',
      'fulham', 'liverpool', 'manchester-united', 'tottenham-hotspur', 'west-ham-united',
    ],
  );
});

it('has exactly the fifteen national parks, with plausible centres', () => {
  const { items } = find('parks');
  expect(groupCounts(items)).toEqual({ England: 10, Wales: 3, Scotland: 2 });
  for (const park of items) {
    expect(park.lat).toBeGreaterThan(49.9);
    expect(park.lat).toBeLessThan(60.9);
    expect(park.lng).toBeGreaterThan(-8.2);
    expect(park.lng).toBeLessThan(1.8);
  }
});

it('is part-way through the weekly shop, all got today', () => {
  expect(groupCounts(find('shopping').items)).toEqual({
    'Fruit and veg': 9,
    Bakery: 3,
    'Dairy and eggs': 6,
    'Meat and fish': 3,
    Cupboard: 9,
    Frozen: 2,
    Household: 4,
  });
  expect(sampleSeeds.shopping.done!.filter((e) => !e.doneAt.startsWith('2026-12-28'))).toEqual([]);
});

it('groups every item of the grouped everyday lists', () => {
  const grouped = ['books', 'shopping', 'diy', 'restaurants', 'tv', 'parks', 'fells', 'gifts'];
  const bad = grouped.flatMap((id) =>
    find(id).items.filter((item) => !item.group).map((item) => `${id}.${item.id}`),
  );
  expect(bad).toEqual([]);
});

describe('the example recipes', () => {
  const dishes = find('recipes').items;

  it.each(dishes.map((dish) => [dish.title, dish] as const))('%s can be cooked', (_title, dish) => {
    const recipe = dish.details!;
    // Within the limits as it is: nothing is cut when it is copied or saved.
    expect(cleanRecipe(recipe)).toEqual(recipe);
    expect(recipe.ingredients.filter((one) => !isHeading(one)).length).toBeGreaterThanOrEqual(5);
    expect(recipe.method.length).toBeGreaterThanOrEqual(4);
    expect(recipe.prepMinutes! + recipe.cookMinutes!).toBe(dish.facts!.minutes);
    expect(recipe.serves).toBeGreaterThan(0);
  });

  it('keeps meat and fish out of what is filed as veggie, and dairy, eggs and honey out of vegan', () => {
    const words = (tag: string) =>
      dishes.filter((dish) => dish.tags!.includes(tag)).flatMap((dish) => [
        ...dish.details!.ingredients.map(({ name }) => `${dish.id}: ${name}`), ...dish.details!.method.map((step) => `${dish.id}: ${step}`),
      ]);
    const meat = /\b(?:chicken|beef|lamb|pork|bacon|fish|prawns?|anchov|salmon|cod|squid|parmesan|gelatine|worcestershire)/i;
    expect([...words('veggie'), ...words('vegan')].filter((line) => meat.test(line))).toEqual([]);
    expect(words('vegan').filter((line) => /\b(?:butter|milk|cream|cheese|feta|eggs?|honey|yoghurt)\b/i.test(line))).toEqual([]);
  });

  it('is the only example list with recipes', () => {
    expect(sampleCollections.filter(({ items }) => items.some((item) => item.details)).map(({ id }) => id)).toEqual(['recipes']);
  });
});

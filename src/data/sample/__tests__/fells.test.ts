import { createTracker } from '@/core/tracker';

import { collection, seed } from '../fells';

const { items } = collection;
const ids = items.map((item) => item.id);

it('has all 214 Wainwrights, each once', () => {
  expect(items).toHaveLength(214);
  expect(new Set(ids).size).toBe(214);
});

it('has a believable height for every fell', () => {
  const bad = items.filter((item) => !(Number(item.facts?.heightM) >= 250 && Number(item.facts?.heightM) <= 1000));
  expect(bad).toEqual([]);
});

it('says which heights are not Wikidata\'s, and where each is from', () => {
  const fromMap = items.filter((item) => item.facts?.heightFrom);
  expect(fromMap.map((item) => [item.id, item.facts?.heightM, item.facts?.heightFrom])).toEqual([
    ['outerside', 568, 'Wikipedia'],
    ['eagle-crag', 521, 'OS Terrain 50'],
    ['wansfell', 483, 'OS Terrain 50'],
  ]);
  expect(items.find((item) => item.id === 'outerside')?.subtitle).toBe('568 m');
});

it('puts every fell in its book, as many as Wainwright wrote up in each', () => {
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.group ?? 'none'] = (counts[item.group ?? 'none'] ?? 0) + 1;
  expect(counts).toEqual({
    'Eastern Fells': 35,
    'Far Eastern Fells': 36,
    'Central Fells': 27,
    'Southern Fells': 30,
    'Northern Fells': 24,
    'North Western Fells': 29,
    'Western Fells': 33,
  });
});

it('puts every fell in the Lake District', () => {
  const outside = items.filter(({ lat, lng }) => !(lat! > 54.2 && lat! < 54.8 && lng! > -3.55 && lng! < -2.7));
  expect(outside).toEqual([]);
});

it('ticks and queues only fells that are on the list', () => {
  const done = seed.done!.map((entry) => entry.itemId);
  const queued = seed.queueFirst!;
  expect([done.length, queued.length]).toEqual([12, 5]);
  expect([...done, ...queued].filter((id) => !ids.includes(id))).toEqual([]);
  expect(new Set([...done, ...queued]).size).toBe(17);
  const tracker = createTracker(collection, seed);
  expect(tracker.queue.slice(0, 5)).toEqual(queued);
  expect(tracker.queue).toHaveLength(214 - 12);
});

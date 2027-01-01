import type { Arrival } from '@/core/import';
import { pending } from '@/core/rewards';
import { connectRewards, refreshRewards, useRewardsStore } from '@/state/rewards';
import { useStore, type NewList } from '@/state/store';

import { bring, takeBack } from '../bring';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const list: NewList = {
  title: 'From a sheet', kind: 'queue', formId: 'plain', ranked: true,
  wording: { done: 'watched', todo: 'to watch', noun: 'film' }, items: ['Already written'],
};
const seen = (title: string, day: string, score?: number): Arrival => ({
  item: { title }, done: true, doneAt: `${day}T12:00:00.000Z`, score, note: `About ${title}`,
});
const old: Arrival[] = [
  seen('Paddington 2', '2024-03-14', 10), seen('Cats', '2020-01-04', 1), seen('Heat', '2023-05-05', 8),
  { item: { title: 'Playtime' }, done: false },
];

const events = () => useRewardsStore.getState().log.events;
const announced = () => useRewardsStore.getState().announced;

let disconnect = () => {};
beforeEach(() => {
  disconnect();
  useStore.setState({ ...useStore.getInitialState(), hydrated: true }, true);
  useRewardsStore.setState({ ...useRewardsStore.getInitialState(), hydrated: true }, true);
  disconnect = connectRewards(useStore);
  refreshRewards();
});
afterAll(() => disconnect());

it('makes the list with its history, and holds no ceremony for it', () => {
  const brought = bring({ list, sees: 'public' }, old)!;
  const { trackers } = useStore.getState();
  const tracker = trackers[brought.listId];
  expect(trackers[brought.listId].customItems.map(({ title }) => title))
    .toEqual(['Already written', 'Paddington 2', 'Cats', 'Heat', 'Playtime']);
  const [paddington, cats, heat, playtime] = brought.itemIds;
  expect(tracker.entries[paddington]).toMatchObject({ status: 'done', doneAt: '2024-03-14T12:00:00.000Z', note: 'About Paddington 2' });
  expect(tracker.entries[playtime]?.status ?? 'todo').toBe('todo');
  // Best first, by the ratings in the sheet.
  const ranked = JSON.stringify(tracker.ratings);
  expect(ranked.indexOf(paddington)).toBeLessThan(ranked.indexOf(heat));
  expect(ranked.indexOf(heat)).toBeLessThan(ranked.indexOf(cats));

  // It counts...
  expect(brought.after.points).toBeGreaterThan(brought.before.points);
  expect(brought.unlocks.length).toBeGreaterThan(0);
  // ...but nothing waits to be announced, and this week has only the making of a list.
  for (const { id } of brought.unlocks) expect(announced()).toContain(id);
  // The suggestions are drawn at random: "make a list" may be one, and is then done.
  expect(events().map(({ type }) => type).filter((type) => type !== 'completed-quest')).toEqual(['created-list']);
});

it('adds to a list that is there, and takes back only what it added', () => {
  const id = useStore.getState().createList(list)!;
  const before = JSON.stringify([useStore.getState().lists[id], useStore.getState().trackers[id]]);
  const points = refreshRewards().points;
  const waiting = announced();
  const brought = bring({ listId: id }, old)!;
  expect(brought.made).toBe(false);
  expect(useStore.getState().trackers[id].customItems).toHaveLength(5);
  takeBack(brought);
  expect(JSON.stringify([useStore.getState().lists[id], useStore.getState().trackers[id]])).toBe(before);
  expect(refreshRewards().points).toBe(points);
  expect([...announced()].sort()).toEqual([...waiting].sort());
});

it('leaves what was already waiting for its ceremony waiting', () => {
  // Done an hour ago, and its ceremony has not been held yet.
  const id = useStore.getState().createList(list)!;
  useStore.getState().tick(id, useStore.getState().trackers[id].customItems[0].id);
  useRewardsStore.setState({ announced: [] });
  const waiting = refreshRewards().unlocks.map(({ id }) => id);
  expect(waiting.length).toBeGreaterThan(0);
  const { unlocks } = bring({ list: { ...list, title: 'Another' }, sees: 'public' }, old)!;
  for (const id of waiting) expect(announced()).not.toContain(id);
  // Nor does the summary claim it.
  expect(unlocks.filter(({ id }) => waiting.includes(id))).toEqual([]);
});

// Different seeds draw different suggestions for the week, "make a list" among them.
it.each(Array.from({ length: 12 }, (_, seed) => [seed]))('takes the whole list away again, with nothing left to celebrate (seed %i)', (seed) => {
  useRewardsStore.setState({ seed: `seed-${seed}`, quests: [] } as never);
  const { order } = useStore.getState();
  const { points } = refreshRewards();
  const logged = events();
  const brought = bring({ list, sees: 'public' }, old)!;
  takeBack(brought);
  expect(useStore.getState().order).toEqual(order);
  expect(useStore.getState().trackers[brought.listId]).toBeUndefined();
  expect(events()).toEqual(logged);
  const now = refreshRewards();
  expect(now.points).toBe(points);
  expect(pending(now, new Set(announced()))).toEqual([]);
});

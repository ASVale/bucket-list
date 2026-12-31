import { sampleCollections, sampleSeeds } from '@/data/sample';

import { createTracker } from '../../tracker';
import type { Collection, Tracker } from '../../types';
import { doneDaily, LONDON, makeList, NOW } from '../__fixtures__/lists';
import { weekIndex, zoneOffset } from '../calendar';
import { QUESTS_A_WEEK, questProgress, questText, weeklyQuests } from '../quests';
import type { Quest, RewardEvent } from '../types';

/** Due dates are off in the app. What is here is what they do when they are on. */
jest.mock('@/config/flags', () => ({ flags: { ...jest.requireActual('@/config/flags').flags, dueDates: true } }));

const week = weekIndex(NOW.getTime(), zoneOffset(LONDON));
const at = NOW.getTime();

const input = (pairs: [Collection, Tracker][], seed = 'me', now = NOW) => ({
  collections: pairs.map(([c]) => c),
  trackers: Object.fromEntries(pairs.map(([c, t]) => [c.id, t])),
  now,
  timeZone: LONDON,
  seed,
});
const samples = sampleCollections.map((c): [Collection, Tracker] => [c, createTracker(c, sampleSeeds[c.id])]);
const seeds = Array.from({ length: 300 }, (_, i) => `user-${i}`);
const film = { wording: { done: 'watched', todo: 'to watch', noun: 'film' }, title: 'Films' };

describe('weeklyQuests', () => {
  it('gives three different quests, the same every time for one user and week', () => {
    const quests = weeklyQuests(input(samples));
    expect(quests).toHaveLength(QUESTS_A_WEEK);
    expect(new Set(quests.map(({ kind }) => kind)).size).toBe(3);
    expect(weeklyQuests(input(samples))).toEqual(quests);
  });

  it('differs between users and between weeks', () => {
    const of = (seed: string, now?: Date) => JSON.stringify(weeklyQuests(input(samples, seed, now)).map(({ kind, collectionId }) => [kind, collectionId]));
    expect(new Set(seeds.map((seed) => of(seed))).size).toBeGreaterThan(50);
    const weeks = Array.from({ length: 20 }, (_, i) => new Date(at + i * 7 * 86_400_000));
    expect(new Set(weeks.map((now) => of('me', now))).size).toBeGreaterThan(10);
  });

  it('mixes doing, looking back and something else', () => {
    for (const seed of seeds.slice(0, 50)) {
      const kinds = weeklyQuests(input(samples, seed)).map(({ kind }) => kind);
      expect(kinds.filter((kind) => kind === 'rate' || kind === 'note')).toHaveLength(1);
      expect(kinds.filter((kind) => /^(tick|finish)-/.test(kind))).toHaveLength(1);
    }
  });

  it('never asks for a country or a football ground by Sunday', () => {
    for (const seed of seeds) {
      for (const { kind, collectionId } of weeklyQuests(input(samples, seed))) {
        if (/^(tick|finish)-/.test(kind)) expect(['countries', 'grounds']).not.toContain(collectionId);
      }
    }
  });

  it('never asks for the impossible', () => {
    const allDone = makeList('films', 5, film);
    const pairs: [Collection, Tracker][] = [[allDone, doneDaily(allDone, 5, '2026-01-01', { sentiment: 'liked', note: 'x' })]];
    for (const seed of seeds) {
      const kinds = weeklyQuests(input(pairs, seed)).map(({ kind }) => kind);
      expect(kinds).toHaveLength(3);
      for (const kind of kinds) expect(['add-items', 'create-list', 'save-list']).toContain(kind);
    }
  });

  it('asks only for what is there: goals never exceed what is left', () => {
    const nearly = makeList('films', 10, film);
    const pairs: [Collection, Tracker][] = [[nearly, doneDaily(nearly, 8, '2026-01-01')]];
    const finish = seeds.flatMap((seed) => weeklyQuests(input(pairs, seed))).find(({ kind }) => kind === 'finish-list')!;
    expect(finish).toMatchObject({ goal: 2, itemIds: ['films-8', 'films-9'], collectionId: 'films' });
    const any = seeds.flatMap((seed) => weeklyQuests(input(pairs, seed))).filter(({ kind }) => kind === 'tick-any' || kind === 'tick-two-lists');
    expect(any).toEqual([]);
  });

  describe.each(['set', 'queue', 'record', 'journey', 'checklist'] as const)('about a %s', (kind) => {
    const list = makeList('it', [{ group: 'A' }, { group: 'A' }, { group: 'A' }, { group: 'A' }, {}, {}, {}, {}], { kind });
    const quests = seeds.flatMap((seed) => weeklyQuests(input([[list, doneDaily(list, 3, '2026-01-01')]], seed)));
    const about = new Set(quests.filter(({ collectionId }) => collectionId).map((quest) => quest.kind));
    const all = new Set(quests.map((quest) => quest.kind));

    it('offers only what suits it', () => {
      expect([...about].sort()).toEqual(
        {
          set: ['finish-section', 'pick', 'set-date', 'tick-from-list', 'tick-next-up'],
          queue: ['add-items', 'finish-section', 'pick', 'set-date', 'tick-from-list', 'tick-next-up'],
          record: ['add-items', 'pick', 'set-date', 'tick-from-list', 'tick-next-up'],
          journey: ['finish-section', 'set-date', 'tick-from-list', 'tick-next-up'],
          checklist: ['finish-checklist'],
        }[kind],
      );
    });

    it('asks how things were unless there is nothing to say', () => {
      expect(all.has('rate')).toBe(kind !== 'checklist');
      expect(all.has('note')).toBe(kind !== 'checklist');
    });
  });

  it('never asks for more on a ready-made set', () => {
    for (const seed of seeds) {
      const adding = weeklyQuests(input(samples, seed)).find(({ kind }) => kind === 'add-items');
      const on = sampleCollections.find(({ id }) => id === adding?.collectionId);
      if (adding) expect(['queue', 'record']).toContain(on?.kind);
    }
  });

  it('still has three for someone with no lists', () => {
    expect(weeklyQuests(input([])).map(({ kind }) => kind).sort()).toEqual(['add-items', 'create-list', 'save-list']);
  });

  it('can suggest clearing a shopping list', () => {
    const shop = makeList('shop', 5, { kind: 'checklist' });
    const kinds = seeds.flatMap((seed) => weeklyQuests(input([[shop, createTracker(shop)]], seed)).map(({ kind }) => kind));
    expect(kinds).toContain('finish-checklist');
    expect(kinds).not.toContain('tick-from-list');
  });
});

describe('questProgress', () => {
  const quest = (parts: Partial<Quest>): Quest => ({ id: 'q', week, kind: 'tick-any', goal: 1, ...parts });
  const on = (itemId: string, collectionId = 'l', when = at) => ({ at: when, collectionId, itemId });
  const tick = (...args: Parameters<typeof on>): RewardEvent => ({ type: 'ticked', ...on(...args) });
  const progress = (parts: Partial<Quest>, ...events: RewardEvent[]) => questProgress(quest(parts), events, LONDON);

  it('counts different things, once each, up to the goal', () => {
    expect(progress({ goal: 3 }, tick('a'), tick('a'), tick('b'))).toEqual({ value: 2, goal: 3, done: false });
    expect(progress({ goal: 1 }, tick('a'), tick('b'))).toEqual({ value: 1, goal: 1, done: true });
  });

  it('takes a tick back if it is undone', () => {
    expect(progress({}, tick('a'), { type: 'unticked', ...on('a') }).done).toBe(false);
  });

  it('ignores other weeks, other lists, other items and shopping', () => {
    expect(progress({}, tick('a', 'l', at - 7 * 86_400_000)).done).toBe(false);
    expect(progress({ kind: 'tick-from-list', collectionId: 'films' }, tick('a', 'pubs')).done).toBe(false);
    expect(progress({ kind: 'tick-next-up', collectionId: 'l', itemIds: ['b'] }, tick('a')).done).toBe(false);
    expect(progress({}, { type: 'ticked', ...on('milk'), repeat: true }).done).toBe(false);
  });

  it('wants two lists when it says two lists', () => {
    expect(progress({ kind: 'tick-two-lists', goal: 2 }, tick('a'), tick('b')).value).toBe(1);
    expect(progress({ kind: 'tick-two-lists', goal: 2 }, tick('a'), tick('b', 'm')).done).toBe(true);
  });

  it.each<[Quest['kind'], RewardEvent]>([
    ['finish-list', tick('a')],
    ['finish-section', tick('a')],
    ['finish-checklist', { type: 'completed-list', at, collectionId: 'l', count: 5, repeat: true }],
    ['rate', { type: 'rated', ...on('a') }],
    ['note', { type: 'noted', ...on('a') }],
    ['pick', { type: 'took-randomiser-pick', ...on('a') }],
    ['set-date', { type: 'set-due-date', ...on('a') }],
    ['add-items', { type: 'added-item', ...on('a') }],
    ['create-list', { type: 'created-list', at, collectionId: 'new' }],
    ['save-list', { type: 'saved-community-list', at, collectionId: 'new' }],
  ])('%s is finished by the matching event and no other', (kind, event) => {
    expect(progress({ kind }, event).done).toBe(true);
    expect(progress({ kind }, { type: 'made-friend', at }, { type: 'reset-list', at, collectionId: 'l' }).done).toBe(false);
  });
});

describe('questText', () => {
  const list = makeList('films', [{ title: 'Barbie', group: 'Comedies' }, {}, {}], film);
  const lists = [list];
  const trackers = { films: createTracker(list) };
  const text = (parts: Partial<Quest>) =>
    questText({ id: 'q', week, kind: 'rate', goal: 2, ...parts }, lists, trackers);

  it('speaks in the list’s own words', () => {
    expect(text({ kind: 'tick-from-list', goal: 1, collectionId: 'films' })).toBe('Tick one film off Films.');
    expect(text({ kind: 'tick-next-up', goal: 1, collectionId: 'films', itemIds: ['films-0'] })).toBe('Do what’s next on Films: Barbie.');
    expect(text({ kind: 'finish-section', goal: 2, collectionId: 'films', itemIds: ['films-0'] })).toBe('Finish Comedies on Films: two to go.');
    expect(text({ kind: 'rate' })).toBe('Say how two things were.');
  });

  it('has a sentence for every kind, even when the list has gone', () => {
    const kinds: Quest['kind'][] = ['tick-from-list', 'tick-next-up', 'tick-any', 'tick-two-lists', 'finish-section', 'finish-list', 'finish-checklist', 'rate', 'note', 'pick', 'set-date', 'add-items', 'create-list', 'save-list'];
    for (const kind of kinds) {
      expect(text({ kind, collectionId: 'gone' })).toMatch(/^[A-Z].*\.$/);
      expect(text({ kind, collectionId: 'gone' })).not.toMatch(/undefined/);
    }
  });
});

/** Small builders shared by the rewards tests. */
import { createTracker, type SeedDone } from '../../tracker';
import type { Collection, Item, Tracker } from '../../types';
import { evaluate } from '../evaluate';
import { emptyLog } from '../log';
import type { EvaluateInput, RewardEvent, RewardsLog, RewardsState } from '../types';

export const LONDON = 'Europe/London';
export const NOW = new Date('2026-12-28T12:00:00.000Z');
export const ms = (iso: string) => Date.parse(iso);

export function makeList(
  id: string,
  items: number | Partial<Item>[],
  overrides: Partial<Collection> = {},
): Collection {
  const details = typeof items === 'number' ? Array.from({ length: items }, () => ({})) : items;
  return {
    id,
    title: 'Test list',
    kind: 'set',
    formId: 'plain',
    ranked: true,
    wording: { done: 'done', todo: 'to do', noun: 'thing' },
    ...overrides,
    items: details.map((item, i) => ({ id: `${id}-${i}`, title: `${id} ${i}`, ...item })),
  };
}

/** Tick the first `count` items, one a day from `from`, at noon UTC. */
export function doneDaily(
  list: Collection,
  count: number,
  from: string,
  extra: Partial<SeedDone> = {},
): Tracker {
  const start = Date.parse(`${from}T12:00:00.000Z`);
  return createTracker(list, {
    done: list.items.slice(0, count).map((item, i) => ({
      itemId: item.id,
      doneAt: new Date(start + i * 86_400_000).toISOString(),
      ...extra,
    })),
  });
}

/** Tick the first items at the given moments. */
export function doneAt(list: Collection, times: string[], extra: Partial<SeedDone> = {}): Tracker {
  return createTracker(list, {
    done: times.map((time, i) => ({ itemId: list.items[i].id, doneAt: time, ...extra })),
  });
}

export const logOf = (...events: RewardEvent[]): RewardsLog => ({ ...emptyLog(), events });

export function evaluateLists(
  pairs: [Collection, Tracker][],
  overrides: Partial<EvaluateInput> = {},
): RewardsState {
  return evaluate({
    collections: pairs.map(([list]) => list),
    trackers: Object.fromEntries(pairs.map(([list, tracker]) => [list.id, tracker])),
    now: NOW,
    timeZone: LONDON,
    ...overrides,
  });
}

export const tierOf = (state: RewardsState, badgeId: string) =>
  state.badges.find(({ id }) => id === badgeId)!.tier;

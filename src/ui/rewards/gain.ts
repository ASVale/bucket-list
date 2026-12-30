/** What one tick was worth: where they stand now against the same without it. */
import {
  badgeById, badgeName, deviceZone, evaluate, progressToward,
  type RewardEvent, type RewardsState,
} from '@/core/rewards';
import type { Tracker } from '@/core/types';
import { myTrackers, useRewardsStore } from '@/state/rewards';
import { useStore } from '@/state/store';

const FRESH_FOR = 10 * 60_000;

/** When this thing was last ticked, if that was only just now. */
export function justTicked(events: readonly RewardEvent[], collectionId: string, itemId: string): number | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (Date.now() - event.at > FRESH_FOR) return null;
    if (event.type === 'ticked' && event.collectionId === collectionId && event.itemId === itemId) return event.at;
  }
  return null;
}

/** Where they stood before this thing was ticked. */
export function without(collectionId: string, itemId: string): RewardsState {
  const { log, social, kept } = useRewardsStore.getState();
  const { lists, trackers: all } = useStore.getState();
  const trackers = myTrackers(all);
  const tracker = trackers[collectionId];
  const { [itemId]: _gone, ...entries } = tracker.entries;
  const ratings = Object.fromEntries(
    Object.entries(tracker.ratings).map(([band, ids]) => [band, ids.filter((id) => id !== itemId)]),
  ) as Tracker['ratings'];
  const since = justTicked(log.events, collectionId, itemId) ?? Date.now();
  // Only what this tick set off: an earlier randomiser pick stays.
  const events = log.events.filter((event) => {
    if (event.at < since || !('collectionId' in event) || event.collectionId !== collectionId) return true;
    return event.type !== 'completed-list' && !('itemId' in event && event.itemId === itemId);
  });
  return evaluate({
    collections: Object.values(lists),
    trackers: { ...trackers, [collectionId]: { ...tracker, entries, ratings } },
    log: { ...log, events }, social, kept, now: new Date(), timeZone: deviceZone,
  });
}

export interface Gain {
  points: number;
  /** "+10 tick", ready to show. */
  reasons: string[];
  /** This tick gave the week its mark. */
  week: boolean;
  /** The badge it moved, nearest to being finished first. */
  badge: { id: string; name: string; tier: number; from: number; value: number; goal: number; won: boolean } | null;
}

export function gainBetween(before: RewardsState, now: RewardsState): Gain {
  const diff = (part: keyof RewardsState['breakdown']) => Math.max(0, now.breakdown[part] - before.breakdown[part]);
  const parts = [
    [diff('ticks'), 'tick'], [diff('ratings'), 'rating'], [diff('notes'), 'note'], [diff('picks'), 'leaving it to luck'],
    [diff('dueDates'), 'on time'], [diff('finishedLists'), 'finished the list'],
  ] as const;
  const reasons = parts.filter(([points]) => points > 0).map(([points, why]) => `+${points} ${why}`);

  let badge: Gain['badge'] = null;
  let best = -1;
  for (const { id, value, tier } of now.badges) {
    const old = before.badges.find((one) => one.id === id);
    const entry = badgeById(id);
    if (!old || !entry || value <= old.value) continue;
    // A surprise is only mentioned by the ceremony that opens it.
    if (entry.hidden) continue;
    const won = tier > old.tier;
    const next = won ? null : progressToward(now, id);
    if (!won && !next) continue;
    const at = won ? tier : next!.tier!;
    const goal = entry.tiers[at - 1].goal;
    const closeness = won ? 2 : next!.fraction;
    // On a tie the later one wins: badges for a subject come after the general ones.
    if (closeness < best) continue;
    best = closeness;
    badge = { id, name: badgeName(entry, at), tier: at, from: Math.min(old.value, goal), value: Math.min(value, goal), goal, won };
  }
  return {
    points: parts.reduce((sum, [points]) => sum + points, 0),
    reasons,
    week: now.streak.thisWeek && !before.streak.thisWeek,
    badge,
  };
}

/** Turns "the tracker changed" into "this is what the user did". */
import { allItems } from '../tracker';
import type { Collection, Tracker } from '../types';

import { dayIndex, dayOfPlainDate, deviceZone, zoneOffset, type TimeZone } from './calendar';
import { SMALLEST_LIST } from './points';
import type { RewardEvent } from './types';

/**
 * The events that explain how `before` became `after`. Pure; cheap enough to
 * call on every change (only entries that changed are looked at closely).
 *
 * Covers: ticked, unticked, rated, noted, added-item, set-due-date,
 * met-due-date, completed-list and reset-list. Not covered, because a tracker
 * cannot show them: randomiser picks, new lists, friends and comments.
 *
 * @param before The tracker as it was. `undefined` (the list is new here) gives
 *   no events: whatever progress it arrived with was not made just now.
 * @param at When the change was made.
 */
export function rewardsFromTrackerChange(
  before: Tracker | undefined,
  after: Tracker,
  collection: Collection,
  at: Date,
  timeZone: TimeZone = deviceZone,
): RewardEvent[] {
  if (!before || before === after) return [];
  const events: RewardEvent[] = [];
  const now = at.getTime();
  const collectionId = collection.id;
  const repeat = collection.kind === 'checklist' ? { repeat: true } : {};
  const startedAgain = (after.rounds?.completed ?? 0) > (before.rounds?.completed ?? 0);

  const added = new Set(before.customItems.map((item) => item.id));
  for (const { id } of after.customItems) {
    if (!added.has(id)) events.push({ type: 'added-item', at: now, collectionId, itemId: id });
  }

  if (startedAgain) {
    events.push({ type: 'reset-list', at: now, collectionId });
  } else {
    // Unticks first, so that a list ticked and unticked in one go reads right.
    for (const [itemId, entry] of Object.entries(before.entries)) {
      if (entry.status === 'done' && after.entries[itemId]?.status !== 'done') {
        events.push({ type: 'unticked', at: now, collectionId, itemId, ...repeat });
      }
    }
  }

  let ticked = false;
  for (const [itemId, entry] of Object.entries(after.entries)) {
    const old = before.entries[itemId];
    if (entry === old) continue;
    const on = { at: now, collectionId, itemId };
    if (entry.status === 'done' && old?.status !== 'done') {
      ticked = true;
      events.push({ type: 'ticked', ...on, ...repeat });
      const due = entry.due ? dayOfPlainDate(entry.due.on) : null;
      if (due !== null) {
        const doneAt = Date.parse(entry.doneAt ?? '');
        const daysEarly = due - dayIndex(Number.isNaN(doneAt) ? now : doneAt, zoneOffset(timeZone));
        if (daysEarly >= 0) events.push({ type: 'met-due-date', ...on, daysEarly });
      }
    }
    if (entry.sentiment && entry.sentiment !== old?.sentiment) events.push({ type: 'rated', ...on });
    if (entry.note && !old?.note) events.push({ type: 'noted', ...on });
    if (entry.due && entry.due.on !== old?.due?.on) events.push({ type: 'set-due-date', ...on });
  }
  if (after.target && after.target.finishBy !== before.target?.finishBy) {
    events.push({ type: 'set-due-date', at: now, collectionId });
  }

  // A list that only grows is never finished.
  if (ticked && collection.kind !== 'record') {
    const items = allItems(collection, after);
    if (
      items.length >= SMALLEST_LIST &&
      items.every((item) => after.entries[item.id]?.status === 'done')
    ) {
      events.push({
        type: 'completed-list', at: now, collectionId, count: items.length, ...repeat,
      });
    }
  }
  return events;
}

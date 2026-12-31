/** Development only: made-up people, for looking at the calendar with nothing on it, with a little, and with years of it. */
import { createTracker, looksBack, visitsOf, type CalendarDate, type Collection, type CollectionId, type SeedDone, type Tracker } from '@/core';
import { addDays, daysBetween } from '@/core/schedule/calendar';
import { sampleCollections } from '@/data/sample';
import { samplePicture } from '@/data/sample/pictures';

import { seeded } from '../art/things';

export const WHO = ['none', 'one', 'six', 'years', 'lots'] as const;
export type Who = (typeof WHO)[number];

const BUSY = '2026-12-19';
const FROM = '2021-04-03';
/** A month nothing is done in, whoever it is. */
const EMPTY = '2023-02';
const NOTES = ['Better than anyone said it would be.', 'Go back in spring, before the crowds.', 'Rained all day and it did not matter.', 'Lost the hire car. Found it again.', 'Took the long way round on purpose.'];

const lists = sampleCollections.filter((collection) => looksBack(collection));
const noon = (day: CalendarDate, minutes: number) => new Date(Date.parse(`${day}T09:00:00Z`) + minutes * 60000).toISOString();

export function personOf(who: Who, today: CalendarDate): { collections: Record<CollectionId, Collection>; trackers: Record<CollectionId, Tracker> } {
  const ticks = new Map<CollectionId, SeedDone[]>();
  const used = new Map<CollectionId, number>();
  const more = new Map<CollectionId, Collection>(lists.map((list) => [list.id, list]));
  const random = seeded(20261231);
  const add = (list: Collection, day: CalendarDate, minutes: number) => {
    const n = used.get(list.id) ?? 0;
    used.set(list.id, n + 1);
    if (n >= list.items.length) {
      // As many as are asked for: the same things again, under another number.
      const like = list.items[n % list.items.length]!;
      const its = more.get(list.id)!;
      more.set(list.id, { ...its, items: its.items === list.items ? [...its.items] : its.items });
      more.get(list.id)!.items.push({ ...like, id: `${like.id}-${n}`, title: `${like.title} ${Math.ceil(n / list.items.length)}` });
    }
    const itemId = more.get(list.id)!.items[n]!.id;
    const picture = samplePicture(list.id, itemId, 0, noon(day, minutes));
    const feeling = random();
    ticks.set(list.id, [...(ticks.get(list.id) ?? []), {
      itemId, doneAt: noon(day, minutes),
      ...(feeling < 0.8 && { sentiment: feeling < 0.35 ? 'loved' : feeling < 0.68 ? 'liked' : 'meh' }),
      ...(random() < 0.3 && { note: NOTES[Math.floor(random() * NOTES.length)]! }),
      ...(picture && { picture }),
    } as SeedDone]);
  };
  const any = () => lists[Math.floor(random() * lists.length)]!;

  if (who === 'one') add(lists.find(({ id }) => id === 'fells')!, addDays(today, -3), 100);
  if (who === 'six') [-40, -26, -17, -9, -9, -2].forEach((ago, i) => add(lists[i % lists.length]!, addDays(today, ago), i * 30));
  if (who === 'years' || who === 'lots') {
    const span = daysBetween(FROM, today);
    const wanted = who === 'lots' ? 5000 : 330;
    for (let i = 0; i < wanted; i++) {
      const day = addDays(FROM, Math.floor(random() ** 0.8 * span));
      if (!day.startsWith(EMPTY) && day !== BUSY) add(any(), day, i % 600);
    }
    if (today >= BUSY) for (let i = 0; i < 14; i++) add(lists[i % 6]!, BUSY, i * 25);
  }

  const trackers = Object.fromEntries([...more.values()].map((list) => [list.id, createTracker(list, { done: ticks.get(list.id) ?? [] })]));
  if (who === 'years' || who === 'lots') {
    // Three nobody knows the day of.
    for (const list of lists.slice(0, 3)) {
      const entry = Object.values(trackers[list.id]!.entries).find((one) => one?.status === 'done' && visitsOf(one).length === 0);
      if (entry) trackers[list.id]!.entries[entry.itemId] = { ...entry, doneAt: 'not known' };
    }
    const pub = trackers[lists[0]!.id]!;
    const again = Object.values(pub.entries).at(-1);
    if (again) pub.entries[again.itemId] = { ...again, visits: [{ id: 'again', at: noon(addDays(today, -5), 0), note: 'Went again, with friends this time.' }] };
  }
  return { collections: Object.fromEntries(more), trackers };
}

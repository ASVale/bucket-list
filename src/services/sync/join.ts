/** One list that was on this device before it was in the account, and is in the account from another. */
import { allItems, emptyRatings, reconcile, type Collection, type Entry, type Item, type ItemId, type Tracker } from '@/core';

import { BANDS, same } from './fields';
import { placed } from './order';
import type { One } from './types';

/** Longest note the account takes. */
const NOTE = 2000;

const isDone = (entry: Entry | undefined) => entry?.status === 'done';
const isTheirs = (entry: Entry | undefined): entry is Entry =>
  entry !== undefined && !entry.from && (isDone(entry) || Boolean(entry.note || entry.pictures || entry.visits || entry.due));
const orNone = <T>(list: T[]) => (list.length > 0 ? list : undefined);

/** Everything on either. Where both say something different, what the account has stays. An example's own note is not put to anybody's. */
function both(there: Entry | undefined, here: Entry | undefined, came: Entry | undefined): Entry | undefined {
  if (!here || here.from === 'example') return there;
  if (!there || there.from === 'example') return here;
  const all = [there.note, here.note].filter((note): note is string => Boolean(note));
  const said = came?.from === 'example' ? all.filter((note) => note !== came.note) : all;
  const notes = said.length > 0 ? said : all;
  const joined = notes.length === 2 && !notes[0]!.includes(notes[1]!) ? notes.join('\n\n') : notes[0];
  const known = new Set(there.visits?.map(({ id }) => id));
  const done = isDone(there) ? there : isDone(here) ? here : null;
  const merged: Entry = {
    ...here,
    ...there,
    status: done ? 'done' : 'todo',
    doneAt: done?.doneAt,
    from: done?.from,
    note: joined && joined.length > NOTE ? notes[0] : joined,
    sentiment: done ? there.sentiment ?? here.sentiment : undefined,
    visits: orNone([...(there.visits ?? []), ...(here.visits ?? []).filter(({ id }) => !known.has(id))].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))),
    held: here.held || there.held ? { ...here.held, ...there.held } : undefined,
    copied: orNone([...new Set([...(there.copied ?? []), ...(here.copied ?? [])])]),
  };
  for (const key of Object.keys(merged) as (keyof Entry)[]) if (merged[key] === undefined) delete merged[key];
  return merged;
}

/**
 * The two as one list: `there` as the account has it, `here` as it is on this device, and
 * `came` as it comes with the app, if it does, to tell what was changed here from what was not.
 * @param off what has been taken off it in the account
 * @param unsaid examples that the account knows nothing of, because the device that began on this list was cut short
 */
export function joined(there: One, here: One, came: Pick<One, 'list' | 'tracker'> | undefined, off: ReadonlySet<ItemId>, unsaid: ReadonlySet<ItemId>): One {
  const mine = new Map(allItems(here.list, here.tracker).map((item) => [item.id, item]));
  const shipped = new Map(came?.list.items.map((item) => [item.id, item]));
  const known = new Set(allItems(there.list, there.tracker).map(({ id }) => id));
  const typed = new Set(here.tracker.customItems.map(({ id }) => id));
  // Something of the person's own on it is worth more than its having been taken off elsewhere.
  const more = [...mine.values()].filter(({ id }) => !known.has(id) && (!off.has(id) || isTheirs(here.tracker.entries[id])));

  /** Changed here and nowhere else. */
  const edited = (item: Item): Item => {
    const [before, now] = [shipped.get(item.id), mine.get(item.id)];
    return before && now && same(item, before) && !same(now, before) ? now : item;
  };
  const list: Collection = { ...there.list, items: [...there.list.items.map(edited), ...more.filter(({ id }) => !typed.has(id))] };
  const customItems = [...there.tracker.customItems, ...more.filter(({ id }) => typed.has(id))];

  const entries: Tracker['entries'] = {};
  for (const { id } of allItems(list, { ...there.tracker, customItems })) {
    const entry = unsaid.has(id) ? here.tracker.entries[id] : both(there.tracker.entries[id], here.tracker.entries[id], came?.tracker.entries[id]);
    if (entry) entries[id] = entry;
  }
  const ratings = emptyRatings();
  for (const band of BANDS) {
    const has = (id: ItemId) => isDone(entries[id]) && entries[id]!.sentiment === band;
    const local = here.tracker.ratings[band].filter(has);
    const kept = there.tracker.ratings[band].filter(has);
    const old = new Set(kept);
    ratings[band] = placed(kept, local, new Set(local.filter((id) => !old.has(id))));
  }
  const added = new Set(more.map(({ id }) => id));
  const atFirst = new Set(came?.tracker.shortlist);
  const chosen = there.tracker.shortlist ?? here.tracker.shortlist;
  const shortlist = chosen && [...new Set([...chosen, ...(here.tracker.shortlist ?? []).filter((id) => !atFirst.has(id))])];
  const { target = here.tracker.target, rounds = here.tracker.rounds, lookBack = here.tracker.lookBack } = there.tracker;
  const dates = Object.entries({ ...here.tracker.shortlistedAt, ...there.tracker.shortlistedAt });
  const tracker: Tracker = {
    ...there.tracker,
    entries, ratings, customItems,
    queue: placed(there.tracker.queue, here.tracker.queue, new Set(here.tracker.queue.filter((id) => added.has(id)))),
    ...(shortlist && { shortlist }),
    ...(dates.length > 0 && { shortlistedAt: Object.fromEntries(dates) }),
    ...(target && { target }), ...(rounds && { rounds }), ...(lookBack !== undefined && { lookBack }),
  };
  // Closed on either is closed: nobody is to see more than they were told would be seen.
  const shut = here.meta.visibility === 'private' && there.meta.visibility !== 'group';
  return { list, tracker: reconcile(list, tracker), meta: shut ? { ...there.meta, visibility: 'private' } : there.meta };
}

/**
 * Puts films from Letterboxd onto a list: new ones are added, ones already there
 * are brought up to date, and nothing is doubled. The rules:
 *
 * - The same film is the same title and year (see `titleKey`), or the same page
 *   on Letterboxd. A film on the list with no year is matched by its title if
 *   only one film could be meant.
 * - Nothing is ever un-ticked or removed.
 * - What the person wrote or chose here stays, unless it came from Letterboxd
 *   and has changed there since. `Entry.letterboxd` remembers what was said last.
 */
import { admit, placeRated, type Arriving } from '../import/admit';
import { bandOf } from '../import/values';
import { dateIn, instantOf } from '../schedule/calendar';
import { listOrder } from '../schedule/rounds';
import type { Collection, Entry, Item, ItemId, Tracker } from '../types';

import { FILM_LIMITS, printOf, readYear, titleKey, type Film } from './film';

export type Change = 'ticked' | 'date' | 'rating' | 'review' | 'tags';

export interface Fate {
  film: Film;
  itemId: ItemId;
  /** 'same': on the list already, and nothing about it to change. */
  outcome: 'new' | 'changed' | 'same';
  changes: Change[];
  /** What the person has here that was left alone, though Letterboxd says otherwise. */
  kept: ('rating' | 'review')[];
}

export interface Merged {
  collection: Collection;
  tracker: Tracker;
  /** In the order the films were given. */
  fates: Fate[];
}

export interface MergeOptions {
  makeId(): ItemId;
  /** True for an export, which has the whole diary; false for the feed, which has only the end of it. */
  whole: boolean;
}

const yearOf = (item: Item): number | undefined => {
  const { year } = item.facts ?? {};
  return readYear(String(year ?? '')) ?? readYear(item.subtitle ?? '') ?? readYear(/\((\d{4})\)\s*$/.exec(item.title)?.[1] ?? '');
};
const nameOf = (item: Item) => titleKey(item.title.replace(/\s*\(\d{4}\)\s*$/, '') || item.title);
const noon = (day: string) => instantOf(day, '12:00').toISOString();

/** Finds the item a film already is. Each item is given out once. */
function finder(items: readonly Item[], tracker: Tracker, films: readonly Film[]) {
  const byLink = new Map<string, Item>();
  const byName = new Map<string, Item[]>();
  for (const item of items) {
    const link = tracker.entries[item.id]?.letterboxd?.link;
    if (link && !byLink.has(link)) byLink.set(link, item);
    const name = nameOf(item);
    byName.set(name, [...(byName.get(name) ?? []), item]);
  }
  const wanted = new Map<string, number>();
  for (const film of films) {
    const name = titleKey(film.title);
    wanted.set(name, (wanted.get(name) ?? 0) + 1);
  }
  const taken = new Set<ItemId>();
  return (film: Film): Item | undefined => {
    const name = titleKey(film.title);
    const free = (byName.get(name) ?? []).filter(({ id }) => !taken.has(id));
    const linked = film.link ? byLink.get(film.link) : undefined;
    const undated = free.filter((item) => yearOf(item) === undefined);
    const found =
      (linked && !taken.has(linked.id) ? linked : undefined) ??
      free.find((item) => yearOf(item) === film.year && film.year !== undefined) ??
      // One of the two has no year, so it is only the same if there is nothing else it could be.
      (wanted.get(name) === 1 && free.length === 1 && (film.year === undefined || undated.length === 1) ? free[0] : undefined);
    if (found) taken.add(found.id);
    return found;
  };
}

export function mergeFilms(
  collection: Collection, tracker: Tracker, films: readonly Film[], { makeId, whole }: MergeOptions,
): Merged {
  const find = finder([...collection.items, ...tracker.customItems], tracker, films);
  const entries = { ...tracker.entries };
  const edited = new Map<ItemId, Item>();
  const ticked = new Set<ItemId>();
  const rated: { id: ItemId; score: number }[] = [];
  const arriving: Arriving[] = [];
  const said = new Map<ItemId, NonNullable<Entry['letterboxd']>>();

  const fates = films.map((film): Fate => {
    const item = find(film);
    const id = item?.id ?? makeId();
    const old = item && entries[id];
    const before = old?.letterboxd;
    const on = film.days.at(-1);
    const times = whole || !before?.on
      ? film.days.length
      : (before.times ?? 1) + film.days.filter((day) => day > before.on!).length;
    // An export from before the last one, which has less in it.
    const older = Boolean(before?.on && on && on < before.on && film.days.length < (before.times ?? 1));
    const now: NonNullable<Entry['letterboxd']> = {
      ...before,
      ...(film.link && { link: before?.link ?? film.link }),
      ...(on && !older && { on: !whole && before?.on && before.on > on ? before.on : on }),
      ...(times > 0 && !older && { times }),
      ...(film.stars && { stars: film.stars }),
      ...(film.review && { review: printOf(film.review) }),
      ...(film.tags?.length && { tags: printOf(film.tags.join()) }),
    };
    if (Object.keys(now).length > 0) said.set(id, now);

    if (!item) {
      const { title, year, tags, seen, stars, review } = film;
      arriving.push({
        item: { id, title, ...(year && { facts: { year } }), ...(tags?.length && { tags }) },
        done: seen,
        ...(seen && on && { doneAt: noon(on) }),
        ...(seen && stars && { score: stars * 2 }),
        ...(review && { note: review }),
      });
      return { film, itemId: id, outcome: 'new', changes: [], kept: [] };
    }

    const changes: Change[] = [];
    const kept: Fate['kept'] = [];
    let next = item;
    if (film.year && yearOf(item) === undefined) next = { ...next, facts: { ...next.facts, year: film.year } };
    if (film.tags?.length && before?.tags !== now.tags) {
      const tags = [...new Set([...(item.tags ?? []), ...film.tags])].slice(0, FILM_LIMITS.tags);
      if (tags.length > (item.tags?.length ?? 0)) {
        next = { ...next, tags };
        changes.push('tags');
      }
    }
    if (next !== item) edited.set(id, next);
    if (!film.seen) return { film, itemId: id, outcome: changes.length > 0 ? 'changed' : 'same', changes, kept };

    const entry: Entry = { ...old, itemId: id, status: 'done' };
    // Ticked as an example, or by somebody else. Now it is the person's own, so what it said is not.
    const notTheirs = old?.status === 'done' && old.from !== undefined;
    delete entry.from;
    const day = old?.doneAt && dateIn(new Date(old.doneAt));
    if (old?.status !== 'done') {
      ticked.add(id);
      changes.push('ticked');
      if (on) entry.doneAt = noon(on);
    } else if (on && !older && on !== day) {
      const corrected = whole && day === before?.on;
      if (!day || notTheirs || corrected || (on > day && on !== before?.on)) {
        entry.doneAt = noon(on);
        changes.push('date');
      }
    }
    if (film.stars && film.stars !== before?.stars) {
      if (entry.sentiment && !before?.stars && !notTheirs) kept.push('rating');
      else {
        entry.sentiment = bandOf(film.stars * 2);
        rated.push({ id, score: film.stars * 2 });
        changes.push('rating');
      }
    }
    if (film.review && now.review !== before?.review) {
      const fromThere = before?.review !== undefined && entry.note !== undefined && printOf(entry.note) === before.review;
      if (entry.note === film.review) {
        // The same words: nothing to do.
      } else if (entry.note && !fromThere && !notTheirs) kept.push('review');
      else {
        entry.note = film.review;
        changes.push('review');
      }
    }
    if (changes.length > 0 || notTheirs) entries[id] = entry;
    return { film, itemId: id, outcome: changes.length > 0 ? 'changed' : 'same', changes, kept };
  });

  const edit = (items: Item[]) =>
    items.some(({ id }) => edited.has(id)) ? items.map((item) => edited.get(item.id) ?? item) : items;
  const order = ticked.size > 0 && collection.kind === 'checklist' ? listOrder(collection, tracker) : undefined;
  const updated: Collection = { ...collection, items: edit(collection.items) };
  const joined = admit(updated, {
    ...tracker,
    entries,
    customItems: edit(tracker.customItems),
    queue: tracker.queue.filter((id) => !ticked.has(id)),
    ...(tracker.shortlist && { shortlist: tracker.shortlist.filter((id) => !ticked.has(id)) }),
    ratings: placeRated(tracker.ratings, rated),
    ...(order && { order }),
  }, arriving);

  const last = { ...joined.entries };
  for (const [id, letterboxd] of said) last[id] = { ...(last[id] ?? { itemId: id, status: 'todo' }), letterboxd };
  return {
    collection: updated.items === collection.items ? collection : updated,
    tracker: { ...joined, entries: last },
    fates,
  };
}

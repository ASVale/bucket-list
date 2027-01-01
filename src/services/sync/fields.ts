/**
 * A list taken apart into the things that can change by themselves, and put together again.
 *
 * `changedKeys` says what is different between a list as it was and as it is; `changesFor`
 * makes what is sent out of the names of those; `putTogether` lays what the server says
 * over the list on this device, leaving alone whatever has been changed here since.
 */
import {
  allItems,
  countsForMember,
  emptyRatings,
  isGroupList,
  listOrder,
  looksBack,
  withShortlist,
  type Collection,
  type Entry,
  type HeldBack,
  type Item,
  type ItemId,
  type ItemPicture,
  type Sentiment,
  type Tracker,
  type Visit,
} from '@/core';

import { sampleTitle } from '@/data/sample';

import { movedIn, placed } from './order';
import type { BandRows, Change, ItemRow, Key, Kind, Meta, One, Reply } from './types';

export const BANDS = ['loved', 'liked', 'meh'] as const satisfies readonly Sentiment[];

export const keyOf = (kind: Kind, field: string, id = ''): Key => `${kind}.${field}:${id}`;
export function partsOf(key: Key): { kind: Kind; field: string; id: string; item: ItemId } {
  const colon = key.indexOf(':');
  const dot = key.indexOf('.');
  const id = key.slice(colon + 1);
  return { kind: key.slice(0, dot) as Kind, field: key.slice(dot + 1, colon), id, item: id.split('/')[0]! };
}

export const same = (a: unknown, b: unknown): boolean => a === b || steady(a) === steady(b);
/** As JSON, whatever order the names are in, and with nothing said about what is not there. */
function steady(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(steady).join()}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value) ?? 'null';
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).filter((key) => record[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${steady(record[key])}`).join()}}`;
}

const isDone = (entry: Entry | undefined): entry is Entry => entry?.status === 'done';
const isExample = (entry: Entry | undefined): boolean => entry?.from === 'example';
/** An entry as the person's own; one that came with an example is nobody's. */
const theirs = (entry: Entry | undefined): Entry | undefined => (isExample(entry) ? undefined : entry);

/** Which facts came from a lookup, and 'subtitle' if that did. They go when the thing is renamed. */
export const lookedUp = (facts: Item['facts']): ReadonlySet<string> => new Set(String(facts?.looked ?? '').split(' ').filter(Boolean));
export const itemOn = ({ list, tracker }: Pick<One, 'list' | 'tracker'>, id: ItemId): Item | undefined => allItems(list, tracker).find((item) => item.id === id);

export const ITEM_FIELDS: Record<string, (item: Item) => unknown> = {
  title: (item) => item.title,
  sub: (item) => item.subtitle,
  group: (item) => item.group,
  tags: (item) => item.tags,
  // None left is the same as none.
  facts: ({ facts }) => (facts && Object.keys(facts).length > 0 ? facts : undefined),
  details: (item) => item.details,
  at: ({ lat, lng }) => (lat === undefined || lng === undefined ? undefined : [lat, lng]),
};
const marks = (entry: Entry | undefined, field: 'note' | 'sentiment') => ({
  ...(entry?.held?.[field] && { h: entry.held[field] }),
  ...(entry?.copied?.includes(field) && { c: true as const }),
});
const ownCopies = (entry: Entry | undefined) => entry?.copied?.filter((field) => field === 'pictures' || field === 'visits');
const nullIfNone = <T>(list: readonly T[] | undefined) => (list && list.length > 0 ? list : undefined);
const dayOf = (at: string | undefined, instead: number): string => {
  const time = Date.parse(at ?? '');
  return new Date(Number.isNaN(time) ? instead : time).toISOString();
};

export const ENTRY_FIELDS: Record<string, (entry: Entry | undefined) => unknown> = {
  'entry.done': (entry) => (isDone(entry) ? dayOf(entry.doneAt, 0) : undefined),
  'entry.due': (entry) => entry?.due,
  'note.note': (entry) => (entry?.note ? { t: entry.note, ...marks(entry, 'note') } : undefined),
  'own.pics': (entry) => nullIfNone(entry?.pictures),
  'own.offered': (entry) => entry?.pictureOffered,
  'own.boxd': (entry) => entry?.letterboxd,
  'own.cp': (entry) => nullIfNone(ownCopies(entry)),
};

/** The order that is kept for a list: of everything on one that starts again, and otherwise of what is still to do. */
export const orderOf = ({ list, tracker }: Pick<One, 'list' | 'tracker'>): ItemId[] =>
  list.kind === 'checklist' ? listOrder(list, tracker) : tracker.queue;

const aboutOf = ({ list, meta }: One) => ({
  o: meta.origin, ...(meta.fixed !== undefined && { f: meta.fixed }), ...(meta.addedAt && { a: meta.addedAt }), ...(list.sharedWith && { w: list.sharedWith }),
});

export const LIST_FIELDS: Record<string, (one: One) => unknown> = {
  'list.title': ({ list }) => list.title,
  'list.kind': ({ list }) => list.kind,
  'list.form': ({ list }) => list.formId,
  'list.ranked': ({ list }) => list.ranked,
  'list.words': ({ list }) => list.wording,
  'list.target': ({ tracker }) => tracker.target,
  'list.rounds': ({ tracker }) => tracker.rounds,
  // Whose a group's list is, is not one member's to say, nor where it came from.
  'list.see': ({ meta }) => (isGroupList(meta) ? undefined : meta.visibility),
  'me.about': (one) => (isGroupList(one.meta) ? undefined : aboutOf(one)),
  'me.look': ({ tracker }) => tracker.lookBack,
  'me.arch': ({ meta }) => meta.archived || undefined,
  'me.pin': ({ meta }) => meta.sync?.pin,
};

/** A list with nothing on it, to compare a new one with. */
export const nothingOf = (one: One): One => ({
  list: { ...one.list, items: [] },
  tracker: { collectionId: one.list.id, entries: {}, queue: [], ratings: emptyRatings(), customItems: [] },
  meta: one.meta,
});

/** What is different in `now`. With no `was`, everything there is. */
export function changedKeys(was: One | null, now: One): Set<Key> {
  const keys = new Set<Key>();
  const before = was ?? nothingOf(now);
  for (const [name, read] of Object.entries(LIST_FIELDS)) {
    if (was ? !same(read(was), read(now)) : read(now) !== undefined) keys.add(`${name}:`);
  }

  // Things.
  const here = new Set<ItemId>();
  /** What was on one that was taken off went from the account with it. So all of one that is new is sent, though it is only back. */
  const fresh = new Set<ItemId>();
  const { list, tracker } = now;
  if (before.list.items !== list.items || before.tracker.customItems !== tracker.customItems) {
    const old = new Map(allItems(before.list, before.tracker).map((item) => [item.id, item]));
    for (const item of allItems(list, tracker)) {
      here.add(item.id);
      const from = old.get(item.id);
      if (!from) {
        keys.add(keyOf('item', 'new', item.id));
        fresh.add(item.id);
      } else if (from !== item) {
        for (const [field, read] of Object.entries(ITEM_FIELDS)) if (!same(read(from), read(item))) keys.add(keyOf('item', field, item.id));
        // A second line that was looked up goes with the word for it in `looked`. By itself this would take off what somebody wrote elsewhere.
        if (item.subtitle === undefined && lookedUp(from.facts).has('subtitle') && !lookedUp(item.facts).has('subtitle')) keys.delete(keyOf('item', 'sub', item.id));
      }
    }
    for (const id of old.keys()) if (!here.has(id)) keys.add(keyOf('item', 'gone', id));
  } else for (const item of allItems(list, tracker)) here.add(item.id);

  // What was done, written and rated.
  if (fresh.size > 0 || before.tracker.entries !== tracker.entries) {
    for (const id of new Set([...Object.keys(before.tracker.entries), ...Object.keys(tracker.entries)])) {
      const old = fresh.has(id) ? undefined : before.tracker.entries[id];
      if (here.has(id) && old !== tracker.entries[id]) entryKeys(id, old, tracker.entries[id], keys);
    }
  }
  if (fresh.size > 0 || before.tracker.ratings !== tracker.ratings) {
    for (const band of BANDS) {
      for (const id of movedIn(before.tracker.ratings[band].filter((id) => !fresh.has(id)), tracker.ratings[band])) if (here.has(id)) keys.add(keyOf('rated', 'rated', id));
    }
  }

  // Order, and what was chosen.
  if (before.tracker.queue !== tracker.queue || before.tracker.order !== tracker.order || before.list.kind !== list.kind) {
    // What is new goes to the end by itself, in the order it was added.
    const old = was ? orderOf(was) : allItems(list, tracker).map(({ id }) => id);
    for (const id of movedIn(old, orderOf(now))) if (here.has(id)) keys.add(keyOf('entry', 'pos', id));
  }
  if (fresh.size > 0 || before.tracker.shortlist !== tracker.shortlist) {
    const old = new Set(before.tracker.shortlist?.filter((id) => !fresh.has(id)));
    const chosen = new Set(tracker.shortlist);
    for (const id of new Set([...old, ...chosen])) {
      // One that is done has left it by itself.
      if (old.has(id) !== chosen.has(id) && here.has(id) && !isDone(tracker.entries[id])) keys.add(keyOf('entry', 'short', id));
    }
  }
  if (before.tracker.shortlistedAt !== tracker.shortlistedAt) {
    const [old, dates] = [before.tracker.shortlistedAt ?? {}, tracker.shortlistedAt ?? {}];
    for (const id of new Set([...Object.keys(old), ...Object.keys(dates)])) if (old[id] !== dates[id] && here.has(id)) keys.add(keyOf('own', 'at', id));
  }
  return keys;
}

function entryKeys(id: ItemId, was: Entry | undefined, now: Entry | undefined, keys: Set<Key>): void {
  if (isExample(was) !== isExample(now)) keys.add(keyOf('own', 'ex', id));
  // Somebody else's doing that they have made their own.
  if (was?.from === 'shared' && isDone(now) && !now.from) keys.add(keyOf('own', 'mine', id));
  const [before, after] = [theirs(was), theirs(now)];
  for (const [name, read] of Object.entries(ENTRY_FIELDS)) if (!same(read(before), read(after))) keys.add(`${name}:${id}`);
  // A rating goes with its tick, there as here.
  if (isDone(after) && (before?.sentiment !== after.sentiment || !same(marks(before, 'sentiment'), marks(after, 'sentiment')))) keys.add(keyOf('rated', 'rated', id));
  if (before?.visits === after?.visits) return;
  const old = new Map(before?.visits?.map((visit) => [visit.id, visit]));
  for (const visit of after?.visits ?? []) {
    const from = old.get(visit.id);
    const at = `${id}/${visit.id}`;
    if (!from) keys.add(keyOf('visit', 'new', at));
    else {
      if (from.at !== visit.at) keys.add(keyOf('visit', 'at', at));
      if (from.note !== visit.note) keys.add(keyOf('visit', 'note', at));
    }
    if (!same(from?.picture, visit.picture)) keys.add(keyOf('own', 'pic', at));
    old.delete(visit.id);
  }
  for (const gone of old.keys()) keys.add(keyOf('visit', 'gone', `${id}/${gone}`));
}

// --- Sending ------------------------------------------------------------------------------

/** The order they are sent in: a thing before what is said about it, and who may see the list once it is all there. */
const TURNS: Kind[] = ['list', 'me', 'item', 'own', 'entry', 'rated', 'note', 'visit'];

/** What to send for these keys. A key about something that is no longer here is left out. */
export function changesFor(one: One, dirty: Readonly<Record<Key, number>>, keys: Iterable<Key>): Change[] {
  const { list, tracker } = one;
  const items = new Map(allItems(list, tracker).map((item) => [item.id, item]));
  const custom = new Set(tracker.customItems.map(({ id }) => id));
  const made = new Map<string, Change>();
  const places: { at: number; change: Change }[] = [];
  const last: Change[] = [];
  const add = (k: Kind, i: string, s: number, f: Change['f']) => {
    const name = `${k}:${i}:${s}`;
    const known = made.get(name);
    if (known) Object.assign(known.f, f);
    else made.set(name, { k, i, s, f });
  };
  let order: Map<ItemId, number> | null = null;
  const after = (ids: readonly ItemId[], at: number) => ({ a: at > 0 ? ids[at - 1] : null });

  for (const key of keys) {
    const { kind, field, id, item: itemId } = partsOf(key);
    const s = dirty[key] ?? 0;
    if (kind === 'list' || kind === 'me') {
      const value = LIST_FIELDS[`${kind}.${field}`]?.(one) ?? null;
      if (field !== 'see') add(kind, '', s, { [field]: value });
      else if (value === 'private') made.set(key, { k: 'list', i: '', s, f: { see: value } });
      else if (value !== null) last.push({ k: 'list', i: '', s, f: { see: value } });
      continue;
    }
    if (kind === 'item' && field === 'gone') {
      if (!items.has(id)) add('item', id, s, { gone: true });
      continue;
    }
    const item = items.get(itemId);
    if (!item) continue;
    const entry = tracker.entries[itemId];
    if (kind === 'item') {
      const value = (name: string) => ITEM_FIELDS[name]!(item) ?? null;
      if (field === 'new') {
        const all = Object.fromEntries(Object.keys(ITEM_FIELDS).flatMap((name) => (value(name) === null ? [] : [[name, value(name)]])));
        add('item', id, s, { ...all, new: true, custom: custom.has(id) });
      // What is known of a thing is known of it by the name it has here.
      } else if (field === 'facts' || field === 'sub') add('item', id, s, { [field]: value(field), for: item.title, ...(field === 'sub' && lookedUp(item.facts).has('subtitle') && { looked: true }) });
      else add('item', id, s, { [field]: value(field) });
    } else if (field === 'pos') {
      order ??= new Map(orderOf(one).map((one, at) => [one, at]));
      const at = order.get(id);
      if (at !== undefined) places.push({ at, change: { k: 'entry', i: id, s, f: { pos: after([...order.keys()], at) } } });
    } else if (kind === 'rated') {
      const band = BANDS.find((one) => tracker.ratings[one].includes(id));
      const at = band ? tracker.ratings[band].indexOf(id) : 0;
      places.push({ at: 1e6 + at, change: { k: 'rated', i: id, s, f: { rated: band && isDone(entry) ? { s: band, ...after(tracker.ratings[band], at), ...marks(theirs(entry), 'sentiment') } : null } } });
    } else if (kind === 'visit' || field === 'pic') {
      const visit = theirs(entry)?.visits?.find((one) => `${itemId}/${one.id}` === id);
      if (field === 'gone') {
        if (!visit) add('visit', id, s, { gone: true });
      } else if (!visit) continue;
      else if (field === 'pic') add('own', id, s, { pic: visit.picture ?? null });
      else {
        add('visit', id, s, {
          ...(field === 'new' && { new: true }),
          ...(field !== 'note' && { at: dayOf(visit.at, s) }),
          ...(field !== 'at' && { note: visit.note ?? null }),
        });
      }
    } else if (field === 'ex') add('own', id, s, { ex: isExample(entry) });
    else if (field === 'mine') add('own', id, s, { mine: isDone(entry) && !entry.from ? true : null });
    else if (kind === 'own' && field === 'at') add('own', id, s, { at: tracker.shortlistedAt?.[id] ?? null });
    else if (field === 'short') add('entry', id, s, { short: tracker.shortlist?.includes(id) ?? false });
    else if (field === 'done') add('entry', id, s, { done: isDone(theirs(entry)) ? dayOf(entry!.doneAt, s) : null });
    else add(kind, id, s, { [field]: ENTRY_FIELDS[`${kind}.${field}`]?.(theirs(entry)) ?? (kind === 'note' ? { t: null } : null) });
  }
  const all = [...made.values(), ...places.sort((a, b) => a.at - b.at).map(({ change }) => change)];
  const turn = new Map(TURNS.map((kind, at) => [kind, at]));
  // What was looked up goes after the name it was looked up for.
  const late = ({ k, s }: Change) => (k === 'item' && s < 0 ? 0.5 : 0);
  return [...all.sort((a, b) => turn.get(a.k)! + late(a) - turn.get(b.k)! - late(b)), ...last];
}

// --- Fetching -----------------------------------------------------------------------------

export interface Around {
  /** The list as it comes with the app, if it is one of the examples. */
  shipped?: { list: Collection; tracker: Tracker };
  /** When they joined the group whose list it is. */
  joined?: string;
  /** What the list of that `trackers` row is called here. */
  nameOf: (tracker: string) => string | undefined;
}

/** `one` as the server has it, with what is in `dirty` left as it is here. */
export function putTogether(one: One, reply: Reply, dirty: ReadonlySet<Key>, { shipped, joined, nameOf }: Around): One {
  const full = reply.full === true;
  const has = (kind: Kind, field: string, id = '') => dirty.has(keyOf(kind, field, id));

  // The list itself.
  let list = one.list;
  let meta: Meta = one.meta;
  let tracker = one.tracker;
  const { l, m } = reply;
  if (l) {
    const pick = <T>(field: string, now: T, then: T) => (has('list', field) ? then : now);
    list = {
      ...list,
      title: pick('title', meta.origin === 'sample' ? sampleTitle(list.id, l.title) : l.title, list.title),
      kind: pick('kind', l.kind as Collection['kind'], list.kind),
      formId: pick('form', l.form as Collection['formId'], list.formId),
      ranked: pick('ranked', l.ranked, list.ranked),
      wording: pick('words', same(l.words, list.wording) ? list.wording : l.words, list.wording),
    };
    tracker = withOptional(tracker, {
      target: pick('target', l.target ?? undefined, tracker.target),
      rounds: pick('rounds', l.rounds ?? undefined, tracker.rounds),
    });
    if (!isGroupList(meta)) meta = { ...meta, visibility: pick('see', l.see, meta.visibility) };
  }
  if (m || full) {
    if (!has('me', 'look')) tracker = withOptional(tracker, { lookBack: m?.look ?? undefined });
    if (!has('me', 'arch')) meta = { ...meta, archived: m?.arch === true };
    if (!has('me', 'pin') && meta.sync) meta = { ...meta, sync: withOptional(meta.sync, { pin: m?.pin }) };
    if (!has('me', 'about') && m?.about) {
      const { o, f, a, w } = m.about;
      meta = withOptional({ ...meta, origin: o ?? meta.origin }, { fixed: f, addedAt: a });
      list = withOptional(list, { sharedWith: w });
    }
  }

  // What is on it.
  const known = new Map(allItems(one.list, one.tracker).map((item) => [item.id, item]));
  const came = new Map(shipped?.list.items.map((item) => [item.id, item]));
  const typed = new Set(one.tracker.customItems.map(({ id }) => id));
  let items = known;
  if (full || reply.i || reply.x) {
    items = new Map(full
      ? [...[...came].map(([id, item]) => [id, known.get(id) ?? item] as const).filter(([id]) => !has('item', 'gone', id)), ...[...known].filter(([id]) => has('item', 'new', id))]
      : known);
    for (const id of reply.x ?? []) if (!has('item', 'new', id)) items.delete(id);
    // What they took off a list of their own, on whichever device, is not put back on it from a group's.
    if (reply.x && !isGroupList(meta)) meta = { ...meta, tookOff: [...new Set([...(meta.tookOff ?? []), ...reply.x])] };
    for (const row of reply.i ?? []) {
      if (has('item', 'gone', row.id)) continue;
      items.set(row.id, itemOf(row, known.get(row.id), came.get(row.id), dirty));
      if (row.c) typed.add(row.id);
      else typed.delete(row.id);
    }
  }
  let ids = [...items.keys()];
  if (reply.a) {
    const known = new Set(reply.a);
    ids = [...reply.a.filter((id) => items.has(id)), ...ids.filter((id) => !known.has(id))];
  }
  const all = ids.map((id) => items.get(id)!);
  const comes = keepSame(one.list.items, all.filter(({ id }) => !typed.has(id)));
  // The app's own array where nothing on it was changed, by which the store knows that there is nothing to save.
  if (comes !== list.items) list = { ...list, items: shipped ? keepSame(shipped.list.items, comes) : comes };
  const customItems = keepSame(one.tracker.customItems, all.filter(({ id }) => typed.has(id)));

  // What was done, and what was written.
  const entries: Record<ItemId, Entry> = {};
  const { e, n, v, o } = reply;
  const about = new Set<ItemId>(full ? ids : [...Object.keys(e ?? {}), ...Object.keys(n ?? {}), ...[...Object.keys(v ?? {}), ...Object.keys(o ?? {})].map((id) => id.split('/')[0]!)]);
  const visits = groupBy(Object.entries(v ?? {}));
  const kept = groupBy(Object.entries(o ?? {}).filter(([id]) => id.includes('/')));
  const looking = looksBack(list, tracker);
  /** A tick from a group they are not in any more, which somebody else there had made. */
  const notTheirs = (own: Record<string, unknown>): boolean => own.mine !== true && (own.theirs === 'yes' || (own.theirs === 'since' && !looksBack(list)));
  for (const id of ids) {
    const was = one.tracker.entries[id];
    if (!about.has(id)) {
      if (was) entries[id] = was;
      continue;
    }
    const own = o?.[id] ?? (full ? {} : undefined);
    const example = has('own', 'ex', id) || !own ? isExample(was) : own.ex === true;
    if (example) {
      const entry = isExample(was) ? was : shipped?.tracker.entries[id];
      if (entry) entries[id] = entry;
      if (entry && isExample(entry)) continue;
    }
    let entry: Entry = theirs(was) ?? { itemId: id, status: 'todo' };
    const row = e?.[id] ?? (full ? {} : undefined);
    if (row) {
      const { d, by, via, on, at } = row;
      if (!has('entry', 'done', id)) {
        const mine = has('own', 'mine', id) ? isDone(was) && !was.from : row.m === 1;
        const counted = by === 1 || mine || (isGroupList(meta) ? countsForMember({ by: '', at: d ?? '' }, 'me', joined ?? '', looking) : !notTheirs({ theirs: row.th }));
        entry = withOptional({ ...entry, status: d ? 'done' : 'todo' }, {
          doneAt: d, viaGroup: d && via ? nameOf(via) : undefined, from: d && !counted ? 'shared' : undefined, passedOn: d ? entry.passedOn : undefined,
        });
      }
      if (!has('entry', 'due', id)) entry = withOptional(entry, { due: on ? { on, ...(at && { at }) } : undefined });
    } else if (own?.mine === true && entry.from === 'shared') entry = withOptional(entry, { from: undefined });
    else if (own && !isGroupList(meta) && isDone(entry) && !has('own', 'mine', id)) {
      entry = withOptional(entry, { from: notTheirs(own) ? 'shared' : undefined });
    }
    const note = n?.[id] ?? (full ? 0 : undefined);
    if (note !== undefined && !has('note', 'note', id)) {
      entry = marked(withOptional(entry, { note: note ? note.t : undefined }), 'note', note ? note.h : undefined, note !== 0 && note.c === true);
    }
    if (own) {
      const read = (field: string) => own[field] ?? undefined;
      if (!has('own', 'pics', id)) entry = withOptional(entry, { pictures: read('pics') as ItemPicture[] | undefined });
      if (!has('own', 'offered', id)) entry = withOptional(entry, { pictureOffered: read('offered') as true | undefined });
      if (!has('own', 'boxd', id)) entry = withOptional(entry, { letterboxd: read('boxd') as Entry['letterboxd'] });
      if (!has('own', 'cp', id)) {
        const copied = [...(entry.copied ?? []).filter((one) => one === 'note' || one === 'sentiment'), ...((read('cp') as Entry['copied']) ?? [])];
        entry = withOptional(entry, { copied: nullIfNone(copied) as Entry['copied'] });
      }
    }
    const [rows, pictures] = [visits.get(id), kept.get(id)];
    if (full || rows || pictures) entry = withOptional(entry, { visits: visitsOn(id, entry.visits ?? [], rows, pictures, full, dirty) });
    if (isWorthKeeping(entry)) entries[id] = was && same(was, entry) ? was : entry;
  }

  // Its rating, the order, and what was chosen. Nothing that is still to do is rated.
  let { ratings } = one.tracker;
  const { b } = reply;
  if (b || full) {
    const bands = b ?? emptyRatings();
    const mine = new Set([...dirty].flatMap((key) => (key.startsWith('rated.') ? [partsOf(key).id] : [])));
    ratings = emptyRatings();
    for (const band of BANDS) {
      const local = one.tracker.ratings[band];
      const moved = new Set(local.filter((id) => mine.has(id)));
      ratings[band] = placed(bands[band].filter((id) => !mine.has(id)), local, moved);
    }
    for (const [id, entry] of Object.entries(entries)) {
      if (isExample(entry) || mine.has(id)) continue;
      const band = isDone(entry) ? BANDS.find((one) => ratings[one].includes(id)) : undefined;
      const next = marked(withOptional(entry, { sentiment: band }), 'sentiment', band && (b as BandRows | undefined)?.h?.[id], band !== undefined && (b as BandRows | undefined)?.c?.includes(id) === true);
      if (!same(next, entry)) entries[id] = next;
    }
  }
  for (const band of BANDS) {
    if (ratings[band].some((id) => !isDone(entries[id]))) ratings = { ...ratings, [band]: ratings[band].filter((id) => isDone(entries[id])) };
  }
  for (const [id, entry] of Object.entries(entries)) {
    if (entry.status !== 'done' && entry.sentiment) entries[id] = marked(withOptional(entry, { sentiment: undefined }), 'sentiment', undefined, false);
  }

  const mineOrder = orderOf(one);
  let order: ItemId[];
  if (reply.q) {
    const there = new Set(reply.q);
    const moved = new Set(mineOrder.filter((id) => (has('entry', 'pos', id) || !there.has(id)) && items.has(id)));
    order = placed(reply.q.filter((id) => items.has(id)), mineOrder, moved);
  } else order = mineOrder.filter((id) => items.has(id));
  const placedAlready = new Set(order);
  const queue = order.filter((id) => !isDone(entries[id]));
  for (const id of ids) if (!placedAlready.has(id) && !isDone(entries[id])) queue.push(id);

  let chosen = one.tracker.shortlist;
  let dates = one.tracker.shortlistedAt;
  if (chosen || list.kind === 'set') {
    const now = new Set(chosen);
    for (const id of about) {
      const row = e?.[id] ?? (full ? {} : undefined);
      if (!row || has('entry', 'short', id)) continue;
      if (row.s) now.add(id);
      else now.delete(id);
    }
    chosen = keepSame(chosen ?? [], [...now].filter((id) => items.has(id) && !isDone(entries[id])));
  }
  if (o || full) {
    const now = { ...dates };
    for (const id of about) {
      const own = o?.[id] ?? (full ? {} : undefined);
      if (!own || has('own', 'at', id)) continue;
      if (typeof own.at === 'string') now[id] = own.at;
      else delete now[id];
    }
    dates = same(now, dates ?? {}) ? dates : Object.keys(now).length > 0 ? now : undefined;
  }

  const next: Tracker = withOptional({
    ...tracker,
    entries: same(entries, one.tracker.entries) ? one.tracker.entries : entries,
    queue: keepSame(one.tracker.queue, queue),
    ratings: same(ratings, one.tracker.ratings) ? one.tracker.ratings : ratings,
    customItems,
  }, {
    shortlist: chosen, shortlistedAt: dates,
    order: list.kind === 'checklist' && (reply.q || tracker.order) ? keepSame(tracker.order ?? [], order) : tracker.order,
  });
  return { list: same({ ...list, items: 0 }, { ...one.list, items: 0 }) && list.items === one.list.items ? one.list : list, tracker: withShortlist(list, next), meta };
}

/** With these parts set, and without those that are undefined. */
function withOptional<T extends object>(value: T, parts: Partial<T>): T {
  const next = { ...value, ...parts };
  for (const key of Object.keys(parts) as (keyof T)[]) if (next[key] === undefined) delete next[key];
  return next;
}
/** The array that was there, if there is no difference. */
function keepSame<T>(was: T[], now: T[]): T[] {
  return was.length === now.length && was.every((one, at) => one === now[at]) ? was : now;
}
const isWorthKeeping = (entry: Entry): boolean =>
  entry.status === 'done' || Object.entries(entry).some(([key, value]) => key !== 'itemId' && key !== 'status' && value !== undefined);

function marked(entry: Entry, field: 'note' | 'sentiment', held: HeldBack | undefined, copied: boolean): Entry {
  const others = (entry.copied ?? []).filter((one) => one !== field);
  const { [field]: _was, ...rest } = entry.held ?? {};
  const holds = held ? { ...rest, [field]: held } : rest;
  return withOptional(entry, {
    copied: copied ? [...others, field] : nullIfNone(others) as Entry['copied'],
    held: Object.keys(holds).length > 0 ? holds : undefined,
  });
}

function groupBy<T>(rows: [string, T][]): Map<ItemId, Map<string, T>> {
  const groups = new Map<ItemId, Map<string, T>>();
  for (const [id, row] of rows) {
    const at = id.indexOf('/');
    const item = id.slice(0, at);
    if (!groups.has(item)) groups.set(item, new Map());
    groups.get(item)!.set(id.slice(at + 1), row);
  }
  return groups;
}

function visitsOn(
  item: ItemId, was: Visit[], rows: Map<string, Exclude<Reply['v'], undefined>[string]> | undefined,
  pictures: Map<string, Record<string, unknown>> | undefined, full: boolean, dirty: ReadonlySet<Key>,
): Visit[] | undefined {
  const has = (field: string, id: string) => dirty.has(keyOf(field === 'pic' ? 'own' : 'visit', field, `${item}/${id}`));
  const visits = new Map(was.filter(({ id }) => !full || has('new', id) || rows?.has(id)).map((visit) => [visit.id, visit]));
  for (const [id, row] of rows ?? []) {
    if (has('gone', id)) continue;
    const old = visits.get(id);
    if (row === 0) {
      if (!has('new', id)) visits.delete(id);
      continue;
    }
    visits.set(id, withOptional<Visit>({ ...old, id, at: old && (has('at', id) || has('new', id)) ? old.at : row.at }, { note: old && (has('note', id) || has('new', id)) ? old.note : row.note }));
  }
  for (const [id, visit] of visits) {
    const kept = pictures?.get(id) ?? (full ? {} : undefined);
    if (kept && !has('pic', id)) visits.set(id, withOptional(visit, { picture: (kept.pic ?? undefined) as ItemPicture | undefined }));
  }
  if (visits.size === 0) return undefined;
  return [...visits.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || (a.id < b.id ? -1 : 1));
}

function itemOf(row: ItemRow, known: Item | undefined, came: Item | undefined, dirty: ReadonlySet<Key>): Item {
  const isNew = dirty.has(keyOf('item', 'new', row.id)) && known !== undefined;
  // One of the app's own is as the app has it now, apart from what the person has changed.
  const theirs = (field: string) => !came || row.ed?.includes('*') === true || row.ed?.includes(field) === true;
  const value = <T>(field: string, now: T, then: (item: Item) => T): T => {
    if (known && (isNew || dirty.has(keyOf('item', field, row.id)))) return then(known);
    return theirs(field) ? now : then(came!);
  };
  const at = value('at', row.at, (item) => ITEM_FIELDS.at!(item) as [number, number] | undefined);
  const item = withOptional<Item>({ id: row.id, title: value('title', row.title, ({ title }) => title) }, {
    subtitle: value('sub', row.sub, ({ subtitle }) => subtitle),
    group: value('group', row.group, ({ group }) => group),
    tags: value('tags', row.tags, ({ tags }) => tags),
    facts: value('facts', row.facts, ITEM_FIELDS.facts as (item: Item) => Item['facts']),
    details: value('details', row.details as Item['details'], ({ details }) => details),
    lat: at?.[0],
    lng: at?.[1],
  });
  return came && same(came, item) ? came : known && same(known, item) ? known : item;
}

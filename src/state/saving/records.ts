/**
 * One list as text. A value is a JSON array with a line to each record, so that
 * a damaged one can still be read line by line. The first record of a list is
 * its head: everything that does not grow, and where the rest of it is.
 *
 * A small list is its head's value and nothing else. A long one is cut into
 * numbered parts, each well under what Android can read back (see `port.ts`),
 * and a part whose things have not changed is not written again.
 */
import type { Collection, Entry, Item, ItemId, Tracker } from '@/core';

import type { Piece } from './types';

/** Longest value written, in characters. At three bytes each that is 1.2 MB, and Android reads back 2 MB. */
export const MOST_IN_VALUE = 400_000;
/** Lists with no more records than this are kept in one value. */
export const MOST_IN_HEAD = 400;
/** Things to a part. A tick on a long list rewrites the part that it is in. */
const THINGS = 200;
const IDS = 5000;
const IDS_IN_LINE = 500;

const ID_KINDS = ['queue', 'order', 'loved', 'liked', 'meh'] as const;
type IdKind = (typeof ID_KINDS)[number];
export type Kind = 'item' | 'custom' | 'edited' | 'entry' | IdKind;
const isIds = (kind: Kind): kind is IdKind => (ID_KINDS as readonly string[]).includes(kind);
type Line = readonly [kind: Kind | 'head', ...rest: unknown[]];

/** Where part of a list is: `name` is the end of its key. */
export type PartRow = [kind: Kind, name: string, from: number, to: number];

export interface Head {
  v: number;
  id: string;
  meta?: Piece['meta'];
  list?: Omit<Collection, 'items'>;
  sample?: Omit<NonNullable<Piece['sample']>, 'edited'>;
  tracker?: Omit<Tracker, 'entries' | 'queue' | 'ratings' | 'customItems' | 'order'>;
  /** How many of each there are, to tell when some are missing. */
  n: Partial<Record<Kind, number>>;
  parts: PartRow[];
}

/** An entry with the id it is under; anything else as it is. */
type Thing = Item | ItemId | [ItemId, Entry];
type Groups = Partial<Record<Kind, readonly Thing[]>>;

export function groupsOf({ list, sample, tracker }: Piece): Groups {
  return {
    ...(list && { item: list.items }),
    ...(sample?.edited && { edited: sample.edited }),
    ...(tracker && {
      custom: tracker.customItems,
      entry: Object.entries(tracker.entries),
      queue: tracker.queue,
      ...(tracker.order && { order: tracker.order }),
      loved: tracker.ratings.loved,
      liked: tracker.ratings.liked,
      meh: tracker.ratings.meh,
    }),
  };
}

function headOf(id: string, v: number, { meta, list, sample, tracker }: Piece, groups: Groups, parts: PartRow[]): Head {
  const n: Head['n'] = {};
  for (const [kind, things] of Object.entries(groups)) n[kind as Kind] = things.length;
  const head: Head = { v, id, n, parts };
  if (meta) head.meta = meta;
  if (list) {
    const { items: _items, ...rest } = list;
    head.list = rest;
  }
  if (sample) {
    const { edited: _edited, ...rest } = sample;
    head.sample = rest;
  }
  if (tracker) {
    const { entries: _entries, queue: _queue, ratings: _ratings, customItems: _custom, order: _order, ...rest } = tracker;
    head.tracker = rest;
  }
  return head;
}

function linesOf(kind: Kind, things: readonly Thing[]): Line[] {
  if (kind === 'entry') return (things as [ItemId, Entry][]).map(([id, entry]) => [kind, id, entry]);
  if (!isIds(kind)) return things.map((thing) => [kind, thing]);
  const lines: Line[] = [];
  for (let at = 0; at < things.length; at += IDS_IN_LINE) lines.push([kind, things.slice(at, at + IDS_IN_LINE)]);
  return lines;
}

const textOf = (lines: readonly Line[]) => `[\n${lines.map((line) => JSON.stringify(line)).join(',\n')}\n]`;

/** A stretch of a list that is in a part, and what was in it, to see whether it has changed since. */
export interface Slice {
  kind: Kind;
  from: number;
  to: number;
  name: string;
  /** Null when it must be written again whatever is in it now. */
  things: readonly Thing[] | null;
}

const sameThing = (a: Thing, b: Thing) => a === b || (Array.isArray(a) && Array.isArray(b) && a[0] === b[0] && a[1] === b[1]);
const isUnchanged = ({ from, things }: Slice, now: readonly Thing[]) =>
  things !== null && things.every((thing, at) => now[from + at] !== undefined && sameThing(thing, now[from + at]!));

export interface Written {
  head: string;
  /** Parts to write before the head, by the end of their keys. */
  parts: [name: string, text: string][];
  slices: Slice[];
}

/** One list as values to write. `before` is what it was last written as; `nameOf` gives each new part a name never used before. */
export function encode(id: string, version: number, piece: Piece, before: readonly Slice[], nameOf: (at: number) => string): Written {
  const groups = groupsOf(piece);
  const all = Object.entries(groups) as [Kind, readonly Thing[]][];
  const records = all.reduce((sum, [kind, things]) => sum + (isIds(kind) ? Math.ceil(things.length / IDS_IN_LINE) : things.length), 0);
  if (records <= MOST_IN_HEAD) {
    const head = textOf([['head', headOf(id, version, piece, groups, [])], ...all.flatMap(([kind, things]) => linesOf(kind, things))]);
    if (head.length <= MOST_IN_VALUE) return { head, parts: [], slices: [] };
  }

  const parts: Written['parts'] = [];
  const slices: Slice[] = [];
  const put = (kind: Kind, things: readonly Thing[], from: number, to: number) => {
    const part = things.slice(from, to);
    const text = textOf(linesOf(kind, part));
    if (text.length > MOST_IN_VALUE && part.length > 1) {
      const middle = from + Math.ceil(part.length / 2);
      put(kind, things, from, middle);
      put(kind, things, middle, to);
      return;
    }
    const name = nameOf(parts.length);
    parts.push([name, text]);
    slices.push({ kind, from, to, name, things: part });
  };
  for (const [kind, things] of all) {
    const known = before.filter((slice) => slice.kind === kind);
    const step = isIds(kind) ? IDS : THINGS;
    for (let from = 0; from < things.length; from += step) {
      const to = Math.min(from + step, things.length);
      const covering = known.filter((slice) => slice.from >= from && slice.to <= to);
      const covered = covering.reduce((sum, slice) => sum + slice.to - slice.from, 0);
      if (covered === to - from && covering.every((slice) => isUnchanged(slice, things))) slices.push(...covering);
      else put(kind, things, from, to);
    }
  }
  const table = slices.map(({ kind, name, from, to }): PartRow => [kind, name, from, to]);
  return { head: textOf([['head', headOf(id, version, piece, groups, table)]]), parts, slices };
}

// --- Reading ------------------------------------------------------------------

/** The records in a value, and whether all of it could be read. */
export function linesIn(text: string | null): { lines: Line[]; whole: boolean } {
  if (text === null) return { lines: [], whole: false };
  const sound = (line: unknown): line is Line => Array.isArray(line) && typeof line[0] === 'string';
  try {
    const all: unknown = JSON.parse(text);
    if (Array.isArray(all) && all.every(sound)) return { lines: all, whole: true };
  } catch {
    // Read a line at a time instead.
  }
  const lines = text.split('\n').flatMap((line): Line[] => {
    try {
      const one: unknown = JSON.parse(line.replace(/,$/, ''));
      return sound(one) ? [one] : [];
    } catch {
      return [];
    }
  });
  return { lines, whole: false };
}

export function headIn(lines: readonly Line[]): Head | null {
  const [kind, head] = lines[0] ?? [];
  const { n, parts, id } = (head ?? {}) as Partial<Head>;
  return kind === 'head' && typeof id === 'string' && typeof n === 'object' && n !== null && Array.isArray(parts) && parts.every(Array.isArray) ? (head as Head) : null;
}

export interface Read {
  piece: Piece;
  /** The things on it that were found, and how many there should be if that is known. */
  got: number;
  had: number | null;
  /** Nothing is missing. */
  whole: boolean;
  /** What each part holds by id, for the first save after loading. */
  slices: Slice[];
}

const idOf = (thing: unknown): string | null => {
  if (typeof thing === 'string') return thing;
  const id = Array.isArray(thing) ? thing[0] : (thing as { id?: unknown } | null)?.id;
  return typeof id === 'string' ? id : null;
};

/**
 * Put a list together again out of whatever could be read of it. `lines` are the
 * records in the order they belong; if one thing is there twice the later counts.
 * Without a head, what sort of list it was has to come from elsewhere: `known`.
 */
export function decode(id: string, head: Head | null, lines: readonly Line[], known: Piece = {}): Omit<Read, 'slices'> {
  let things: Partial<Record<Kind, unknown[]>> = {};
  for (const [kind, ...rest] of lines) {
    if (kind === 'head') continue;
    const into = (things[kind] ??= []);
    if (!isIds(kind)) into.push(kind === 'entry' ? rest : rest[0]);
    else if (Array.isArray(rest[0])) for (const one of rest[0]) into.push(one);
  }
  const whole = head !== null && Object.entries(head.n).every(([kind, n]) => (things[kind as Kind]?.length ?? 0) === n);
  if (!whole) {
    things = Object.fromEntries(
      Object.entries(things).map(([kind, all]) => {
        const once = new Map(all.map((thing) => [idOf(thing), thing]));
        once.delete(null);
        return [kind, [...once.values()]];
      }),
    );
  }
  const list = <T>(kind: Kind) => (things[kind] ?? []) as T[];
  const has = (kind: Kind) => things[kind] !== undefined;
  const piece: Piece = {};
  const meta = head?.meta ?? known.meta;
  if (meta) piece.meta = meta;
  const kept = head ? head.list : known.list;
  if (kept) piece.list = { ...kept, items: head || has('item') ? list<Item>('item') : (known.list?.items ?? []) };
  if (head?.sample || has('edited')) piece.sample = { ...head?.sample, ...(has('edited') && { edited: list<Item>('edited') }) };
  if (head ? head.tracker : has('custom') || has('entry')) {
    piece.tracker = {
      ...(head?.tracker ?? { collectionId: id }),
      entries: Object.fromEntries(list<[ItemId, Entry]>('entry')),
      queue: list('queue'),
      ratings: { loved: list('loved'), liked: list('liked'), meh: list('meh') },
      customItems: list('custom'),
      ...((head ? head.n.order !== undefined : has('order')) && { order: list<ItemId>('order') }),
    };
  }
  // Things rather than records: an entry is about a thing already counted, unless the list came with the app.
  const count = (of: (kind: Kind) => number) => of('item') + of('custom') || of('entry');
  return {
    piece,
    got: count((kind) => things[kind]?.length ?? 0),
    had: head ? count((kind) => head.n[kind] ?? 0) : null,
    whole,
  };
}

/** What a part held when it was read, by id only: see `settle`. */
export const sliceOf = ([kind, name, from, to]: PartRow, lines: readonly Line[]): Slice => ({
  kind, name, from, to,
  things: lines.flatMap(([, ...rest]) => (isIds(kind) ? (rest[0] as Thing[]) : kind === 'entry' ? [rest[0] as ItemId] : [idOf(rest[0]) ?? ''])),
});

/**
 * After loading, the things in memory are new copies of what was read. If the
 * same ids are in the same places a part still says what is in memory, and it is
 * known from now on by the things themselves.
 */
export function settle(slices: readonly Slice[], piece: Piece): Slice[] {
  const groups = groupsOf(piece);
  return slices.map((slice) => {
    const now = (groups[slice.kind] ?? []).slice(slice.from, slice.to);
    const same = slice.things?.length === now.length && now.every((thing, at) => idOf(thing) === slice.things![at]);
    return { ...slice, things: same ? now : null };
  });
}

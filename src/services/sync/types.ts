/** What keeping the lists in step with the account is made of. docs/syncing.md says how it works. */
import type { Collection, CollectionId, ItemId, Tracker, Visibility } from '@/core';

/**
 * One part of one thing on a list, by name: "entry.done:paddington-2". `kind.field:id`;
 * the id is '' for the list itself, and "item/visit" for a visit.
 */
export type Key = string;

/** What is known of a list that is in the account. Kept with the list, so the two are saved as one. */
export interface Synced {
  /** Its `trackers` row. */
  id: string;
  /** Which change on the server this device has had. 0: all of it is to be fetched. */
  at: number;
  /** What has been changed here and not sent, and when, in milliseconds by the server's clock. Below nothing: a copy that filled a blank. */
  dirty: Record<Key, number>;
  /** What the server would not take, as it was at that moment, and why. Not sent again until it is changed. */
  refused?: Record<Key, { s: number; why: string }>;
  /** When it was pinned. */
  pin?: number;
  /** On a group's list: whether it counted as one to look back on when its ticks were fetched. */
  back?: boolean;
}

/** `ListMeta` of the list store, as much as is read here. */
export interface Meta {
  origin: 'sample' | 'own' | 'community';
  visibility: Visibility;
  groupId?: string;
  originId?: CollectionId;
  personalId?: CollectionId | null;
  tookOff?: readonly ItemId[];
  archived: boolean;
  fixed?: boolean;
  addedAt?: string;
  sync?: Synced;
}

export interface Lists {
  trackers: Record<CollectionId, Tracker>;
  lists: Record<CollectionId, Collection>;
  meta: Record<CollectionId, Meta>;
  order: CollectionId[];
}

/** One list with all that is known of it. */
export interface One {
  list: Collection;
  tracker: Tracker;
  meta: Meta;
}

// --- What is sent and fetched (supabase/migrations/0019) -------------------------------

export type Kind = 'list' | 'me' | 'item' | 'own' | 'entry' | 'rated' | 'note' | 'visit';

export interface Change {
  k: Kind;
  i: string;
  s: number;
  f: Record<string, unknown>;
}

export interface ItemRow {
  id: ItemId;
  title: string;
  sub?: string;
  group?: string;
  tags?: string[];
  facts?: Record<string, string | number>;
  details?: unknown;
  at?: [number, number];
  /** Typed in by somebody. */
  c?: 1;
  /** On one of the app's own lists: which parts the person has changed. '*' for all. */
  ed?: string[];
}
export interface EntryRow {
  d?: string;
  by?: 1;
  via?: string;
  on?: string;
  at?: string;
  s?: 1;
  /** They have made it their own, and what the account keeps of whose doing it was (`sync_whose`). */
  m?: 1;
  th?: string;
}
export type NoteRow = { t: string; h?: 'unasked' | 'kept'; c?: true } | 0;
export type VisitRow = { at: string; note?: string } | 0;
export interface BandRows {
  loved: ItemId[];
  liked: ItemId[];
  meh: ItemId[];
  h?: Record<ItemId, 'unasked' | 'kept'>;
  c?: ItemId[];
}

/** The answer of `sync_list`: only what has changed. */
export interface Reply {
  to: number;
  /** All of the list, and not only what has changed. */
  full?: boolean;
  now: number;
  /** The list is not theirs, or not there. */
  off?: true;
  no?: { k: Kind; i: string; f?: string[]; why: string }[];
  l?: { title: string; kind: string; form: string; ranked: boolean; words: Collection['wording']; target: Tracker['target'] | null; rounds: Tracker['rounds'] | null; see: Visibility };
  m?: { look: boolean | null; arch?: boolean; pin?: number; about?: { o?: Meta['origin']; f?: boolean; a?: string; w?: string } };
  i?: ItemRow[];
  /** Taken off. */
  x?: ItemId[];
  /** Everything on it, in the order it was added. */
  a?: ItemId[];
  /** The same in the order it is to be done in. */
  q?: ItemId[];
  e?: Record<ItemId, EntryRow>;
  n?: Record<ItemId, NoteRow>;
  v?: Record<string, VisitRow>;
  o?: Record<string, Record<string, unknown>>;
  b?: BandRows;
}

export interface ShelfRow {
  /** What it is called on the person's devices. */
  id: CollectionId;
  t: string;
  /** The group whose list it is. */
  g?: string;
  /** The group's list this was kept from. */
  k?: string;
  /** Which of the app's ready-made lists it is. */
  m?: string;
  /** What every copy of the same list has in common, and whether it is this one that began it. */
  o: string;
  first?: true;
  /** When they joined the group. */
  j?: string;
  /** Their own list that a group's is linked to, or that they keep the two apart. */
  l?: string;
  apart?: true;
}
export interface Shelf {
  lists: ShelfRow[];
  gone: Record<CollectionId, number>;
  home: { s: number; ids: CollectionId[] } | null;
}
export interface Look {
  now: number;
  seen: string;
  new: string[];
  odd: string[];
  shelf?: Shelf;
}

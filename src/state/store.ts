/**
 * Every list on this device: what is on it (collections), how far along it is
 * (trackers), and where it sits (home-screen order, archived, who can see it).
 *
 * This is the one place that will change when a real backend arrives: screens
 * and forms only use the hooks in `useList.ts` and the actions below, never
 * storage directly.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { plain } from '@/services/lookup/match';
import {
  addItem as addItemTo,
  allItems,
  addVisit as addVisitTo,
  allPassedOn,
  answerOlder,
  applyRating,
  asExample,
  CAPS,
  claim,
  clearDue as clearDueIn,
  clearRating,
  cleanDetails,
  cleanLine,
  cleanRecipe,
  clearTarget as clearTargetIn,
  createTracker,
  doNext,
  editCustomItem,
  editVisit as editVisitIn,
  follow,
  hasLink,
  hasLinkInSmallPrint,
  hasShortlist,
  holdBack,
  isGroupList,
  isOpenToOthers,
  letBeTold,
  letGo,
  link,
  listOrder,
  markCopies,
  markUntouched,
  normaliseParagraphs,
  overfullItem,
  overfullList,
  originOf,
  personalCopy,
  personalCopyOf,
  personalOf,
  positionOf,
  reconcile,
  release,
  removeCustomItem,
  removeVisit as removeVisitFrom,
  reorder as reorderQueue,
  setDoneAt as setDoneAtIn,
  setDue as setDueIn,
  setNote as setNoteIn,
  setPictureOffered,
  setPictures as setPicturesIn,
  setTarget as setTargetIn,
  setWhoSees,
  shortlist as shortlistIn,
  startAgain as startAgainIn,
  tickedByAnother,
  tickOn,
  untickOn,
  unshortlist as unshortlistIn,
  withoutList,
  withoutPictures,
  withShortlist,
  withShortlistDates,
  type AlsoTicked,
  type Arrived,
  type CalendarDate,
  type Collection,
  type CollectionId,
  type Comparison,
  type Due,
  type FormId,
  type Item,
  type ItemId,
  type ItemPicture,
  type ListKind,
  type OneList,
  type RecipeDetails,
  type ShoppingLine,
  type Telling,
  type Tracker,
  type TrackerSeed,
  type Visibility,
  type Visit,
  type Wording,
} from '@/core';
import { admit, sendBack } from '@/core/import/admit';
import type { Arrival } from '@/core/import/build';
import type { Film } from '@/core/letterboxd/film';
import { mergeFilms, type Fate } from '@/core/letterboxd/merge';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { beforeGoing, clock, neverAdded, noteDeletion, noticed } from '@/services/sync/record';
import type { Synced } from '@/services/sync/types';

import { eraseSaved, INDEX_KEY, listStorage, mayAdd, tooMuch, type IndexRow, type Piece, type SampleChange, type Saved } from './saving';
import { useSettings } from './settings';

/** Bump when the saved shape changes, and teach `migrate` the step. */
export const STORAGE_VERSION = 6;

/** Longest text kept, in characters. Anything over is cut off, not refused. */
export const TEXT_LIMITS = {
  listTitle: 60,
  itemTitle: 120,
  note: 2000,
  word: 20,
  subtitle: 120,
  group: 60,
  tag: 30,
  /** Any other short text a list carries: a fact, or who it is kept with. */
  other: 120,
} as const;
/** Most tags kept on one item. */
export const MOST_TAGS = 12;

/**
 * Look something up by an id that may have come from a link. A plain `record[id]`
 * also finds what every object has, so "constructor" would pass for a list.
 */
export function own<T>(record: Readonly<Record<string, T>>, id: string | undefined): T | undefined {
  return id !== undefined && Object.hasOwn(record, id) ? record[id] : undefined;
}

/**
 * The sample lists only, as they ship.
 * @deprecated Lists are state now (the user can create, rename, restyle and
 * delete them). Use `useCollections()` from `./useList`, or `getCollection`.
 */
export const collections: readonly Collection[] = sampleCollections;

/** What this device knows about a list beyond its contents and progress. */
export interface ListMeta {
  /** Where it came from: shipped with the app, made here, or saved from the community. */
  origin: 'sample' | 'own' | 'community';
  visibility: Visibility;
  /** Set exactly when `visibility` is "group": the list is then that group's, and not one person's. */
  groupId?: string;
  /** The list it was made from, when that is another: how a group's list and a person's own are known to be of the same things. */
  originId?: CollectionId;
  /** On a group's list, the person's own list it is linked to. Null once they have chosen to keep the two apart. See `core/social/groupLists.ts`. */
  personalId?: CollectionId | null;
  /** On a list of their own, what they have taken off it: no group's list puts one of these back. */
  tookOff?: readonly ItemId[];
  archived: boolean;
  /**
   * A ready-made set (Football teams, every Tube station): its items stay as they came,
   * so that people ticking it off are ticking the same things. Decided when the
   * list arrives and undone only by `makeOwn`, not by what kind it is called later.
   */
  fixed?: boolean;
  /** ISO 8601. Missing on sample lists, which were never added by anyone. */
  addedAt?: string;
  /** Once it is in the person's account: which it is there, and what has not been sent yet. Only for `src/services/sync`. */
  sync?: Synced;
}

/** Details of an item that its owner can change. `undefined` removes one. */
export type ItemDetails = Partial<Pick<Item, 'subtitle' | 'group' | 'tags'>>;
/** What a lookup knows of a thing. */
export type LookedUp = Partial<Pick<Item, 'subtitle' | 'facts'>>;

/** What sort of list it is, whether order matters, and the words it uses. */
export type ListDetails = Partial<Pick<Collection, 'kind' | 'ranked' | 'wording'>>;

export interface NewList {
  title: string;
  kind: ListKind;
  formId: FormId;
  ranked: boolean;
  wording: Wording;
  /** Titles, or items without ids. Blank titles are skipped. */
  items?: readonly (string | Omit<Item, 'id'>)[];
  /** `groups` unless it is said. Friends and everyone are for `showNewList` and `groupActions.setVisibility`, which check. */
  visibility?: 'private' | 'groups';
}

interface Lists {
  trackers: Record<CollectionId, Tracker>;
  lists: Record<CollectionId, Collection>;
  meta: Record<CollectionId, ListMeta>;
  /** Every list id, archived ones included, in home-screen order. */
  order: CollectionId[];
}

interface StoreState extends Lists {
  /** False until saved state has been read from the device. */
  hydrated: boolean;

  // --- Items ---------------------------------------------------------------
  /**
   * On a group's list this ticks the person's own list too, if the two are linked, and
   * says so: take it off there with `untick(also.listId, also.itemId)`, and it stays
   * off. `how` is for ticks that were not pressed here.
   */
  tick(collectionId: CollectionId, itemId: ItemId, at?: Date, how?: Arrived): AlsoTicked | null;
  untick(collectionId: CollectionId, itemId: ItemId, how?: Arrived): void;
  setDoneAt(collectionId: CollectionId, itemId: ItemId, at: Date): void;
  setNote(collectionId: CollectionId, itemId: ItemId, note: string): void;
  /**
   * Give an item its picture (one for now), or none. Pictures that nothing has
   * any more are deleted from the device by `watchPictures`.
   */
  setPictures(collectionId: CollectionId, itemId: ItemId, pictures: readonly ItemPicture[]): void;
  /**
   * Write down another time a done thing was gone back to; returns its id, or
   * null if it is not done, has as many as it can hold, or the device is full.
   */
  addVisit(collectionId: CollectionId, itemId: ItemId, visit: Omit<Visit, 'id'>): string | null;
  /** Change a visit's day, comment or picture. `undefined` takes a comment or picture off. */
  editVisit(collectionId: CollectionId, itemId: ItemId, visitId: string, change: Partial<Omit<Visit, 'id'>>): void;
  removeVisit(collectionId: CollectionId, itemId: ItemId, visitId: string): void;
  /** Take the picture off everything on every list. */
  removeAllPictures(): void;
  /** A picture was suggested when it was ticked: never again for this one. */
  pictureOffered(collectionId: CollectionId, itemId: ItemId): void;
  /** Store the result of a "how was it?" + head-to-head run. */
  rate(collectionId: CollectionId, comparison: Comparison): void;
  unrate(collectionId: CollectionId, itemId: ItemId): void;
  /** To the top of the queue, and onto the shortlist of a ready-made set. */
  makeNext(collectionId: CollectionId, itemId: ItemId): void;
  /** Choose something on a ready-made set. Does nothing on other lists: see `hasShortlist`. */
  shortlist(collectionId: CollectionId, itemId: ItemId): void;
  unshortlist(collectionId: CollectionId, itemId: ItemId): void;
  /** Apply a dragged order (may be a filtered subset of the queue). */
  reorder(collectionId: CollectionId, order: ItemId[]): void;
  /** Add a typed-in item; returns its id, or null if the title is blank or the device is full. */
  addItem(collectionId: CollectionId, title: string): ItemId | null;
  /**
   * Add things read from a spreadsheet, with whatever it says about them, as one
   * change. Returns their ids. Wrap it in `bring` (`src/ui/import`) so that old
   * history is counted without a ceremony for each. `what` it is called if there
   * is no room for it.
   */
  addMany(collectionId: CollectionId, arrivals: readonly Arrival[], what?: string): ItemId[];
  /** Take the same things off again. */
  removeMany(collectionId: CollectionId, itemIds: readonly ItemId[]): void;
  /**
   * Bring films from Letterboxd onto a list, new ones and changes to old ones, as
   * one change. The films must have been read by `src/core/letterboxd`, which cleans
   * every word. Says what became of each. Wrap it in `bringFilms` (`src/ui/letterboxd`).
   */
  addFilms(collectionId: CollectionId, films: readonly Film[], whole: boolean): Fate[];
  /** Put a list back exactly as it was before one change, given what it was. */
  putBack(collection: Collection, tracker: Tracker): void;
  /** Remove an item. Does nothing where `canEditItem` is false. */
  removeItem(collectionId: CollectionId, itemId: ItemId): void;
  /** Does nothing for a blank title or where `canEditItem` is false. */
  renameItem(collectionId: CollectionId, itemId: ItemId, title: string): void;
  /** Change only the details given. Does nothing where `canEditItem` is false. */
  setItemDetails(collectionId: CollectionId, itemId: ItemId, details: ItemDetails): void;
  /**
   * Add what was looked up, only where the item says nothing, and return what was
   * put on. With `off`, take exactly that off again (what has been changed since
   * stays) and mark a picture as not wanted. Nothing where `canEditItem` is false,
   * or where `asked` is given and the thing has since been renamed. The fact
   * `looked` names what came from a lookup, so that renaming can take it off.
   */
  fillIn(collectionId: CollectionId, itemId: ItemId, found: LookedUp, off?: boolean, asked?: string): LookedUp;
  /**
   * Put an item at a place, or move it, adding `facts` to those it has. Does
   * nothing for a place that is nowhere on earth, or where `canEditItem` is
   * false: a ready-made set's own places are where the set says they are.
   */
  setPlace(
    collectionId: CollectionId,
    itemId: ItemId,
    at: { lat: number; lng: number; facts?: Item['facts'] },
  ): void;
  /**
   * Write down how something is cooked, cleaned and cut to `RECIPE_LIMITS`; null
   * (or nothing but blanks) takes it off. Does nothing where `canEditItem` is false.
   * False only if it was turned away for its size or a web address: a slip says so.
   */
  setRecipe(collectionId: CollectionId, itemId: ItemId, recipe: RecipeDetails | null): boolean;
  /** Add typed-in items with how much of each; returns the ids of those added. */
  addShopping(collectionId: CollectionId, lines: readonly ShoppingLine[]): ItemId[];

  // --- Dates ---------------------------------------------------------------
  /** An impossible date is ignored. */
  setDue(collectionId: CollectionId, itemId: ItemId, due: CalendarDate | Due): void;
  clearDue(collectionId: CollectionId, itemId: ItemId): void;
  /** "Finish this list by". A date already gone is ignored. */
  setTarget(collectionId: CollectionId, finishBy: CalendarDate): void;
  clearTarget(collectionId: CollectionId): void;
  /** Un-tick a `checklist` list and begin its next round. */
  startAgain(collectionId: CollectionId): void;

  // --- Lists ---------------------------------------------------------------
  /** Make a list; returns its id, or null if the title is blank, the device is full or there are too many lists. */
  createList(list: NewList): CollectionId | null;
  /** Blank titles are ignored. */
  renameList(collectionId: CollectionId, title: string): void;
  /** Delete a list and all progress on it, for good. Confirm first. */
  deleteList(collectionId: CollectionId): void;
  /** Choose the style a list is shown in. */
  setForm(collectionId: CollectionId, formId: FormId): void;
  /**
   * Change what sort of list it is, whether order matters, or its words. A
   * blank word keeps the old one. No progress is lost, whatever the change.
   */
  setListDetails(collectionId: CollectionId, change: ListDetails): void;
  /** Whether what is done on it is on the person's calendar and in their Wrapped: see `looksBack`. */
  setLookBack(collectionId: CollectionId, on: boolean): void;
  /**
   * "group" needs a `groupId`; without one nothing changes. It turns the list itself into
   * the group's, which is only for lists shared before 31 December 2026 and the examples:
   * to put one of the person's lists in a group use `groupListActions.add`, which makes the group its own.
   */
  setVisibility(collectionId: CollectionId, visibility: Visibility, groupId?: string): void;
  /**
   * Put a community list on this device; returns its id. Adding one that is
   * already here keeps the progress on it and just takes it out of the archive.
   */
  addList(collection: Collection, seed?: TrackerSeed): CollectionId;
  /**
   * Turn a ready-made set into the person's own list where it stands: every
   * tick, date, rating, note and picture stays, and its items can be changed from now on.
   * It no longer counts as the set, and there is no way back. Confirm first.
   */
  makeOwn(collectionId: CollectionId): void;
  /** Put a group's list on this device, linked to one of the person's own or to none. Does nothing if it is here. */
  addGroupList(collection: Collection, of: { groupId: string; originId: CollectionId; personalId?: CollectionId }): void;
  /** Link a group's list to one of the person's own, or null to keep the two apart from now on. What is ticked on either stays. */
  linkList(groupListId: CollectionId, personalId: CollectionId | null): void;
  /**
   * The person's own copy of a group's list, linked to it, with everything ticked that
   * is ticked there. `original` is the ready-made list it was made from, if it was: the
   * copy is then that list. Null if there are too many lists or no room.
   */
  keepOwnCopy(groupListId: CollectionId, original?: Collection): CollectionId | null;
  /**
   * A group's list goes from here: see `letGo` in `core/social/groupLists.ts`. For the
   * backend to call, which tells the group. Returns the person's own list that has it all, if any.
   */
  letGoOf(groupListId: CollectionId, always: boolean): CollectionId | null;
  /**
   * The person has been asked about notes and ratings from before groups could see them:
   * share them all, or keep them to themselves for good. Only what has not been asked about.
   */
  answerOlderWords(share: boolean): void;
  /** Let the groups that see this list see one note, or one rating, that is being kept from them. */
  tellGroups(collectionId: CollectionId, itemId: ItemId, field: Telling): void;
  /** A copy with the same items and no progress; returns its id. */
  duplicateList(collectionId: CollectionId): CollectionId | null;
  archiveList(collectionId: CollectionId): void;
  unarchiveList(collectionId: CollectionId): void;
  /** Apply a dragged home-screen order (may be only some of the lists). */
  reorderLists(ids: CollectionId[]): void;

  // --- Starting over -------------------------------------------------------
  /**
   * Put the sample lists back as they shipped, deleted ones included. Lists
   * the user made or saved are not touched, nor a sample they made their own.
   */
  resetSample(): void;
  /** Delete everything and go back to a new install (account deletion). Resolves once it is off the device. */
  eraseAll(): Promise<void>;
}

// --- Building state ----------------------------------------------------------

/** Whether a list is a ready-made set when it arrives. See `ListMeta.fixed`. */
const comesFixed = (origin: ListMeta['origin'], { kind }: Pick<Collection, 'kind'>) =>
  origin !== 'own' && kind === 'set';
const sampleMeta = (sample: Collection): ListMeta => ({
  origin: 'sample',
  visibility: 'groups',
  archived: false,
  fixed: comesFixed('sample', sample),
});
const samplesById = new Map(sampleCollections.map((sample) => [sample.id, sample]));

/** A sample list's tracker as it ships: what is done on it is marked as an example. */
const freshSample = (sample: Collection) => asExample(createTracker(sample, sampleSeeds[sample.id]));

function freshLists(): Lists {
  return {
    trackers: Object.fromEntries(
      sampleCollections.map((sample) => [sample.id, freshSample(sample)]),
    ),
    lists: Object.fromEntries(sampleCollections.map((sample) => [sample.id, sample])),
    meta: Object.fromEntries(sampleCollections.map((sample) => [sample.id, sampleMeta(sample)])),
    order: sampleCollections.map((sample) => sample.id),
  };
}

let serial = 0;
/**
 * A new id. Starts with a fixed-length timestamp and then counts up, so ids
 * sort oldest first (the board forms rely on that for typed-in items).
 */
function makeId(prefix: string): string {
  const count = (serial++ % 36 ** 4).toString(36).padStart(4, '0');
  return `${prefix}-${Date.now().toString(36)}-${count}${Math.random().toString(36).slice(2, 5)}`;
}

const cut = (text: string, max: number) => [...text].slice(0, max).join('').trimEnd();

/**
 * One line of text as it is kept: hidden characters and ones that turn text
 * round are taken out, spaces tidied, and the rest cut to length without
 * splitting a symbol. Anything that is not text is blank.
 */
function clean(text: unknown, max: number): string {
  return typeof text === 'string' ? cleanLine(text, max) : '';
}

/** The same for notes, which may run over several lines. */
const cleanNote = (text: string) => cut(normaliseParagraphs(text), TEXT_LIMITS.note);

function cleanTags(tags: unknown): string[] | undefined {
  if (!Array.isArray(tags)) return undefined;
  const kept = new Set(tags.map((tag) => clean(tag, TEXT_LIMITS.tag)).filter(Boolean));
  return kept.size > 0 ? [...kept].slice(0, MOST_TAGS) : undefined;
}

/** Google's name for a place. Cutting one short would make it another place's, or nobody's. */
const PLACE_ID = 300;

function cleanFacts(facts: unknown): Item['facts'] {
  if (!isRecord(facts)) return undefined;
  const cleaned: NonNullable<Item['facts']> = {};
  for (const [key, value] of Object.entries(facts)) {
    if (key === '__proto__') continue;
    if (typeof value === 'number') cleaned[key] = value;
    else if (key === 'placeId') {
      if (typeof value === 'string' && value.length <= PLACE_ID) cleaned[key] = clean(value, PLACE_ID);
    } else if (typeof value === 'string') cleaned[key] = clean(value, TEXT_LIMITS.other);
  }
  return cleaned;
}

/** Every piece of text on an item, cleaned, and where it is. Details left blank, and places nowhere on earth, are dropped. */
function cleanItem<T extends Omit<Item, 'id'>>(item: T): T {
  const { subtitle, group, tags, facts, details, lat, lng, ...rest } = item;
  const cleaned = { ...rest, title: clean(item.title, TEXT_LIMITS.itemTitle) } as T;
  const cleanSubtitle = clean(subtitle, TEXT_LIMITS.subtitle);
  const cleanGroup = clean(group, TEXT_LIMITS.group);
  const cleanedTags = cleanTags(tags);
  const cleanedDetails = cleanDetails(details);
  if (cleanSubtitle) cleaned.subtitle = cleanSubtitle;
  if (cleanGroup) cleaned.group = cleanGroup;
  if (cleanedTags) cleaned.tags = cleanedTags;
  if (cleanedDetails) cleaned.details = cleanedDetails;
  const cleanedFacts = cleanFacts(facts);
  if (cleanedFacts) cleaned.facts = cleanedFacts;
  return Object.assign(cleaned, positionOf({ lat, lng }));
}

/** Greek has two small sigmas, and the database does not choose between them as this does. */
const lower = (text: string) => text.toLowerCase().replace(/ς/g, 'σ');
const sameName = (a: string, b: string) => lower(a) === lower(b) || (plain(a) !== '' && plain(a) === plain(b));

/** Facts with `looked` cut down to the keys kept, or gone. */
function markedAs(facts: NonNullable<Item['facts']>, keep: (key: string) => boolean): NonNullable<Item['facts']> {
  const { looked, ...rest } = facts;
  const left = String(looked ?? '').split(' ').filter((key) => key && keep(key)).join(' ');
  return left ? { ...rest, looked: left } : rest;
}

const PLAIN_WORDS: Wording = { done: 'done', todo: 'to do', noun: 'thing' };

/** A list's own words, cleaned; a blank one falls back to `instead`. */
function cleanWords(words: Partial<Wording> | undefined, instead: Wording = PLAIN_WORDS): Wording {
  const word = (key: keyof Wording) => clean(words?.[key], TEXT_LIMITS.word) || instead[key];
  return { done: word('done'), todo: word('todo'), noun: word('noun') };
}

/** A list from somewhere else, with every piece of text on it cleaned. */
function cleanCollection(list: Collection): Collection {
  const { sharedWith, ...rest } = list;
  const cleanShared = clean(sharedWith, TEXT_LIMITS.other);
  return {
    ...rest,
    ...(cleanShared && { sharedWith: cleanShared }),
    title: clean(list.title, TEXT_LIMITS.listTitle) || 'A list',
    wording: cleanWords(list.wording),
    // An item is kept even if its title comes out blank, so progress still fits.
    items: list.items.map((item) => {
      const cleaned = cleanItem(item);
      return cleaned.title ? cleaned : { ...cleaned, title: 'Untitled' };
    }),
  };
}

// --- Saving and loading --------------------------------------------------------

/** What was done to a sample list's items; items added are on the tracker. */
function itemChanges(sample: Collection, items: readonly Item[]): Pick<SampleChange, 'edited' | 'gone'> {
  if (items === sample.items) return {};
  const shipped = new Set(sample.items);
  const kept = new Set(items.map((item) => item.id));
  const edited = items.filter((item) => !shipped.has(item));
  const gone = sample.items.filter((item) => !kept.has(item.id)).map((item) => item.id);
  return { ...(edited.length > 0 && { edited }), ...(gone.length > 0 && { gone }) };
}

/** The items of a sample list with the person's changes made to them again. */
function withChanges(items: Item[], { edited, gone }: SampleChange): Item[] {
  const now = new Map(
    withSoundDetails(Array.isArray(edited) ? edited : [])
      .filter((item) => isRecord(item) && typeof item.id === 'string' && typeof item.title === 'string')
      .map((item) => [item.id, item]),
  );
  const off = new Set(Array.isArray(gone) ? gone : []);
  if (now.size === 0 && off.size === 0) return items;
  return items.filter((item) => !off.has(item.id)).map((item) => now.get(item.id) ?? item);
}

const sameWords = (a: Wording, b: Wording) =>
  a.done === b.done && a.todo === b.todo && a.noun === b.noun;

/** The same change for as long as the list is the same, which is how `saving` sees that there is nothing to write. */
const sampleChanges = new WeakMap<Collection, SampleChange>();
function changeOf(list: Collection, sample: Collection): SampleChange {
  const known = sampleChanges.get(list);
  if (known) return known;
  const change: SampleChange = itemChanges(sample, list.items);
  if (list.title !== sample.title) change.title = list.title;
  if (list.formId !== sample.formId) change.formId = list.formId;
  if (list.kind !== sample.kind) change.kind = list.kind;
  if (list.ranked !== sample.ranked) change.ranked = list.ranked;
  if (!sameWords(list.wording, sample.wording)) change.wording = list.wording;
  sampleChanges.set(list, change);
  return change;
}

/**
 * What is written to the device, by `saving`. Sample lists are saved as the few
 * things the user changed about them, so improvements to the sample data still arrive.
 */
export function toSaved({ trackers, lists, meta, order }: Lists): Saved {
  const saved: Saved = { trackers, lists: {}, samples: {}, removed: [], meta, order };
  for (const list of Object.values(lists)) {
    const sample = own(meta, list.id)?.origin === 'sample' ? samplesById.get(list.id) : undefined;
    if (!sample) saved.lists[list.id] = list;
    else if (list !== sample) {
      const change = changeOf(list, sample);
      if (Object.keys(change).length > 0) saved.samples[list.id] = change;
    }
  }
  saved.removed = sampleCollections.map((sample) => sample.id).filter((id) => !own(lists, id));
  return saved;
}

/**
 * Bring saved state from an older version up to the current shape.
 *  - 1 → 2: version 1 held only `trackers`, for sample lists that were fixed.
 *    All of it is kept; lists, order and visibility start at their defaults,
 *    and `fromSaved` gives a tracker to any sample list added since.
 *  - 2 → 3: examples are marked. Version 2 did not say which entries came with
 *    a sample list, so those still exactly as they shipped are taken to be.
 *  - 3 → 4: items can have a recipe. An example somebody changed is saved whole,
 *    from before it had one, and would hide the recipe it now ships with, so it
 *    is given that. From version 4 on, one without a recipe had it taken off.
 *  - 4 → 5: ready-made sets have a shortlist. One that came with the app is given
 *    what it now ships with that is still to do; any other starts empty. Whatever
 *    the person typed onto a set themselves is on it either way.
 *  - 5 → 6: groups see the ratings and notes on their members' own lists of the same
 *    things. A list that only its owner saw is for their groups from now on, unless they
 *    had stopped it being linked to one: that stays Private. Whatever was written before
 *    this was promised to nobody, so it is held back until they have been asked.
 */
export function migrate(saved: unknown, version: number): Partial<Saved> {
  if (version >= 6) return isRecord(saved) ? (saved as Partial<Saved>) : {};
  if (version === 5) return forGroups(isRecord(saved) ? (saved as Partial<Saved>) : {});
  return forGroups(withShortlists(toVersion4(saved, version)));
}

function forGroups(saved: Partial<Saved>): Partial<Saved> {
  const meta = Object.fromEntries(records(saved.meta));
  const stopped = new Set(Object.keys(meta).filter((id) => isGroupList(meta[id]) && meta[id].personalId === null).map((id) => originOf(meta, id)));
  const sharing = Object.entries(meta).map(([id, one]): [string, ListMeta] => {
    const { visibility = 'private' } = one;
    return [id, visibility !== 'private' ? one : { ...one, visibility: stopped.has(originOf(meta, id)) ? 'private' : 'groups' }];
  });
  const trackers = Object.fromEntries(records(saved.trackers).map(([id, tracker]) => [id, isTracker(tracker) ? holdBack(tracker) : tracker]));
  for (const [id, { personalId }] of Object.entries(meta)) {
    const group = own(trackers, id);
    const mine = own(trackers, personalId ?? undefined);
    if (group && mine && isTracker(group) && isTracker(mine)) trackers[id] = markCopies(group, mine);
  }
  return {
    ...saved,
    ...(saved.meta && { meta: Object.fromEntries(sharing) }),
    ...(saved.trackers && { trackers }),
  };
}

function withShortlists(saved: Partial<Saved>): Partial<Saved> {
  if (!isRecord(saved.trackers)) return saved;
  const trackers = records(saved.trackers).map(([id, tracker]): [string, Tracker] => {
    const kind = own(saved.samples ?? {}, id)?.kind ?? own(saved.lists ?? {}, id)?.kind ?? samplesById.get(id)?.kind;
    if (!kind || !isTracker(tracker)) return [id, tracker];
    return [id, withShortlist({ kind }, tracker, sampleSeeds[id]?.queueFirst)];
  });
  return { ...saved, trackers: Object.fromEntries(trackers) };
}

function toVersion4(saved: unknown, version: number): Partial<Saved> {
  const state = isRecord(saved) ? saved : {};
  if (version === 4) return state as Partial<Saved>;
  if (version === 3) return withShippedDetails(state as Partial<Saved>);
  const before = state.trackers as Saved['trackers'] | undefined;
  const trackers = before && Object.fromEntries(
    records(before).map(([id, tracker]) => [
      id,
      samplesById.has(id) && isTracker(tracker) ? markUntouched(tracker, sampleSeeds[id]) : tracker,
    ]),
  );
  return version < 2 ? { trackers } : withShippedDetails({ ...(state as Partial<Saved>), trackers });
}

function withShippedDetails(saved: Partial<Saved>): Partial<Saved> {
  if (!isRecord(saved.samples)) return saved;
  const samples = records(saved.samples).map(([id, change]): [string, SampleChange] => {
    if (!Array.isArray(change.edited)) return [id, change];
    const shipped = new Map(samplesById.get(id)?.items.map((item) => [item.id, item.details]));
    const edited = change.edited.map((item) => {
      const details = isRecord(item) && !item.details ? shipped.get(item.id) : undefined;
      return details ? { ...item, details } : item;
    });
    return [id, { ...change, edited }];
  });
  return { ...saved, samples: Object.fromEntries(samples) };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const records = <T>(value: Record<string, T> | undefined): [string, T][] =>
  isRecord(value)
    ? (Object.entries(value) as [string, T][]).filter(
        ([key, one]) => key !== '__proto__' && isRecord(one),
      )
    : [];

function isTracker(value: Tracker): boolean {
  return (
    isRecord(value.entries) &&
    Array.isArray(value.queue) &&
    Array.isArray(value.customItems) &&
    isRecord(value.ratings) &&
    [value.ratings.loved, value.ratings.liked, value.ratings.meh].every(Array.isArray)
  );
}

/** Details as saved, unless they are damaged: screens rely on the shape of them. */
function withSoundDetails<T extends Item>(items: T[]): T[] {
  const sound = (item: T) => {
    if (!isRecord(item) || item.details === undefined) return item;
    const { details, ...rest } = item;
    const cleaned = cleanDetails(details);
    return (cleaned ? { ...rest, details: cleaned } : rest) as T;
  };
  return items.some((item) => isRecord(item) && item.details !== undefined) ? items.map(sound) : items;
}

function isCollection(value: Collection): boolean {
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    Array.isArray(value.items) &&
    isRecord(value.wording)
  );
}

/** What to show of a list whose saved copy cannot be read at all, from what the index says of it. */
function blankOf(id: CollectionId, row: IndexRow | undefined): { title: string; piece: Piece } {
  const sample = samplesById.get(id);
  // An example starts again as it ships; what was read of the ticks goes on it.
  if (sample && (row?.s || !row)) return { title: row?.t ?? sample.title, piece: {} };
  const title = clean(row?.t, TEXT_LIMITS.listTitle) || 'A list';
  const formId = (row?.f as FormId | undefined) ?? 'plain';
  const list: Collection = { id, kind: 'queue', ranked: false, wording: PLAIN_WORDS, items: [], ...sample, title, formId };
  return { title, piece: { list } };
}

/**
 * Saved state → live state. Tolerant on purpose, because a list that cannot be
 * read must not take the others with it: damaged pieces fall back to a fresh
 * copy, ids that lead nowhere are skipped, and progress on a list that no
 * longer exists is kept aside in case the list returns.
 */
function fromSaved(saved: Partial<Saved>): Lists {
  const state = freshLists();
  for (const id of Array.isArray(saved.removed) ? saved.removed : []) {
    if (!samplesById.has(id)) continue;
    delete state.lists[id];
    delete state.trackers[id];
    delete state.meta[id];
  }
  for (const [id, change] of records(saved.samples)) {
    const list = own(state.lists, id);
    if (!list) continue;
    const { edited: _edited, gone: _gone, ...rest } = change;
    state.lists[id] = { ...list, ...rest, items: withChanges(list.items, change) };
  }
  for (const [id, list] of records(saved.lists)) {
    if (!isCollection(list) || list.id !== id) continue;
    state.lists[id] = { ...list, items: withSoundDetails(list.items) };
    state.meta[id] = { origin: 'own', visibility: 'private', archived: false };
    state.trackers[id] = createTracker(list);
  }
  for (const [id, meta] of records(saved.meta)) {
    const known = own(state.meta, id);
    if (!known) continue;
    const next = { ...known, ...meta };
    // Null says that they chose to keep the two apart, so it stays. A link to nothing goes.
    if (next.personalId !== null && own(state.lists, next.personalId) === undefined) delete next.personalId;
    // Saved before sets were marked: a list from the community is judged as it is.
    state.meta[id] = { ...next, fixed: next.fixed ?? comesFixed(next.origin, state.lists[id]) };
  }
  for (const [id, kept] of records(saved.trackers)) {
    if (!isTracker(kept)) continue;
    const tracker = { ...kept, customItems: withSoundDetails(kept.customItems) };
    const list = own(state.lists, id);
    state.trackers[id] = list ? reconcile(list, tracker) : tracker;
  }
  const order = (Array.isArray(saved.order) ? saved.order : []).filter(
    (id, index, all) => own(state.lists, id) && all.indexOf(id) === index,
  );
  const placed = new Set(order);
  state.order = [...order, ...Object.keys(state.lists).filter((id) => !placed.has(id))];
  return state;
}

// --- The store -------------------------------------------------------------------

export const useStore = create<StoreState>()(
  persist(
    (put, get) => {
      /** Whatever a list in an account is changed to is written down with it, to be sent. */
      const set = (change: Partial<StoreState>) => put(noticed(get(), change));

      /**
       * Whether a list may become this, by the rules the shared database keeps
       * (`CAPS`). If not, a slip says so, with what it was that was not kept. A
       * list that nobody else can open may be longer than the database would take,
       * such as every film from Letterboxd: that is looked at when it is shared.
       */
      const mayBecome = (collectionId: CollectionId, what: string, next: OneList, was?: OneList): boolean => {
        const visibility = own(get().meta, collectionId)?.visibility ?? 'private';
        const known = new Set(was && [...was.collection.items, ...was.tracker.customItems]);
        const hasNewLink = () =>
          [...next.collection.items, ...next.tracker.customItems].some((item) => !known.has(item) && hasLinkInSmallPrint(item));
        const large = overfullItem(next, was);
        const why = large ? 'item'
          : !isOpenToOthers(visibility) ? null
          : overfullList(next, was) ?? (visibility === 'public' && hasNewLink() ? 'link' : null);
        if (why) tooMuch({ what: large ? `“${large.title}”` : what, why });
        return !why;
      };

      /** Before making one more list. A group's are counted for the group, where it is shared. */
      const mayMake = (what: string): boolean => {
        const mine = Object.values(get().meta).filter(({ visibility }) => visibility !== 'group').length;
        if (mine < CAPS.lists_each) return true;
        tooMuch({ what, why: 'lists' });
        return false;
      };

      /** False if it was turned away. */
      const update = (
        collectionId: CollectionId,
        change: (tracker: Tracker, collection: Collection) => Tracker,
        /** What was touched, when that may not show: see `claim`. */
        itemId?: ItemId,
        /** For whatever puts writing on the list: what to call it if there is too much. */
        what?: string,
        how?: Arrived,
      ): boolean => {
        const { trackers, lists } = get();
        const tracker = own(trackers, collectionId);
        const collection = own(lists, collectionId);
        if (!tracker || !collection) return true;
        const changed = claim(tracker, change(tracker, collection), itemId);
        if (changed === tracker) return true;
        const next = withShortlistDates(collection, tracker, changed, new Date());
        if (what && !mayBecome(collectionId, what, { collection, tracker: next }, { collection, tracker })) return false;
        setTracker(collection, next, how);
        return true;
      };

      /** One list has changed. A group's list and the person's own of the same things are kept as they should be. */
      const setTracker = (list: Collection, next: Tracker, how?: Arrived) => {
        const { trackers, lists, meta } = get();
        const shelf = { lists: { ...lists, [list.id]: list }, trackers: { ...trackers, [list.id]: next }, meta };
        set({ lists: lists[list.id] === list ? lists : shelf.lists, trackers: follow(shelf, list.id, trackers[list.id], new Date(), how) });
      };

      /** Before things go from a list. What the person wrote about one on a group's list is kept on their own. */
      const seeTo = (collectionId: CollectionId, itemIds: readonly ItemId[], see: typeof beforeGoing = beforeGoing) => {
        const { lists, trackers, meta, order } = get();
        const { trackers: kept, meta: about } = see({ lists, trackers, meta, order }, collectionId, itemIds, clock);
        // Past `set`: what of that is to be sent is written down already.
        if (kept !== trackers || about !== meta) put({ trackers: kept, meta: about as Lists['meta'] });
      };

      const updateList = (collectionId: CollectionId, change: Partial<Collection>) => {
        const { lists } = get();
        const list = own(lists, collectionId);
        if (!list) return;
        set({ lists: { ...lists, [collectionId]: { ...list, ...change } } });
      };

      const updateMeta = (collectionId: CollectionId, change: Partial<ListMeta>) => {
        const { meta } = get();
        const known = own(meta, collectionId);
        if (!known) return;
        set({ meta: { ...meta, [collectionId]: { ...known, ...change } } });
      };

      /** New lists go to the front of the home screen, where they were made. */
      const insert = (list: Collection, tracker: Tracker, origin: ListMeta['origin'], sharing: Partial<ListMeta> = {}) => {
        const { lists, trackers, meta, order } = get();
        const addedAt = new Date().toISOString();
        set({
          lists: { ...lists, [list.id]: list },
          trackers: { ...trackers, [list.id]: tracker },
          meta: {
            ...meta,
            [list.id]: { origin, visibility: 'groups', archived: false, fixed: comesFixed(origin, list), addedAt, ...sharing },
          },
          order: [list.id, ...order.filter((id) => id !== list.id)],
        });
      };

      const editItem = (
        collectionId: CollectionId,
        itemId: ItemId,
        change: Partial<Omit<Item, 'id'>>,
      ): boolean => {
        if (!canEditItem(collectionId, itemId)) return true;
        const list = get().lists[collectionId];
        const tracker = get().trackers[collectionId];
        const item = list.items.find((one) => one.id === itemId);
        if (item) {
          const next = { ...list, items: list.items.map((one) => (one === item ? { ...item, ...change } : one)) };
          if (!mayBecome(collectionId, `“${item.title}”`, { collection: next, tracker }, { collection: list, tracker })) return false;
          updateList(collectionId, { items: next.items });
          return true;
        }
        const added = tracker.customItems.find((one) => one.id === itemId);
        return update(collectionId, (now) => editCustomItem(now, itemId, change), undefined, `“${added?.title}”`);
      };

      const itemNow = (collectionId: CollectionId, itemId: ItemId): Item | undefined => {
        const list = own(get().lists, collectionId);
        const tracker = own(get().trackers, collectionId);
        return list && tracker ? [...list.items, ...tracker.customItems].find(({ id }) => id === itemId) : undefined;
      };

      return {
        ...freshLists(),
        hydrated: false,

        tick: (collectionId, itemId, at = new Date(), how) => {
          const listId = personalOf(get(), collectionId);
          const isTicked = () => listId !== null && own(get().trackers[listId].entries, itemId)?.status === 'done';
          const before = isTicked();
          update(collectionId, (tracker, collection) => {
            const ticked = tickOn(collection, tracker, itemId, at);
            return how?.notMine && ticked !== tracker ? tickedByAnother(ticked, itemId) : ticked;
          }, undefined, undefined, how);
          return listId !== null && !before && isTicked() ? { listId, title: get().lists[listId].title, itemId } : null;
        },
        untick: (collectionId, itemId, how) =>
          update(collectionId, (tracker, collection) => untickOn(collection, tracker, itemId), undefined, undefined, how),
        setDoneAt: (collectionId, itemId, at) =>
          update(collectionId, (tracker) => setDoneAtIn(tracker, itemId, at)),
        setNote: (collectionId, itemId, note) =>
          update(collectionId, (tracker) =>
            setNoteIn(tracker, itemId, cleanNote(note)),
          undefined, 'Your note'),
        setPictures: (collectionId, itemId, pictures) =>
          update(collectionId, (tracker) => setPicturesIn(tracker, itemId, pictures)),
        addVisit: (collectionId, itemId, { at, note, picture }) => {
          const list = own(get().lists, collectionId);
          if (!list || !mayAdd(`Another ${list.wording.noun}`)) return null;
          const id = makeId('visit');
          update(collectionId, (tracker) =>
            addVisitTo(tracker, itemId, { id, at, note: note && cleanNote(note), picture }),
          undefined, `Another ${list.wording.noun}`);
          const entry = own(own(get().trackers, collectionId)?.entries ?? {}, itemId);
          return entry?.visits?.some((visit) => visit.id === id) ? id : null;
        },
        editVisit: (collectionId, itemId, visitId, change) =>
          update(collectionId, (tracker) =>
            editVisitIn(tracker, itemId, visitId, {
              ...change,
              ...(change.note !== undefined && { note: cleanNote(change.note) }),
            }),
          undefined, 'What you wrote'),
        removeVisit: (collectionId, itemId, visitId) =>
          update(collectionId, (tracker) => removeVisitFrom(tracker, itemId, visitId)),
        removeAllPictures: () => set({ trackers: withoutPictures(get().trackers) }),
        pictureOffered: (collectionId, itemId) =>
          update(collectionId, (tracker) => setPictureOffered(tracker, itemId)),
        rate: (collectionId, comparison) =>
          update(collectionId, (tracker) => applyRating(tracker, comparison), comparison.itemId),
        unrate: (collectionId, itemId) =>
          update(collectionId, (tracker) => {
            const entry = own(tracker.entries, itemId);
            if (!entry?.sentiment) return tracker;
            const { sentiment: _removed, ...rest } = entry;
            return {
              ...tracker,
              entries: { ...tracker.entries, [itemId]: rest },
              ratings: clearRating(tracker.ratings, itemId),
            };
          }),
        makeNext: (collectionId, itemId) =>
          update(collectionId, (tracker, collection) => doNext(tracker, collection, itemId)),
        shortlist: (collectionId, itemId) =>
          update(collectionId, (tracker, collection) => shortlistIn(tracker, collection, itemId)),
        unshortlist: (collectionId, itemId) =>
          update(collectionId, (tracker, collection) => unshortlistIn(tracker, collection, itemId)),
        reorder: (collectionId, order) =>
          update(collectionId, (tracker) => ({
            ...tracker,
            queue: reorderQueue(tracker.queue, order),
          })),
        addItem: (collectionId, title) => {
          const cleaned = clean(title, TEXT_LIMITS.itemTitle);
          const { trackers, lists } = get();
          if (!cleaned || !own(trackers, collectionId) || !own(lists, collectionId)) return null;
          if (!mayAdd(`“${cleaned}”`)) return null;
          const id = makeId('custom');
          return update(collectionId, (tracker) => addItemTo(tracker, { id, title: cleaned }), undefined, `“${cleaned}”`) ? id : null;
        },
        addMany: (collectionId, arrivals, what = 'What was in the spreadsheet') => {
          if (!own(get().trackers, collectionId) || !own(get().lists, collectionId)) return [];
          if (!mayAdd(what)) return [];
          const arriving = arrivals.flatMap(({ item, note, ...rest }) => {
            const kept = cleanItem(item);
            const text = note ? cleanNote(note) : '';
            return kept.title
              ? [{ ...rest, item: { ...kept, id: makeId('custom') }, ...(text && { note: text }) }]
              : [];
          });
          if (!update(collectionId, (tracker, collection) => admit(collection, tracker, arriving), undefined, what)) return [];
          if (arriving.some(({ due }) => due)) useSettings.getState().dated(collectionId);
          return arriving.map(({ item }) => item.id);
        },
        removeMany: (collectionId, itemIds) => {
          seeTo(collectionId, itemIds, neverAdded);
          update(collectionId, (tracker) => sendBack(tracker, itemIds));
        },
        addFilms: (collectionId, films, whole) => {
          const { lists, trackers, meta } = get();
          const collection = own(lists, collectionId);
          const tracker = own(trackers, collectionId);
          if (!collection || !tracker || own(meta, collectionId)?.fixed) return [];
          if (!mayAdd('What Letterboxd gave you')) return [];
          const merged = mergeFilms(collection, tracker, films, { makeId: () => makeId('custom'), whole });
          if (!mayBecome(collectionId, 'What Letterboxd gave you', merged, { collection, tracker })) return [];
          setTracker(merged.collection, withShortlistDates(collection, tracker, merged.tracker, new Date()));
          return merged.fates;
        },
        putBack: (collection, tracker) => {
          const { lists, trackers } = get();
          if (!own(lists, collection.id) || !own(trackers, collection.id)) return;
          const stays = new Set(allItems(collection, tracker).map(({ id }) => id));
          seeTo(collection.id, allItems(lists[collection.id], trackers[collection.id]).flatMap(({ id }) => (stays.has(id) ? [] : [id])), neverAdded);
          setTracker(collection, tracker);
        },
        removeItem: (collectionId, itemId) => {
          if (!canEditItem(collectionId, itemId)) return;
          seeTo(collectionId, [itemId]);
          const { lists, trackers } = get();
          const list = lists[collectionId];
          if (!list.items.some((item) => item.id === itemId)) {
            update(collectionId, (tracker) => removeCustomItem(tracker, itemId));
            return;
          }
          // One of the list's own items: hand it to the tracker first, so that
          // its progress is cleared by the same rule, and change both at once.
          const tracker = trackers[collectionId];
          const item = list.items.find((candidate) => candidate.id === itemId)!;
          const without = removeCustomItem({ ...tracker, customItems: [...tracker.customItems, item] }, itemId);
          set({
            lists: {
              ...lists,
              [collectionId]: { ...list, items: list.items.filter((one) => one !== item) },
            },
            trackers: {
              ...trackers,
              [collectionId]: withShortlistDates(list, tracker, without, new Date()),
            },
          });
        },
        renameItem: (collectionId, itemId, title) => {
          const cleaned = clean(title, TEXT_LIMITS.itemTitle);
          const item = itemNow(collectionId, itemId);
          if (!cleaned || !item) return;
          const change: Partial<Omit<Item, 'id'>> = { title: cleaned };
          // Another name may be another thing: what was looked up for the old one goes.
          if (!sameName(item.title, cleaned) && (item.facts?.looked !== undefined || item.facts?.art !== undefined)) {
            const { looked, art: _art, ...facts } = item.facts;
            for (const key of String(looked ?? '').split(' ')) {
              if (key === 'subtitle') change.subtitle = undefined;
              else delete facts[key];
            }
            change.facts = facts;
          }
          editItem(collectionId, itemId, change);
        },
        setItemDetails: (collectionId, itemId, details) => {
          const change: ItemDetails = {};
          if ('subtitle' in details) {
            change.subtitle = clean(details.subtitle, TEXT_LIMITS.subtitle) || undefined;
          }
          if ('group' in details) change.group = clean(details.group, TEXT_LIMITS.group) || undefined;
          if ('tags' in details) change.tags = cleanTags(details.tags);
          const item = itemNow(collectionId, itemId);
          // A second line the person has written is theirs from then on.
          const theirs = 'subtitle' in change && change.subtitle !== item?.subtitle && item?.facts?.looked !== undefined;
          editItem(collectionId, itemId, theirs ? { ...change, facts: markedAs(item.facts!, (key) => key !== 'subtitle') } : change);
        },
        fillIn: (collectionId, itemId, found, off = false, asked) => {
          const item = itemNow(collectionId, itemId);
          if (!item || !canEditItem(collectionId, itemId)) return {};
          if (asked !== undefined && !sameName(item.title, asked)) return {};
          const subtitle = clean(found.subtitle, TEXT_LIMITS.subtitle);
          const facts = { ...item.facts };
          const put: LookedUp = {};
          const change: LookedUp = {};
          if (subtitle && (off ? item.subtitle === subtitle : !item.subtitle)) {
            put.subtitle = subtitle;
            change.subtitle = off ? undefined : subtitle;
          }
          for (const [key, value] of Object.entries(cleanFacts(found.facts) ?? {})) {
            if (off ? facts[key] !== value : facts[key] !== undefined) continue;
            (put.facts ??= {})[key] = value;
            if (!off) facts[key] = value;
            else if (key === 'art') facts[key] = 'none';
            else delete facts[key];
          }
          if (!put.subtitle && !put.facts) return {};
          const got = [...(put.subtitle ? ['subtitle'] : []), ...Object.keys(put.facts ?? {})];
          if (!off) facts.looked = [...new Set([...String(facts.looked ?? '').split(' '), ...got])].join(' ').trim();
          change.facts = off ? markedAs(facts, (key) => !got.includes(key)) : facts;
          return editItem(collectionId, itemId, change) ? put : {};
        },
        setPlace: (collectionId, itemId, { lat, lng, facts }) => {
          const place = positionOf({ lat, lng });
          const list = own(get().lists, collectionId);
          const tracker = own(get().trackers, collectionId);
          const item = list && tracker && [...list.items, ...tracker.customItems].find(({ id }) => id === itemId);
          if (!place || !item) return;
          const kept = cleanFacts({ ...item.facts, ...facts });
          editItem(collectionId, itemId, { ...place, ...(kept && { facts: kept }) });
        },
        setRecipe: (collectionId, itemId, recipe) =>
          editItem(collectionId, itemId, { details: recipe ? cleanRecipe(recipe) : undefined }),
        addShopping: (collectionId, lines) => {
          if (!own(get().trackers, collectionId) || !own(get().lists, collectionId)) return [];
          if (!mayAdd('The shopping')) return [];
          const items = lines.flatMap(({ title, quantity }): Item[] => {
            const cleaned = cleanItem({ title, ...(quantity && { facts: { qty: quantity } }) });
            return cleaned.title ? [{ ...cleaned, id: makeId('custom') }] : [];
          });
          if (!update(collectionId, (tracker) => items.reduce(addItemTo, tracker), undefined, 'The shopping')) return [];
          return items.map(({ id }) => id);
        },

        setDue: (collectionId, itemId, due) => {
          const before = own(get().trackers, collectionId);
          update(collectionId, (tracker) => setDueIn(tracker, itemId, due));
          if (own(get().trackers, collectionId) !== before) useSettings.getState().dated(collectionId);
        },
        clearDue: (collectionId, itemId) =>
          update(collectionId, (tracker) => clearDueIn(tracker, itemId)),
        setTarget: (collectionId, finishBy) =>
          update(collectionId, (tracker) => setTargetIn(tracker, finishBy, new Date())),
        clearTarget: (collectionId) => update(collectionId, clearTargetIn),
        startAgain: (collectionId) =>
          update(collectionId, (tracker, collection) =>
            startAgainIn(tracker, collection, new Date()),
          ),

        createList: ({ title, kind, formId, ranked, wording, items = [], visibility = 'groups' }) => {
          const cleaned = clean(title, TEXT_LIMITS.listTitle);
          if (!cleaned || !mayMake(`“${cleaned}”`) || !mayAdd(`“${cleaned}”`)) return null;
          const id = makeId('list');
          const words = cleanWords(wording);
          const list: Collection = { id, title: cleaned, kind, formId, ranked, wording: words, items: [] };
          // Everything on a list you make is something you typed in, so it all
          // goes where typed-in items go and can be renamed and removed.
          const tracker = items.reduce((current, item) => {
            const details = typeof item === 'string' ? { title: item } : item;
            const kept = cleanItem(details);
            return kept.title ? addItemTo(current, { ...kept, id: makeId('custom') }) : current;
          }, createTracker(list));
          if (!mayBecome(id, `“${cleaned}”`, { collection: list, tracker })) return null;
          insert(list, tracker, 'own', { visibility });
          return id;
        },
        renameList: (collectionId, title) => {
          const cleaned = clean(title, TEXT_LIMITS.listTitle);
          if (cleaned) updateList(collectionId, { title: cleaned });
        },
        deleteList: (collectionId) => {
          if (!own(get().lists, collectionId)) return;
          const was = { list: get().lists[collectionId], tracker: get().trackers[collectionId], meta: get().meta[collectionId] };
          const { lists, trackers, meta } = withoutList(get(), collectionId);
          set({ lists, trackers, meta, order: get().order.filter((id) => id !== collectionId) });
          noteDeletion(collectionId, was);
        },
        setForm: (collectionId, formId) => updateList(collectionId, { formId }),
        setListDetails: (collectionId, { kind, ranked, wording }) => {
          const { lists, trackers } = get();
          const list = own(lists, collectionId);
          if (!list) return;
          const words = cleanWords(wording, list.wording);
          const next: Collection = {
            ...list,
            kind: kind ?? list.kind,
            ranked: ranked ?? list.ranked,
            wording: sameWords(words, list.wording) ? list.wording : words,
          };
          if (
            next.kind === list.kind &&
            next.ranked === list.ranked &&
            next.wording === list.wording
          ) {
            return;
          }
          if (own(get().meta, collectionId)?.visibility === 'public' && next.wording !== list.wording && hasLink(Object.values(words).join('\n'))) {
            tooMuch({ what: 'That word', why: 'link' });
            return;
          }
          const before = own(trackers, collectionId);
          const tracker = before && withShortlist(next, before);
          if (tracker?.order && next.kind !== 'checklist') {
            // The remembered order would go stale while nothing keeps it up to
            // date. Rounds are history, so they stay in case it changes back.
            const { order: _stale, ...rest } = tracker;
            set({
              lists: { ...lists, [collectionId]: next },
              trackers: { ...trackers, [collectionId]: rest },
            });
          } else {
            set({
              lists: { ...lists, [collectionId]: next },
              ...(tracker !== before && { trackers: { ...trackers, [collectionId]: tracker! } }),
            });
          }
        },
        setLookBack: (collectionId, on) =>
          update(collectionId, (tracker) => (tracker.lookBack === on ? tracker : { ...tracker, lookBack: on })),
        setVisibility: (collectionId, visibility, groupId) => {
          if (visibility === 'group' && !groupId) return;
          if (isGroupList(own(get().meta, collectionId)) && visibility !== 'group') {
            const { trackers, meta } = release(get(), collectionId);
            set({ trackers, meta });
          }
          if (visibility === 'group') {
            updateMeta(collectionId, { visibility, groupId, originId: originOf(get().meta, collectionId) });
            return;
          }
          const { trackers, meta } = setWhoSees(get(), collectionId, visibility, new Date());
          set({ trackers, meta });
        },
        answerOlderWords: (share) => set({ trackers: answerOlder(get(), share) }),
        tellGroups: (collectionId, itemId, field) => set({ trackers: letBeTold(get(), collectionId, itemId, field).trackers }),
        addGroupList: (collection, { groupId, originId, personalId }) => {
          if (own(get().lists, collection.id)) return;
          const list = cleanCollection(collection);
          insert(list, createTracker(list), 'own', { visibility: 'group', groupId, originId });
          if (personalId) get().linkList(list.id, personalId);
        },
        linkList: (groupListId, personalId) => {
          if (!isGroupList(own(get().meta, groupListId))) return;
          const { trackers, meta } = link(get(), groupListId, personalId, new Date());
          set({ trackers, meta });
        },
        keepOwnCopy: (groupListId, original) => {
          const group = own(get().lists, groupListId);
          const progress = own(get().trackers, groupListId);
          if (!group || !progress || !isGroupList(own(get().meta, groupListId))) return null;
          const what = `Your own “${group.title}”`;
          if (!mayMake(what) || !mayAdd(what)) return null;
          const readyMade = original && !own(get().lists, original.id) ? cleanCollection(original) : undefined;
          const { list, tracker } = personalCopy(group, progress, readyMade?.id ?? makeId('list'), readyMade);
          const origin = !readyMade ? 'own' : samplesById.has(list.id) ? 'sample' : 'community';
          insert(list, withShortlist(list, tracker), origin, readyMade ? {} : { originId: originOf(get().meta, groupListId) });
          updateMeta(groupListId, { personalId: list.id });
          set({ trackers: { ...get().trackers, [groupListId]: allPassedOn(progress) } });
          return list.id;
        },
        letGoOf: (groupListId, always) => {
          if (!isGroupList(own(get().meta, groupListId))) return null;
          const { shelf, keptAs } = letGo(get(), groupListId, new Date(), always);
          const { lists, trackers, meta } = shelf;
          set({ lists, trackers, meta, order: get().order.filter((id) => own(lists, id)) });
          return keptAs;
        },
        addList: (collection, seed) => {
          const known = personalCopyOf(get(), collection.id);
          if (known) {
            updateMeta(known, { archived: false });
            return known;
          }
          const list = cleanCollection(collection);
          if (own(get().lists, collection.id)) {
            // One of their groups' lists has the id. This is another, of the same things.
            const id = makeId('list');
            insert({ ...list, id }, createTracker({ ...list, id }, seed), 'community', { originId: collection.id });
            return id;
          }
          const origin = samplesById.has(collection.id) ? 'sample' : 'community';
          const tracker = createTracker(list, seed);
          insert(list, origin === 'sample' ? asExample(tracker) : tracker, origin);
          return collection.id;
        },
        makeOwn: (collectionId) => {
          if (own(get().meta, collectionId)?.fixed) updateMeta(collectionId, { origin: 'own', fixed: false });
        },
        duplicateList: (collectionId) => {
          const source = own(get().lists, collectionId);
          const progress = own(get().trackers, collectionId);
          const what = `A copy of “${source?.title}”`;
          if (!source || !progress || !mayMake(what) || !mayAdd(what)) return null;
          const id = makeId('list');
          const suffix = ' (copy)';
          const title = clean(source.title, TEXT_LIMITS.listTitle - suffix.length) + suffix;
          const { sharedWith: _notShared, ...rest } = source;
          const list: Collection = { ...rest, id, title };
          const blank = createTracker(list);
          const tracker = progress.customItems.reduce(addItemTo, blank);
          // The order they had put it in, and what they had chosen, are the list rather than the progress.
          const chosen = hasShortlist(source) && progress.shortlist;
          insert(
            list,
            // Chosen for the copy today, whenever they were for the first one.
            withShortlistDates(list, blank, {
              ...tracker,
              queue: listOrder(source, progress),
              ...(progress.lookBack !== undefined && { lookBack: progress.lookBack }),
              ...(chosen && { shortlist: [...new Set([...chosen, ...(tracker.shortlist ?? [])])] }),
            }, new Date()),
            'own',
            // What was kept to oneself stays so.
            { visibility: own(get().meta, collectionId)?.visibility === 'private' ? 'private' : 'groups' },
          );
          return id;
        },
        archiveList: (collectionId) => updateMeta(collectionId, { archived: true }),
        unarchiveList: (collectionId) => updateMeta(collectionId, { archived: false }),
        reorderLists: (ids) => set({ order: reorderQueue(get().order, ids) }),

        resetSample: () => {
          const { trackers, lists, meta, order } = get();
          const fresh = freshLists();
          // One the person made their own is not a sample any more, nor is one that is a group's.
          for (const id of fresh.order) {
            if (own(meta, id)?.origin !== 'own' && !isGroupList(own(meta, id))) continue;
            delete fresh.trackers[id];
            delete fresh.lists[id];
            delete fresh.meta[id];
          }
          // In an account it is the same list as before, put back, and not another.
          for (const [id, about] of Object.entries(fresh.meta)) {
            const sync = own(meta, id)?.sync;
            if (sync) fresh.meta[id] = { ...about, sync };
          }
          set({
            trackers: { ...trackers, ...fresh.trackers },
            lists: { ...lists, ...fresh.lists },
            meta: { ...meta, ...fresh.meta },
            order: [...order, ...fresh.order.filter((id) => !order.includes(id))],
          });
          useSettings.getState().quietSamples();
        },
        eraseAll: () => {
          set(freshLists());
          return eraseSaved();
        },
      };
    },
    {
      name: INDEX_KEY,
      version: STORAGE_VERSION,
      storage: listStorage({ version: STORAGE_VERSION, upgrade: migrate, blank: blankOf }),
      partialize: (state) => toSaved(state),
      merge: (saved, current) => ({
        ...current,
        ...fromSaved(isRecord(saved) ? (saved as Partial<Saved>) : {}),
      }),
      onRehydrateStorage: () => () => {
        useStore.setState({ hydrated: true });
      },
    },
  ),
);

/** A list as it is now. For code outside React; screens use `useCollection`. */
export function getCollection(id: CollectionId): Collection | undefined {
  return own(useStore.getState().lists, id);
}

/**
 * Whether an item can be renamed, given details or removed: everything on a
 * list the person keeps, examples included, and whatever they added to a
 * ready-made set. The set's own items stay as they are until `makeOwn`. On a group's
 * list every member can change everything.
 */
export function canEditItem(collectionId: CollectionId, itemId: ItemId): boolean {
  const { lists, trackers, meta } = useStore.getState();
  const list = own(lists, collectionId);
  if (!list) return false;
  if (own(trackers, collectionId)?.customItems.some((item) => item.id === itemId)) return true;
  const known = own(meta, collectionId);
  return (!known?.fixed || isGroupList(known)) && list.items.some((item) => item.id === itemId);
}

import type { ComponentType } from 'react';

import type { Collection, Due, ItemId, ItemView, PickPool, Stats } from '@/core';

/**
 * A "form" is the topic-specific face of a list: cinema tickets for films,
 * beer mats for pubs. Form = engine (layout + behaviour) + dress (artwork,
 * type, motion, wording).
 *
 * The host screen (src/app/list/[id]/index.tsx) owns the data and every rule.
 * A form only presents what it is given and reports what the user did. A form
 * must never read the store, change data itself, or navigate.
 */

/** The engines. Two forms on the same engine share its layout code. */
export type EngineId =
  /** One thing up next, the rest behind it; you choose one (tickets, menu). */
  | 'queue'
  /** A fixed grid of slots you fill in; gaps stay visible (album, mats). */
  | 'board'
  /** Rows of status text in two sections (departure board). */
  | 'rows'
  /** A shelf of containers that fill as the record grows (vials). */
  | 'rack'
  /** Things at their real places on a map you drag, with the list under it. */
  | 'map'
  /** The hills in a row as they stand, to travel along (the fells). */
  | 'skyline'
  /** The plain sortable list on the back of every form. */
  | 'plain';

export interface ListFormActions {
  /**
   * Mark an item done. Call this when the form's own tick animation has
   * finished: the host stamps the time and then opens the "how was it?" sheet.
   */
  tick(itemId: ItemId): void;
  /** Undo a tick. */
  untick(itemId: ItemId): void;
  /**
   * Open the item: its detail sheet (date, score, note, make next, undo), or
   * its recipe where one is written down.
   */
  openItem(itemId: ItemId): void;
  /** Open the item's recipe page. Offer it only for an item that `hasRecipe`. */
  openRecipe?(itemId: ItemId): void;
  /**
   * The randomiser. Every call is a fresh roll and never repeats an item until
   * all candidates have come up. Returns null when nothing qualifies. The form
   * animates the reveal; the host only chooses.
   * @param pool 'todo' (default): the shortlist, or everything to do when nothing
   *   is on it | 'undone': anything not done | 'done' | 'both'
   */
  pick(pool?: PickPool): ItemView | null;
  /** Move an item to the top of the queue ("do next"). */
  makeNext(itemId: ItemId): void;
  /**
   * Put a to-do item on the shortlist, at the bottom of it. Only a ready-made
   * set keeps a shortlist apart from the rest (`hasShortlist` in `@/core`): on
   * any other list everything to do is on it, and neither of these does anything.
   */
  shortlist(itemId: ItemId): void;
  /** Take a to-do item off the shortlist. It goes back among `rest`. */
  unshortlist(itemId: ItemId): void;
  /**
   * Leave a pick to everyone in the room instead: the secret ballot. Given only
   * where it can be used (never on a checklist, or with fewer than two items).
   * Offer it quietly beside a pick, and put the pick away first.
   */
  together?(): void;
  /**
   * Open the sheet for adding to this list, the same one on every list. Offered
   * by `<ChromeButton kind="add">`, straight to the left of the turn-over button,
   * and by whatever an empty form says to press.
   */
  add(): void;
  /** Turn the form over to the plain list on its back. */
  flip(): void;
  /** Leave the list. */
  back(): void;
}

export interface ListFormProps {
  collection: Collection;
  /** Every item: `shortlist`, then `rest`, then `done`. */
  items: ItemView[];
  /** The to-do items of `items`: `shortlist` and then `rest`. */
  todo: ItemView[];
  /** What the person means to do, in queue order. Show it first. */
  shortlist: ItemView[];
  /**
   * Everything else still to do. Only a ready-made set (countries, grounds) has
   * any: on every other list this is empty and `shortlist` is all of `todo`.
   */
  rest: ItemView[];
  /** The done items of `items`, most recently done first. */
  done: ItemView[];
  /** The top of the shortlist, or of the rest when that is empty; null when everything is done. */
  next: ItemView | null;
  stats: Stats;
  actions: ListFormActions;
  /**
   * Given on `checklist` lists only. A form that can use it must also work
   * without it (previews and the contract check of other forms give none).
   */
  checklist?: ChecklistExtras;
  /**
   * The other views of this list (map, timeline, stats, settings), this page's
   * own tab included. A form may draw them in its own dress, and must work
   * without them: previews give none.
   */
  views?: ListViewLink[];
  /**
   * Given to a form that keeps things at places and files them under tags. A
   * form must work without it.
   */
  places?: PlaceExtras;
}

/** Something to put on the list from a map. The host cleans every word of it. */
export interface NewPlace {
  title: string;
  subtitle?: string;
  group?: string;
  tags?: string[];
  /** Both or neither. A position that is nowhere on earth is left out. */
  lat?: number;
  lng?: number;
  facts?: Record<string, string | number>;
}

/**
 * Tags and positions. On a ready-made set only what the person added is theirs
 * to file or move (`isCustom` is the same rule), and on anything else these do nothing.
 */
export interface PlaceExtras {
  /** Replaces the item's tags. The host tidies them: 30 characters each, 12 at most. */
  setTags(itemId: ItemId, tags: string[]): void;
  /** Its id, or null for a blank title or a device with no room. */
  addPlace(place: NewPlace): ItemId | null;
  /** Put an item somewhere, or move it. `facts` are added to the ones it has. */
  setPlace(itemId: ItemId, at: { lat: number; lng: number; facts?: Record<string, string | number> }): void;
}

/** One way of looking at a list, as a tab along the top of the page. */
export interface ListViewLink {
  id: 'list' | 'map' | 'timeline' | 'stats' | 'settings';
  label: string;
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  onPress(): void;
}

/** What a form showing a `checklist` gets besides. */
export interface ChecklistExtras {
  rounds: RoundsInfo;
  /** Add an item the user typed. Blank titles are ignored by the host. */
  addItem(title: string): void;
  /**
   * First name of whoever ticked an item, only where that was someone other
   * than the user. Empty on lists that are not shared.
   */
  tickedBy: Readonly<Record<ItemId, string>>;
}

/** What a `checklist` list knows about being finished and started again. */
export interface RoundsInfo {
  /** How many times it has been started again. */
  completed: number;
  /** ISO 8601. When the last finished round had its last tick. */
  lastFinishedAt?: string;
  /** Titles of what had not been ticked when that round ended. */
  notTicked: string[];
  /** The same items by id. */
  notTickedIds?: ItemId[];
  /** Items that came over from the round before; anything else is new to this one. */
  carriedOver?: ItemId[];
  /** What else goes with the ticks if a new round is begun now. */
  loses: ('due dates' | 'finish date')[];
  /** Un-tick everything and begin the next round. The form confirms first. */
  startAgain(): void;
}

/**
 * The plain list is the back of every form, and the whole form for lists with
 * no bespoke one. It is where the unglamorous jobs live (drag to rank, filter,
 * sort, add, remove), so it gets a few things a dressed form does not.
 */
export interface PlainListProps extends ListFormProps {
  /**
   * Name of the form on the front ("Cinema tickets"), or null when the plain
   * list is the list's only form and there is nothing to turn back over to.
   */
  frontName: string | null;
  /**
   * Apply a dragged order of to-do item ids. May be a filtered subset: the
   * host keeps every other item where it was.
   */
  onReorder(order: ItemId[]): void;
  /** Add an item the user typed. Blank titles are ignored by the host. */
  onAddItem(title: string): void;
  /** Remove an item. Only one that `isCustom` is true for can be removed. */
  onRemoveItem(itemId: ItemId): void;
  /** What to say before that, where it is not simply that everything on it goes too: on a group's list. */
  lossOf?(items: readonly ItemView[]): string;
  /**
   * True for items that are the user's to change: all of a list they keep, but
   * on a ready-made set only what they added.
   */
  isCustom(itemId: ItemId): boolean;

  // Everything below is optional: leave one out and its part of the page is
  // not drawn (the contract check at /dev/plain gives none of them).

  /** Due dates from the page: set or clear one, or go and choose any day. */
  dates?: {
    set(itemId: ItemId, due: Due | null): void;
    pickDay(itemId: ItemId): void;
  };
  /** Only on lists that are ticked through and started again. */
  rounds?: RoundsInfo;
  /** Given when the page was opened to write on: put the cursor in, then say so. */
  startWriting?: { begun(): void };
  /** Bring more in from a spreadsheet. */
  onAddFromSheet?(): void;
  /** On a list of films: bring them in from Letterboxd. */
  onAddFromLetterboxd?(): void;
}

/**
 * What every form must do (the contract check renders each form against the
 * same fixtures: empty, one item, all done, 200 items):
 *  1. Show done and not-done items so they can be told apart at a glance.
 *  2. Show what is next (`next`), or a finished state when it is null.
 *  3. Offer a tick gesture with its own animation and haptic, then call
 *     `actions.tick`.
 *  4. Give the randomiser a home in its own dress and call `actions.pick`. Its
 *     button says `pickWords(collection)` (`shared/pickWords.ts`) and nothing else.
 *  5. Offer `actions.add`, `actions.flip` and `actions.back` in its header.
 *  6. Let any item be opened with `actions.openItem`.
 *  7. Cope with missing `facts`, long titles, an empty list and 200 items.
 *  8. Open on what is still to do, with what is done on a second tab. Both are
 *     named in the list's own words and drawn in the form's own dress; the state
 *     comes from `useFormTab` (`shared/tabs.ts`). On a map both are in one
 *     picture and the tabs are on the list under it.
 *  9. Let every item be reached by scrolling, on both tabs. Never "and 9 more".
 *     Over 30 rows, window them (`FlatList`).
 * 10. Where things are shown edge-on (spines, tapes, scarves), pull the one that
 *     is pressed out to show its front (`shared/PullOut.tsx`).
 * 11. Say how a thing is ticked off, on the to-do side, as text that stays: the
 *     `howToTick` of its catalogue entry, in the form's own type.
 * 4, 5 and 11 are checked by `__tests__/addPickTick.contract.test.tsx`.
 * 8 and 9 are checked for every form with `tabs: true` in its catalogue entry.
 */
export const FORM_CONTRACT_VERSION = 2;

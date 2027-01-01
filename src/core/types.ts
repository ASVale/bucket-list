/**
 * The data model. Nothing in `src/core` imports React or React Native: it is
 * pure TypeScript so it can be unit-tested and later shared with the backend.
 *
 * Collection = the template (a set of items anyone could track).
 * Tracker    = one person's or one group's progress on a collection.
 */

export type ItemId = string;
export type CollectionId = string;

/** The job a list does. It decides which family of forms suits it. */
export type ListKind =
  /** A fixed collection you complete; the gaps matter (the 92, countries). */
  | 'set'
  /** Options you choose one from (films, recipes). */
  | 'queue'
  /** A pile that grows with no fixed end (swims, gigs). */
  | 'record'
  /** Things done in an order (a trail, a pub crawl). */
  | 'journey'
  /** A list you tick through and then start again (shopping, packing). */
  | 'checklist';

export type FormId =
  | 'cinema-tickets'
  | 'chalkboard-menu'
  | 'departure-board'
  | 'sticker-album'
  | 'beer-mats'
  | 'water-vials'
  | 'fridge-pad'
  | 'date-due-slip'
  | 'shadow-board'
  | 'tape-shelf'
  | 'end-credits'
  | 'the-hob'
  | 'world-map'
  | 'scarf-rail'
  | 'fell-skyline'
  | 'water-map'
  | 'bedside-books'
  | 'table-map'
  | 'contour-map'
  | 'parcel-pile'
  | 'plain';

export interface Item {
  id: ItemId;
  title: string;
  /** Secondary line: an area, a ground name, a course. */
  subtitle?: string;
  /** The section the item belongs to ("Mains", "Premier League", "Europe"). */
  group?: string;
  tags?: string[];
  /**
   * Free-form facts a form may dress the item with (colours, temperature,
   * year). Forms must cope with any of these being absent.
   */
  facts?: Record<string, string | number>;
  lat?: number;
  lng?: number;
  /** What its topic has to say about it at length: how to cook a dish. */
  details?: TopicDetails;
}

/**
 * Details only one topic has, told apart by `kind`. Another topic gets its own
 * by adding a shape here and teaching `cleanDetails` (and `private.valid_details`
 * in the database) to check it. An unknown kind is dropped, never guessed at.
 */
export type TopicDetails = RecipeDetails;

/** One line of a recipe's ingredients. */
export interface Ingredient {
  /** As written: "200 g", "2-3", "a pinch". */
  quantity?: string;
  /** "plain flour, sifted". One ending in a colon, with no quantity, is a heading. */
  name: string;
}

/** What to cook and how. Limits are in `RECIPE_LIMITS`. */
export interface RecipeDetails {
  kind: 'recipe';
  /** How many people the quantities are for. */
  serves?: number;
  prepMinutes?: number;
  cookMinutes?: number;
  ingredients: Ingredient[];
  /** The steps, in order. */
  method: string[];
  /** Where it came from, in the person's own words. */
  source?: string;
  /** An https address. Shown as text; opened only when it is pressed. */
  sourceUrl?: string;
}

/** Words a list uses for its two states, e.g. "watched" / "to watch". */
export interface Wording {
  /** Past participle shown on done items: "watched", "cooked", "visited". */
  done: string;
  /** Label for not-done items: "to watch", "to try", "to visit". */
  todo: string;
  /** Singular noun for one item: "film", "recipe", "pub". */
  noun: string;
}

export interface Collection {
  id: CollectionId;
  title: string;
  kind: ListKind;
  formId: FormId;
  /** Ranked lists put "do next" at the top; unranked lists have no order. */
  ranked: boolean;
  wording: Wording;
  /** Name of the person or group this is tracked with, if not solo. */
  sharedWith?: string;
  items: Item[];
}

export type Status = 'todo' | 'done';

/**
 * How it was, asked once when something is ticked off. Each answer is a score
 * band; head-to-head comparisons then place the item inside its band.
 */
export type Sentiment = 'loved' | 'liked' | 'meh';

/** A day in the user's own calendar, "YYYY-MM-DD". Never a moment in time. */
export type CalendarDate = string;
/** A wall-clock time in the user's own day, 24-hour "HH:MM". */
export type ClockTime = string;

/** When an item is due: a day, and optionally a time on that day. */
export interface Due {
  on: CalendarDate;
  at?: ClockTime;
}

/** How close a to-do item's due date is. "soon" is within the next six days. */
export type DueStatus = 'overdue' | 'today' | 'soon' | 'later';

/** The name of a picture on this device: random, and says nothing about it. */
export type PictureId = string;

/** The square of a picture that is printed. */
export interface PictureCrop {
  /** Its left and top edges, as shares of the picture's width and height. */
  x: number;
  y: number;
  /** Its size, as a share of the picture's shorter side. */
  side: number;
}

/** A picture the person took or chose. The file stays on their device: see `pictures.ts`. */
export interface ItemPicture {
  id: PictureId;
  /** Of the whole picture as it is kept, in pixels. */
  width: number;
  height: number;
  crop: PictureCrop;
  /** ISO 8601 timestamp of when it was put here. Not of when it was taken. */
  addedAt: string;
}

/** `unasked` until the person has said whether their groups may see it, then `kept` if not. */
export type HeldBack = 'unasked' | 'kept';

export interface Entry {
  itemId: ItemId;
  status: Status;
  /** ISO 8601 timestamp of when it was done. Editable, for back-filling. */
  doneAt?: string;
  sentiment?: Sentiment;
  note?: string;
  /** Kept when the item is ticked, so undoing the tick brings it back. */
  due?: Due;
  /** The person's own pictures of it, first the one that is printed. Read them with `picturesOf`. */
  pictures?: ItemPicture[];
  /** Times it was gone back to since. Read them with `visitsOf`: see `visits.ts`. */
  visits?: Visit[];
  /** A picture was suggested when it was ticked. It is not suggested twice. */
  pictureOffered?: true;
  /** Set while this is not the person's own doing. See `mine.ts`. */
  from?: 'example' | 'shared';
  /** On a person's own list: ticked because this group's list was. Gone once they change the date themselves. See `social/groupLists.ts`. */
  viaGroup?: CollectionId;
  /** On a group's list: the person's own list has been told of this tick, once, and that is where it is counted. */
  passedOn?: true;
  /** Which of what is written on it is a copy from the other of two linked lists, and so not told to a group from here. See `social/told.ts`. */
  copied?: ('note' | 'sentiment' | 'pictures' | 'visits')[];
  /** Its note or rating is from before a group could see them, and no group is told of it. */
  held?: { note?: HeldBack; sentiment?: HeldBack };
  /** What Letterboxd last said about this film, so that only what changes there is brought over again. */
  letterboxd?: FromLetterboxd;
}

/** See `letterboxd/merge.ts`. Kept with a person's own progress, so it is never part of a list they share. */
export interface FromLetterboxd {
  /** The film's page there. */
  link?: string;
  /** The latest day in their diary for it. */
  on?: CalendarDate;
  /** How many times it is in the diary. */
  times?: number;
  /** Out of five. */
  stars?: number;
  /** Stand-ins for the words of the review and the tags, only to tell when they change. */
  review?: string;
  tags?: string;
}

/** "Finish this list by": what the pace is worked out from. */
export interface Target {
  finishBy: CalendarDate;
  /** The day the target was set (or last changed). Progress counts from here. */
  setOn: CalendarDate;
}

/** How often a `checklist` list has been finished and started again. */
export interface Rounds {
  completed: number;
  /** ISO 8601 timestamp of the last tick of the round that finished last. */
  lastFinishedAt: string;
  /** Items that had not been ticked when that round ended. */
  left: ItemId[];
}

/**
 * Who can see a list. `private`: nobody, groups included. `groups`: the groups that have
 * the same list, which is how a list starts. `friends` and `public`: they can as well.
 * `group`: it is a group's own list, not one person's.
 */
export type Visibility = 'private' | 'groups' | 'friends' | 'group' | 'public';

export interface Tracker {
  collectionId: CollectionId;
  /** One entry per item that has ever been touched. Missing means to-do. */
  entries: Record<ItemId, Entry>;
  /** Every not-done item id in rank order. Index 0 is "do next". */
  queue: ItemId[];
  /**
   * Only on a ready-made set: which of `queue` the person has chosen, in no
   * particular order. Read it with `shortlistOf`: see `shortlist.ts`.
   */
  shortlist?: ItemId[];
  /**
   * When the person put things on `shortlist` (ISO 8601), kept once they are
   * done so that the wait can be told. Missing where it is not known: whatever
   * was on it before 31 December 2026 or came that way. See `withShortlistDates`.
   */
  shortlistedAt?: Record<ItemId, string>;
  /** Rated items per band, best first. */
  ratings: Record<Sentiment, ItemId[]>;
  /** Items the user typed in themselves. */
  customItems: Item[];
  /**
   * The person's own say in whether this is a list to look back on: on their
   * calendar, and in Wrapped. Missing until they choose. Read it with `looksBack`.
   */
  lookBack?: boolean;
  /** Finish-by date for the whole list, if the user set one. */
  target?: Target;
  /** Only on `checklist` lists that have been started again at least once. */
  rounds?: Rounds;
  /**
   * `checklist` lists only: every item id in list order, ticked or not, so
   * that starting again can put them back where they were.
   */
  order?: ItemId[];
}

/** One time somebody went back to a thing already done. The first time is the item's own `doneAt`, `note` and `picture`. */
export interface VisitView {
  /** ISO 8601. */
  at: string;
  note?: string;
  picture?: ItemPicture;
}

/** A visit as it is kept, with a name so that it can be changed or taken off. */
export interface Visit extends VisitView {
  id: string;
}

/** An item merged with this tracker's progress on it. What forms receive. */
export interface ItemView extends Item {
  status: Status;
  doneAt?: string;
  sentiment?: Sentiment;
  note?: string;
  /** The person's own picture of it. Show it with `src/ui/pictures/PrintedPicture`. */
  picture?: ItemPicture;
  /** Score out of 10 to one decimal place; only for rated items. */
  score?: number;
  /**
   * Later visits to a done thing, oldest first, the first visit not among them.
   * Missing when there has been only the one.
   */
  visits?: VisitView[];
  /** To-do and on the shortlist. Which lists keep one apart from the rest: `hasShortlist`. */
  shortlisted?: true;
  /** 1-based position in the queue; only for to-do items. */
  rank?: number;
  /** The day it is due. To-do items only. */
  dueOn?: CalendarDate;
  /** The time it is due on that day, if one was given. */
  dueAt?: ClockTime;
  /** How close `dueOn` is. Present whenever `dueOn` is and a clock was given. */
  due?: DueStatus;
}

export interface Stats {
  total: number;
  done: number;
  todo: number;
  /** Whole-number percentage done, 0 when the list is empty. */
  percent: number;
}

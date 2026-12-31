/**
 * Wrapped: a year (or any stretch of days) of one person's lists, told as a
 * dozen stats chosen for them. Pure data: a screen makes the cards.
 *
 * Every stat is true to the lists it was given. One that has too little to go
 * on is not made at all: see the `MIN` table in `stats.ts`.
 */
import type { TimeZone } from '../rewards/calendar';
import type { Topic, Unlock, UnlockKind } from '../rewards/types';
import type { Collection, CollectionId, FormId, ItemId, Tracker } from '../types';

/** A stretch of local calendar days, both ends included. */
export interface Period {
  /** Local day indexes (days since 1 January 1970), as in `rewards/calendar.ts`. */
  from: number;
  to: number;
  /** "2026", or "the last twelve months". Reads after "in". */
  label: string;
  /** Set when it is one calendar year. */
  year?: number;
  /** `now` is after `to`: nothing more can be added to it. */
  closed: boolean;
}

export interface WrappedInput {
  period: Period;
  collections: readonly Collection[];
  /** The person's own progress. Entries still marked `from` are passed over here too. */
  trackers: Readonly<Record<CollectionId, Tracker>>;
  now: Date;
  timeZone: TimeZone;
  /** From `evaluate`, for the badges and awards reached in the period. */
  unlocks?: readonly Unlock[];
  /** The most stats in the story. Twelve unless said. */
  limit?: number;
}

/** No ticks; one to five; six or more. */
export type Tier = 'empty' | 'thin' | 'full';

export interface Wrapped {
  period: Period;
  tier: Tier;
  /** Things done in the period. Checklists are left out throughout. */
  total: number;
  /** The chosen stats in telling order, at most `limit`. */
  story: Stat[];
  /** Every stat that could be made, most striking first, with what became of it. */
  candidates: Candidate[];
  /** What the finale and the picture to share are made from. Never holds a note. */
  summary: Summary;
}

export interface Candidate {
  stat: Stat;
  chosen: boolean;
  /** Why it is in the story or not, for the page that shows them all. */
  reason: string;
}

/** The part of the story a stat belongs to. The story is told in this order. */
export type Act = 'opening' | 'when' | 'what' | 'where' | 'best' | 'you' | 'next';

/** The list a stat is about, with enough to draw that list's own object. */
export interface Cast {
  collectionId: CollectionId;
  formId: FormId;
  topic: Topic | null;
  listTitle: string;
}

/** One thing done, with enough to show it and to open it. */
export interface ItemRef {
  collectionId: CollectionId;
  itemId: ItemId;
  title: string;
  listTitle: string;
  formId: FormId;
  /** When it was done, in milliseconds. */
  at: number;
  /** Out of 10, if rated. */
  score?: number;
}

/** A thing done somewhere on earth. */
export interface PlacedRef extends ItemRef {
  lat: number;
  lng: number;
}

/** A month of a year. `month` is 1 to 12. */
export interface MonthCount {
  year: number;
  month: number;
  count: number;
  /** Wholly inside the period and already over, so it can fairly be called quiet. */
  complete: boolean;
}

export interface NamedCount {
  name: string;
  count: number;
}

/** A section of a set: how many are done ever, out of how many. */
export interface SectionCount extends NamedCount {
  of: number;
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Family = 'outdoors' | 'table' | 'sofa' | 'other';

export interface StatData {
  opening: {
    total: number;
    /** Lists with something done in the period. */
    lists: number;
    /** Weeks with something in them. */
    activeWeeks: number;
    /** The same stretch just before, when it had anything. */
    before: number | null;
  };
  /** A short year: everything in it, in order. */
  'roll-call': { things: ItemRef[] };
  months: {
    months: MonthCount[];
    /** Missing when two or more months tie for the most. */
    busiest: MonthCount | null;
    /** The one complete month with the fewest, when there is exactly one. */
    quietest: MonthCount | null;
    /** Complete months with nothing in them. */
    empty: number;
    steady: boolean;
  };
  'fullest-day': { day: number; things: ItemRef[] };
  weekday: {
    /** Monday first. */
    counts: number[];
    mode: 'day' | 'weekend' | 'weekdays';
    /** 0 is Monday. Only when `mode` is 'day'. */
    weekday?: number;
    /** How many of `total` the headline is about. */
    count: number;
    total: number;
    share: number;
  };
  'time-of-day': {
    /** Twenty-four counts, midnight first, by the local hour. */
    hours: number[];
    mode: 'early' | 'late';
    count: number;
    total: number;
    share: number;
    earliest: ItemRef & { minute: number };
    latest: ItemRef & { minute: number };
  };
  seasons: { counts: Record<Season, number>; top: Season; count: number; total: number; share: number };
  streak: {
    /** Weeks one after another with something in each. */
    longest: number;
    /** The same by the app's own streak rule, which forgives one empty week a month. */
    withRests: number;
    activeWeeks: number;
    /** Each week of the period so far, in order: was there anything in it. */
    weeks: boolean[];
    /** First and last day of the longest run. */
    fromDay: number;
    toDay: number;
  };
  comeback: { days: number; before: ItemRef; after: ItemRef };
  'first-last': { first: ItemRef; last: ItemRef; open: boolean };
  scores: {
    highest: ItemRef;
    lowest: ItemRef;
    gap: number;
    rated: number;
    loved: number;
    /** Everything sharing the top score, earliest first, eight at most. */
    tops: ItemRef[];
    /** How many share the top score. */
    topCount: number;
    /** Best first, five at most. */
    top: ItemRef[];
  };
  /** `level` is how many share the top score, this one with them: only a 1 makes it the best by itself. */
  best: { best: ItemRef; rated: number; level: number };
  'top-list': {
    list: Cast;
    added: number;
    /** Done on it before the period began, and by the end of it. */
    before: number;
    after: number;
    /** How many things the list has. Missing for a list with no end. */
    of?: number;
    /** Every list with something in the period, most first. */
    lists: { cast: Cast; added: number }[];
  };
  'new-lists': { lists: { cast: Cast; added: number; first: ItemRef }[]; all: boolean };
  finished: { lists: { cast: Cast; total: number; last: ItemRef }[] };
  revisited: {
    mode: 'most' | 'several' | 'one';
    thing: ItemRef;
    /** Times `thing` was gone back to inside the period. */
    visits: number;
    dates: number[];
    /** Everything gone back to in the period, most visits first. */
    goneBack: (ItemRef & { visits: number })[];
  };
  'furthest-apart': {
    a: PlacedRef;
    b: PlacedRef;
    km: number;
    north: PlacedRef;
    south: PlacedRef;
    /** North to south, in km. */
    spanKm: number;
    /** Everything done in the period that has a place. */
    places: PlacedRef[];
  };
  'water-share': {
    /** By the area of the shapes on the list, which is not a survey. */
    swumKm2: number;
    totalKm2: number;
    /** 0 to 1. */
    share: number;
    addedKm2: number;
    added: ItemRef[];
    /** Waters with an area that have been swum in, out of how many there are. */
    swum: number;
    waters: number;
  };
  continents: {
    period: NamedCount[];
    ever: SectionCount[];
    /** Continents first reached in the period. */
    firsts: string[];
    countries: number;
    countriesEver: number;
  };
  summits: {
    /** The heights of the tops added together. Not the climbing. */
    metres: number;
    count: number;
    highest: ItemRef & { metres: number };
    compare: { name: string; metres: number; times: number } | null;
  };
  divisions: { period: NamedCount[]; ever: SectionCount[]; grounds: number; groundsEver: number; of: number };
  cuisines: { places: number; distinct: number; favourite: NamedCount | null; all: NamedCount[] };
  'screen-time': { minutes: number; count: number; longest: ItemRef & { minutes: number } };
  pages: { pages: number; count: number; thickest: ItemRef & { pages: number } };
  'year-span': {
    topic: 'film' | 'series' | 'book';
    oldest: ItemRef & { year: number };
    newest: ItemRef & { year: number };
    years: number;
  };
  records: { records: { id: RecordId; label: string; value: number; display: string; thing: ItemRef }[] };
  notes: { notes: number; words: number; things: number; total: number };
  /** The only stat that carries a note. It is `private`. */
  'own-words': { note: string; words: number; thing: ItemRef };
  pictures: { pictures: number; things: number };
  together: { with: { name: string; count: number; lists: Cast[] }[]; count: number; total: number };
  milestone: { nth: number; thing: ItemRef; ever: number };
  pace: {
    list: Cast;
    /** Done ever, out of how many. */
    done: number;
    total: number;
    added: number;
    left: number;
    /** Whole years to finish at the period's rate, rounded up. A sum, not a promise. */
    years: number;
    finishYear: number;
  };
  type: {
    name: string;
    /** Every family with something in it, biggest first. */
    families: { family: Family; label: string; count: number; share: number }[];
    total: number;
  };
  next: {
    next: { cast: Cast; itemId: ItemId; title: string; left: number }[];
    /** The year the headline speaks of, when it speaks of one. */
    year?: number;
  };
  unlocks: { unlocks: { id: string; kind: UnlockKind; refId: string; tier?: number; name: string }[] };
}

export type RecordId =
  | 'coldest-swim'
  | 'warmest-swim'
  | 'longest-film'
  | 'oldest-film'
  | 'longest-cook'
  | 'quickest-cook'
  | 'thickest-book'
  | 'highest-climb'
  | 'furthest-north'
  | 'furthest-south';

export type StatKind = keyof StatData;

export interface StatOf<K extends StatKind> {
  /** Stable: the kind, and the list's id when it is about one list. */
  id: string;
  kind: K;
  act: Act;
  /** 0 to 1: how striking it is for this person's data. It was chosen by this. */
  score: number;
  /** The big line. */
  headline: string;
  /** One or two short supporting sentences. */
  line: string;
  /** The whole stat as sentences, for a screen reader. */
  spoken: string;
  data: StatData[K];
  /** The list it belongs to, when it belongs to one. */
  cast?: Cast;
  /** It holds the person's own words: never to go in a picture or out of the app. */
  private?: true;
}

/** Told apart by `kind`. */
export type Stat = { [K in StatKind]: StatOf<K> }[StatKind];

export interface Summary {
  /** The period's label. */
  label: string;
  total: number;
  /** Lists with something done in the period. */
  lists: number;
  /** Nothing was done in the period. */
  empty: boolean;
  /** Up to three, most first. */
  topLists: { cast: Cast; count: number }[];
  best: { title: string; listTitle: string; score: number } | null;
  /** The made-up type, when there was enough to name one. */
  type: string | null;
  /** Only when one month had more than every other. */
  busiestMonth: MonthCount | null;
  /** Weeks one after another with something in each. */
  longestStreak: number;
  /** Between the two things furthest apart, when two had places. */
  furthestKm: number | null;
  /** The same as plain writing, for sharing as text. No notes. */
  lines: string[];
}

export type { TimeZone };

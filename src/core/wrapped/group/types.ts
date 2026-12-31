/**
 * A group's Wrapped: the year on the lists a group keeps together, told the
 * way one person's is. Pure data: a screen makes the cards.
 *
 * What a group has to go on is small, and on purpose. A list kept with a group
 * has one tick for each thing, for the whole group, with who made it and when
 * (`GroupProgress` in the backend). It has no ratings, no notes, no pictures
 * and no later visits: those stay with each person. So this story can say who
 * ticked what and when, and nothing about who liked what.
 *
 * It reads only what is handed to it, and only a group's own lists can be
 * handed to it: there is nowhere here to put a person's own progress.
 */
import type { Collection, CollectionId, ItemId } from '../../types';
import type { Act, Cast, ItemRef, MonthCount, Period, Stat, StatData, Tier, TimeZone } from '../types';

/** A person as the app labels them. A `PersonCard` from the backend fits. */
export interface GroupPerson {
  id: string;
  displayName: string;
}

/** A `GroupMember` from the backend fits. Someone only invited is not in the story. */
export interface GroupMemberInput {
  person: GroupPerson;
  role: 'owner' | 'member' | 'invited';
}

/** One list the group keeps. A `GroupProgress` from the backend fits. */
export interface GroupListInput {
  groupId: string;
  list: Pick<Collection, 'id' | 'title' | 'kind' | 'formId' | 'wording' | 'items'>;
  /** One tick for each thing done. `by` is null for somebody who has left, or is blocked. */
  ticks: Readonly<Record<ItemId, { by: GroupPerson | null; at: string }>>;
}

export interface GroupWrappedInput {
  period: Period;
  group: { id: string; name: string };
  members: readonly GroupMemberInput[];
  /** Lists of another group are passed over. */
  lists: readonly GroupListInput[];
  /** Whoever is reading. They are "you" in the story; in the lines to share they have no name at all. */
  me?: string;
  now: Date;
  timeZone: TimeZone;
  /** The most stats in the story. Twelve unless said. */
  limit?: number;
}

/** A member as the story names them. */
export interface MemberRef {
  id: string;
  /** Their first name; the whole name when two members share a first name. */
  name: string;
}

/** A thing done and who ticked it. Nobody is named for a tick whose maker has left. */
export interface Credit {
  thing: ItemRef;
  by: MemberRef | null;
}

/** Stats of one person's Wrapped that are just as true of a group's lists, told in the same words. */
export type SharedKind =
  | 'months' | 'fullest-day' | 'weekday' | 'seasons' | 'comeback' | 'top-list' | 'finished'
  | 'water-share' | 'continents' | 'summits' | 'divisions' | 'cuisines' | 'screen-time' | 'pages'
  | 'year-span' | 'records' | 'pace' | 'type';

/** What only a group's story has. */
export interface GroupStatData {
  'group-opening': {
    total: number;
    lists: number;
    /** Members who have joined. */
    members: number;
    /** How many of them ticked something in the period. */
    voices: number;
    activeWeeks: number;
    /** How many were done in the stretch just before, if any were. */
    before: number | null;
    /** Set when one member, and nobody else, did all of it. */
    only: MemberRef | null;
  };
  /** Everything, when there are five or fewer. */
  'group-roll-call': { things: Credit[] };
  /**
   * How many each member ticked, in the order of their names: never a league
   * table, so nobody is said to have ticked the most, and only those who
   * ticked are in it.
   */
  tally: {
    counts: { member: MemberRef; count: number }[];
    /** Ticked by somebody who has since left. */
    unnamed: number;
    total: number;
  };
  /**
   * Days on which two or more members each ticked something. It does not say
   * they were in the same place: nothing records that.
   */
  'same-day': {
    days: number;
    /** The day with the most members on it, then the most things, then the earliest. */
    day: number;
    members: MemberRef[];
    things: Credit[];
  };
  /** For each member who has one: the list they ticked most on. */
  corners: { corners: { member: MemberRef; list: Cast; count: number; of: number }[] };
  /** The first and the last tick of the period, and who made each. */
  openers: { first: Credit; last: Credit; open: boolean };
  /** Lists whose first tick ever fell in the period. */
  begun: { lists: { cast: Cast; first: Credit; added: number }[] };
  /** The longest run of weeks, and who kept it going. */
  relay: StatData['streak'] & { members: MemberRef[] };
  /** The two places furthest apart, and who ticked each. */
  reach: StatData['furthest-apart'] & { aBy: MemberRef | null; bBy: MemberRef | null };
  'group-milestone': StatData['milestone'] & { by: MemberRef | null };
  /** What nobody has done yet: the first thing still to do on each list, in the list's own order. */
  'group-next': { next: { cast: Cast; itemId: ItemId; title: string; left: number }[]; year?: number };
}

export type GroupOnlyKind = keyof GroupStatData;
export type GroupStatKind = SharedKind | GroupOnlyKind;

export interface GroupStatOf<K extends GroupOnlyKind> {
  /** Stable: the kind, and the list's id when it is about one list. */
  id: string;
  kind: K;
  act: Act;
  /** 0 to 1: how striking it is for this group. It was chosen by this. */
  score: number;
  headline: string;
  line: string;
  /** The whole stat as sentences, for a screen reader. */
  spoken: string;
  data: GroupStatData[K];
  cast?: Cast;
}

/** Told apart by `kind`. */
export type GroupStat = Extract<Stat, { kind: SharedKind }> | { [K in GroupOnlyKind]: GroupStatOf<K> }[GroupOnlyKind];

export interface GroupCandidate {
  stat: GroupStat;
  chosen: boolean;
  reason: string;
}

export interface GroupWrapped {
  period: Period;
  group: { id: string; name: string };
  tier: Tier;
  /** Things ticked in the period on the group's lists. Checklists are left out. */
  total: number;
  /** Members who have joined, in the order of their names. */
  members: MemberRef[];
  /** How many of them ticked something in the period. */
  voices: number;
  story: GroupStat[];
  candidates: GroupCandidate[];
  /**
   * Who ticked each thing, for a card that wants to say: `creditKey` gives the
   * key, a member's id is the answer. Things ticked by somebody who has left
   * are not in it.
   */
  credits: Record<string, string>;
  /** What the finale and the picture to share are made from. It names nobody. */
  summary: GroupSummary;
}

/** Counts and list titles only: no member is named, so the picture can leave the group. */
export interface GroupSummary {
  /** The group's own name, as its members typed it. */
  name: string;
  label: string;
  total: number;
  lists: number;
  empty: boolean;
  /** Members who have joined. */
  members: number;
  voices: number;
  topLists: { cast: Cast; count: number }[];
  type: string | null;
  busiestMonth: MonthCount | null;
  longestStreak: number;
  furthestKm: number | null;
  lines: string[];
}

export const creditKey = (collectionId: CollectionId, itemId: ItemId): string => `${collectionId}\u0000${itemId}`;

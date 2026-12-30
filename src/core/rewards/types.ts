/**
 * Rewards: the shapes everything else in this folder (and the screens) use.
 *
 * The one idea to hold on to: `RewardsState` is always worked out from scratch
 * by `evaluate()` from what the user has really done (their trackers) plus a
 * small log of things trackers cannot remember (a randomiser pick, a shopping
 * list finished and started again). It is plain JSON and is never edited.
 *
 * All instants in this folder are epoch milliseconds (`number`).
 */
import type { Collection, CollectionId, FormId, ItemId, ListKind, Tracker } from '../types';

import type { TimeZone } from './calendar';

// ---------------------------------------------------------------------------
// What happened
// ---------------------------------------------------------------------------

interface At {
  /** When it was recorded (not when the thing was done; ticks can be back-dated). */
  at: number;
}
interface OnList extends At {
  collectionId: CollectionId;
}
interface OnItem extends OnList {
  itemId: ItemId;
}

/**
 * One line of the append-only log. Ids and numbers only: never a title, a note,
 * a username or anything else a person typed.
 */
export type RewardEvent =
  /** `repeat`: from a checklist (shopping, packing), which starts again. */
  | (OnItem & { type: 'ticked'; repeat?: boolean })
  | (OnItem & { type: 'unticked'; repeat?: boolean })
  | (OnItem & { type: 'rated' })
  | (OnItem & { type: 'noted' })
  /** The user accepted what the randomiser offered (not merely span it). */
  | (OnItem & { type: 'took-randomiser-pick' })
  /** `count` is how many items the list held when its last one was ticked. */
  | (OnList & { type: 'completed-list'; count: number; repeat?: boolean })
  /** A checklist was wiped clean to start again. */
  | (OnList & { type: 'reset-list' })
  | (OnList & { type: 'created-list' })
  | (OnItem & { type: 'added-item' })
  | (OnList & { type: 'saved-community-list' })
  /** On one item, or on the whole list when `itemId` is absent. */
  | (OnList & { type: 'set-due-date'; itemId?: ItemId })
  /** Ticked on or before its due date. `daysEarly` is 0 on the day itself. */
  | (OnItem & { type: 'met-due-date'; daysEarly: number })
  | (At & { type: 'made-friend' })
  | (OnList & { type: 'commented' })
  /** Written by the store itself when a weekly quest is finished. */
  | (At & { type: 'completed-quest'; questId: string; week: number });

export type RewardEventType = RewardEvent['type'];

/** What the log remembers about one list once its events have been folded. */
export interface ListMemory {
  /** Ticks still standing. Used only if the list has since been deleted. */
  ticks: number;
  /** What those ticks were worth. */
  points: number;
  /** Size of the list when it was last finished, if it was. */
  finished?: number;
}

/** Old events boiled down to totals, so the stored log stays small. */
export interface LogSummary {
  /** Randomiser picks taken, and how many of them scored (three a day do). */
  picks: number;
  picksScored: number;
  /** Picks that were then ticked off within two days. */
  picksKept: number;
  dueMet: number;
  dueMetScored: number;
  dueOnTheDay: number;
  dueWellAhead: number;
  datesSet: number;
  listsCreated: number;
  listsSaved: number;
  /** Checklists finished (at most one a day for each list). */
  checklistRuns: number;
  /** Quests finished, by week index. */
  quests: Record<string, number>;
  /** Week indexes in which something was ticked. */
  weeks: number[];
  lists: Record<CollectionId, ListMemory>;
}

export interface RewardsLog {
  summary: LogSummary;
  /** Newest last. */
  events: RewardEvent[];
}

/** Numbers only the backend knows. All optional; missing means none. */
export interface SocialCounts {
  friends?: number;
  /** Lists tracked together with a group. */
  groupLists?: number;
  comments?: number;
  /** Times other people have saved a list this user published. */
  savedByOthers?: number;
}

// ---------------------------------------------------------------------------
// What can be earned
// ---------------------------------------------------------------------------

/** From most to least often seen. Suggests how special the artwork should be. */
export type Rarity = 'common' | 'uncommon' | 'scarce' | 'rare';

/** The subject of a list, worked out from its traits. See `topics.ts`. */
export type Topic =
  | 'film'
  | 'series'
  | 'book'
  | 'album'
  | 'recipe'
  | 'restaurant'
  | 'country'
  | 'ground'
  | 'pub'
  | 'swim'
  | 'walk'
  | 'diy'
  | 'gift';

export interface TopicTraits {
  topic: Topic;
  /** Words that identify it, looked for in the wording's noun, then the title. */
  words: readonly string[];
  /** Words that rule it out ("theme" park is not a walk). */
  not?: readonly string[];
  /** Forms that imply it when no word does. */
  forms: readonly FormId[];
}

/** Which done things a badge counts. Every condition given must hold. */
export interface TraitMatch {
  topic?: Topic;
  tag?: string;
  /** A numeric fact. The first of `keys` that is present is used. */
  fact?: { keys: readonly string[]; atLeast?: number; below?: number };
  latitude?: { atLeast?: number; below?: number };
}

/** Totals `evaluate` keeps. Each badge or award watches one of them. */
export type TotalId =
  | 'ticks'
  | 'busy-days'
  | 'three-list-days'
  | 'lists-started'
  | 'lists-halfway'
  | 'lists-one-left'
  | 'lists-finished'
  | 'lists-of-20-finished'
  | 'sets-of-50-finished'
  | 'sets-of-150-finished'
  | 'topics'
  | 'topics-of-25'
  | 'kinds'
  | 'own-items'
  | 'shared-ticks'
  | 'ratings'
  | 'loved'
  | 'meh'
  | 'even-ratings'
  | 'notes'
  | 'long-notes'
  | 'rated-and-noted'
  | 'streak'
  | 'months-in-a-year'
  | 'full-years'
  | 'years'
  | 'anniversaries'
  | 'comebacks'
  | 'early-mornings'
  | 'small-hours'
  | 'leap-days'
  | 'new-years-days'
  | 'lists-created'
  | 'lists-saved'
  | 'picks'
  | 'picks-kept'
  | 'due-met'
  | 'due-on-the-day'
  | 'due-well-ahead'
  | 'checklist-runs'
  | 'quests'
  | 'perfect-weeks'
  | 'friends'
  | 'group-lists'
  | 'comments'
  | 'saved-by-others';

export type Measure =
  | { total: TotalId }
  /** Done things matching the traits. The same thing on two lists counts once. */
  | { count: TraitMatch }
  /** How many different sections, or values of a fact, those things cover. */
  | { spread: TraitMatch; across: 'group' | { fact: string } }
  /** Whole sections finished, of at least `size` items. */
  | { sections: { topic?: Topic; size: number } };

/** Drives which physical object the badge is drawn as. */
export type BadgeShape = 'stamp' | 'rosette' | 'ribbon' | 'enamel-pin';

export type BadgeFamily =
  | 'doing'
  | 'finishing'
  | 'variety'
  | 'opinions'
  | 'chance'
  | 'dates'
  | 'people'
  | 'calendar'
  | 'subjects';

export interface BadgeTier {
  goal: number;
  /** "I", "II", "III", or the badge's own word. Not shown for one-tier badges. */
  label: string;
  rarity: Rarity;
  /** Replaces the badge's `how` for this tier (usually the singular). */
  how?: string;
}

export interface Badge {
  id: string;
  name: string;
  family: BadgeFamily;
  shape: BadgeShape;
  /** How to earn it, imperative. `{n}` stands for the tier's goal. */
  how: string;
  /** A surprise: do not list it, or show it as a blank space, until earned. */
  hidden: boolean;
  measure: Measure;
  /** One or more, easiest first. */
  tiers: readonly BadgeTier[];
  /** Art direction: what to draw. Not for display. */
  art: string;
}

/** Rarer, one-off and bigger than a badge. Always a certificate or a cup. */
export interface Award {
  id: string;
  name: string;
  how: string;
  /** What the certificate says once earned. */
  citation: string;
  measure: Measure;
  goal: number;
  rarity: Rarity;
  art: string;
}

export interface Level {
  /** 1 to 30. */
  level: number;
  /** What the collection is kept in at this level. */
  name: string;
  /** One line to show when it is reached. */
  line: string;
  /** Points needed to reach it. */
  points: number;
}

/** How a title or avatar is come by. */
export type UnlockRule =
  | { by: 'free' }
  | { by: 'level'; level: number }
  /** `tier` counts from 1. */
  | { by: 'badge'; badgeId: string; tier: number }
  | { by: 'award'; awardId: string };

/** Shown under a username. */
export interface Title {
  id: string;
  name: string;
  rule: UnlockRule;
  rarity: Rarity;
}

export interface AvatarUnlock {
  id: string;
  name: string;
  rule: UnlockRule;
  rarity: Rarity;
  /** Art direction: what to draw. Not for display. */
  art: string;
}

// ---------------------------------------------------------------------------
// Where the user stands
// ---------------------------------------------------------------------------

export interface LevelProgress extends Level {
  /** Points earned since reaching this level. */
  into: number;
  /** Points between this level and the next; 0 at the top level. */
  span: number;
  /** 0 to 1; 1 at the top level. */
  fraction: number;
  next: Level | null;
}

export type StreakWeek = {
  /** Week index (see `calendar.ts`); `weekStart(week)` gives its Monday. */
  week: number;
  /**
   * - `ticked`: something was ticked off.
   * - `rest`: nothing was, and it was forgiven. The streak carried on.
   * - `quiet`: nothing was, and there was no streak or the streak ended.
   * - `open`: this week, still to be decided.
   */
  state: 'ticked' | 'rest' | 'quiet' | 'open';
};

export interface Streak {
  /** Ticked weeks in the present run. Rest weeks keep it going but do not add. */
  current: number;
  longest: number;
  /** Something has been ticked this week. */
  thisWeek: boolean;
  /** This month's rest week has not been used. */
  restAvailable: boolean;
  /** The last 12 weeks, oldest first, this week last. */
  recent: StreakWeek[];
}

export interface TierProgress {
  /** Counts from 1. */
  tier: number;
  label: string;
  goal: number;
  rarity: Rarity;
  /** The finished sentence, with the number filled in. */
  how: string;
  earned: boolean;
  /** When it was reached, if known. May be long before the app was installed. */
  earnedAt?: number;
}

export interface BadgeProgress {
  id: string;
  /** Best tier earned; 0 for none. */
  tier: number;
  /** Where the user is now, on the way to the next tier. */
  value: number;
  tiers: TierProgress[];
}

export interface AwardProgress {
  id: string;
  earned: boolean;
  earnedAt?: number;
  value: number;
  goal: number;
}

export type UnlockKind = 'badge' | 'award' | 'level' | 'title' | 'avatar';

/** Everything a screen needs to announce something newly earned. */
export interface Unlock {
  /**
   * Stable and unique: `badge:well-stamped:2`, `award:the-long-haul`,
   * `level:7`, `title:critic`, `avatar:owl-with-popcorn`.
   */
  id: string;
  kind: UnlockKind;
  /** Id in the matching catalogue (the level number, as text, for levels). */
  refId: string;
  /** For badges only; counts from 1. */
  tier?: number;
  /** Ready to show, tier included: "Well Stamped II". */
  name: string;
  /** How it was earned, one sentence. */
  how: string;
  rarity: Rarity;
  /** When it was reached, if known. */
  at?: number;
  /**
   * Lesser unlocks this one speaks for (tiers I and II when III is announced;
   * the levels jumped over). Acknowledging this acknowledges them too.
   */
  covers: string[];
}

/** Where the points came from. The parts add up to the total. */
export interface PointsBreakdown {
  ticks: number;
  ratings: number;
  notes: number;
  finishedLists: number;
  picks: number;
  dueDates: number;
  checklists: number;
  quests: number;
}

export interface RewardsState {
  points: number;
  breakdown: PointsBreakdown;
  level: LevelProgress;
  streak: Streak;
  /** Every badge in catalogue order, earned or not, hidden ones included. */
  badges: BadgeProgress[];
  /** Every award in catalogue order. */
  awards: AwardProgress[];
  /** Ids of the titles that may be chosen, in catalogue order. */
  titles: string[];
  /** Ids of the avatars that may be chosen, in catalogue order. */
  avatars: string[];
  /** Everything earned so far. Free titles and avatars are not in it. */
  unlocks: Unlock[];
  /** Headline numbers for a profile. */
  counts: {
    ticks: number;
    ratings: number;
    notes: number;
    listsStarted: number;
    listsFinished: number;
    badges: number;
    awards: number;
  };
}

export interface EvaluateInput {
  collections: readonly Collection[];
  trackers: Readonly<Record<CollectionId, Tracker>>;
  log?: RewardsLog;
  social?: SocialCounts;
  /**
   * Unlocks the user has already been shown, by unlock id, with when. They stay
   * theirs even if what earned them is later unticked or deleted.
   */
  kept?: Readonly<Record<string, number>>;
  now: Date;
  timeZone: TimeZone;
}

// ---------------------------------------------------------------------------
// Weekly quests
// ---------------------------------------------------------------------------

export type QuestKind =
  | 'tick-from-list'
  | 'tick-next-up'
  | 'tick-any'
  | 'tick-two-lists'
  | 'finish-section'
  | 'finish-list'
  | 'finish-checklist'
  | 'rate'
  | 'note'
  | 'pick'
  | 'set-date'
  | 'add-items'
  | 'create-list'
  | 'save-list';

/**
 * One small thing to do this week. Holds ids and numbers only; its sentence is
 * made when it is shown (`questText`), so a renamed list reads correctly.
 */
export interface Quest {
  id: string;
  week: number;
  kind: QuestKind;
  /** How many are needed. */
  goal: number;
  collectionId?: CollectionId;
  /** The only items that count, when it matters which. */
  itemIds?: ItemId[];
}

export interface QuestProgress {
  /** Never more than `goal`. */
  value: number;
  goal: number;
  done: boolean;
}

export type { ListKind };

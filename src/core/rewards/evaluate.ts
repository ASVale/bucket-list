/**
 * Works out everything a user has earned, from nothing, every time.
 *
 * One pass gathers every done thing; they are put in date order; a second pass
 * walks them once and adds to running totals, noting when each total went up.
 * A badge is then just "has this total reached that number, and when did it?".
 */
import type { Collection, Item, ListKind } from '../types';

import { dateOfDay, dayIndex, minuteOfDay, weekOfDay, weekStart, zoneOffset } from './calendar';
import {
  AVATARS,
  AWARDS,
  awardById,
  badgeById,
  badgeName,
  BADGES,
  howTo,
  TITLES,
} from './catalogue';
import { LEVELS, levelFor } from './levels';
import { digestLog, emptyLog } from './log';
import { finishPoints, POINTS, SMALLEST_LIST, tickPoints } from './points';
import { weeklyStreak } from './streak';
import { numericFact, topicOf } from './topics';
import type {
  AwardProgress,
  BadgeProgress,
  EvaluateInput,
  Measure,
  Rarity,
  RewardsState,
  Topic,
  TotalId,
  TraitMatch,
  Unlock,
  UnlockKind,
  UnlockRule,
} from './types';

const LONG_NOTE = 280;
const COMEBACK_DAYS = 60;

// ---------------------------------------------------------------------------
// Totals
// ---------------------------------------------------------------------------

interface Tally {
  value: number;
  /** When it went up, oldest first. Any without a date came before these. */
  times: number[];
  /** Where the user is on the way to more, when that is not `value`. */
  toward?: number;
}

const newTally = (): Tally => ({ value: 0, times: [] });

function hit(tally: Tally, at: number) {
  tally.value += 1;
  if (!Number.isNaN(at)) tally.times.push(at);
}

type Totals = Record<TotalId, Tally>;

const TOTAL_IDS: readonly TotalId[] = [
  'ticks', 'busy-days', 'three-list-days', 'lists-started', 'lists-halfway', 'lists-one-left',
  'lists-finished', 'lists-of-20-finished', 'sets-of-50-finished', 'sets-of-150-finished',
  'topics', 'topics-of-25', 'kinds', 'own-items', 'shared-ticks', 'ratings', 'loved', 'meh',
  'even-ratings', 'notes', 'long-notes', 'rated-and-noted', 'streak', 'months-in-a-year',
  'full-years', 'years', 'anniversaries', 'comebacks', 'early-mornings', 'small-hours',
  'leap-days', 'new-years-days', 'lists-created', 'lists-saved', 'picks', 'picks-kept',
  'due-met', 'due-on-the-day', 'due-well-ahead', 'checklist-runs', 'quests', 'perfect-weeks',
  'friends', 'group-lists', 'comments', 'saved-by-others',
];

const newTotals = () =>
  Object.fromEntries(TOTAL_IDS.map((id) => [id, newTally()])) as unknown as Totals;

/** When the tally reached `goal`, if known. */
function reachedAt(tally: Tally, goal: number): number | undefined {
  return tally.times[goal - 1 - (tally.value - tally.times.length)];
}

// ---------------------------------------------------------------------------
// Measures, sorted once by the subject they care about
// ---------------------------------------------------------------------------

interface TraitCounter {
  key: string;
  match: TraitMatch;
  /** For a spread: what to collect different values of. */
  across?: 'group' | { fact: string };
}

const keyOf = (measure: Measure) => JSON.stringify(measure);
const measures = [...BADGES, ...AWARDS].map(({ measure }) => measure);
const measureKeys = new Map(measures.map((measure) => [measure, keyOf(measure)]));
const counters = new Map<Topic | 'any', TraitCounter[]>();
const sectionMeasures = new Map<string, { topic?: Topic; size: number }>();

for (const measure of measures) {
  const key = keyOf(measure);
  if ('sections' in measure) sectionMeasures.set(key, measure.sections);
  if (!('count' in measure) && !('spread' in measure)) continue;
  const match = 'count' in measure ? measure.count : measure.spread;
  const across = 'spread' in measure ? measure.across : undefined;
  const group = counters.get(match.topic ?? 'any') ?? [];
  if (!group.some((counter) => counter.key === key)) group.push({ key, match, across });
  counters.set(match.topic ?? 'any', group);
}

const within = (value: number | undefined, range: { atLeast?: number; below?: number }) =>
  value !== undefined &&
  (range.atLeast === undefined || value >= range.atLeast) &&
  (range.below === undefined || value < range.below);

/** Whether an item has the traits. The topic has already been checked. */
function matches(item: Item, { tag, fact, latitude }: TraitMatch): boolean {
  if (tag && !item.tags?.includes(tag)) return false;
  if (fact && !within(numericFact(item.facts, fact.keys), fact)) return false;
  if (latitude && !within(item.lat, latitude)) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Evaluate
// ---------------------------------------------------------------------------

interface ListContext {
  collection: Collection;
  topic: Topic | null;
  /** Lists that grow for ever, and those that start again, are never finished. */
  endless: boolean;
  size: number;
  doneTotal: number;
  /** Done so far in the date-ordered walk. */
  run: number;
  sections: Map<string, { size: number; run: number }>;
}

interface Done {
  /** When it was done; NaN if unknown. */
  at: number;
  list: ListContext;
  item: Item;
  /** Typed in by the user. */
  own: boolean;
  sentiment?: string;
  noteLength: number;
}

const order = (a: Done, b: Done) => {
  const [x, y] = [Number.isNaN(a.at) ? -Infinity : a.at, Number.isNaN(b.at) ? -Infinity : b.at];
  return x < y ? -1 : x > y ? 1 : 0;
};

export function evaluate(input: EvaluateInput): RewardsState {
  const { collections, trackers, log = emptyLog(), social = {}, kept = {} } = input;
  const nowMs = input.now.getTime();
  const offset = zoneOffset(input.timeZone);
  const today = dayIndex(nowMs, offset);
  const digest = digestLog(log, input.timeZone);
  const { summary } = digest;

  const tallies = new Map<string, Tally>();
  const tally = (key: string): Tally => {
    let found = tallies.get(key);
    if (!found) tallies.set(key, (found = newTally()));
    return found;
  };
  const totals = newTotals();

  // 1. Gather every done thing.
  const done: Done[] = [];
  const lists: ListContext[] = [];
  const weeks = new Set(summary.weeks);
  const present = new Set<string>();
  let tickScore = 0;
  let finishScore = 0;
  /** Ticks the log does not hold are spread by the day they were done. */
  const unloggedPerDay = new Map<number, number>();

  for (const collection of collections) {
    present.add(collection.id);
    const tracker = trackers[collection.id];
    if (!tracker) continue;
    const isChecklist = collection.kind === 'checklist';
    const logged = digest.ticks.get(collection.id);
    const list: ListContext = {
      collection,
      topic: topicOf(collection),
      endless: collection.kind === 'record' || isChecklist,
      size: 0,
      doneTotal: 0,
      run: 0,
      sections: new Map(),
    };
    lists.push(list);

    const visit = (item: Item, own: boolean) => {
      list.size += 1;
      if (item.group) {
        const section = list.sections.get(item.group);
        if (section) section.size += 1;
        else list.sections.set(item.group, { size: 1, run: 0 });
      }
      const entry = tracker.entries[item.id];
      if (entry?.status !== 'done') return;
      list.doneTotal += 1;
      const tick = logged?.get(item.id);
      const parsed = entry.doneAt ? Date.parse(entry.doneAt) : NaN;
      const at = Math.min(Number.isNaN(parsed) ? (tick?.at ?? NaN) : parsed, nowMs);
      if (!Number.isNaN(at)) weeks.add(weekOfDay(dayIndex(at, offset)));
      if (isChecklist) return;
      if (tick) {
        tickScore += tick.points;
      } else {
        const day = Number.isNaN(at) ? -1e9 : dayIndex(at, offset);
        const nth = (unloggedPerDay.get(day) ?? 0) + 1;
        unloggedPerDay.set(day, nth);
        tickScore += tickPoints(nth);
      }
      done.push({
        at,
        list,
        item,
        own,
        sentiment: entry.sentiment,
        noteLength: entry.note?.length ?? 0,
      });
    };
    for (const item of collection.items) visit(item, false);
    for (const item of tracker.customItems) visit(item, true);
  }

  // 2. Lists that have been deleted: only the log remembers them.
  const ghostTimes: number[] = [];
  for (const [id, memory] of Object.entries(summary.lists)) {
    if (present.has(id)) continue;
    totals.ticks.value += memory.ticks;
    if (memory.ticks > 0) totals['lists-started'].value += 1;
    tickScore += memory.points;
    for (const tick of digest.ticks.get(id)?.values() ?? []) {
      if (tick.standing) ghostTimes.push(tick.at);
    }
    if (memory.finished) {
      totals['lists-finished'].value += 1;
      if (memory.finished >= 20) totals['lists-of-20-finished'].value += 1;
      finishScore += finishPoints(memory.finished);
    }
  }

  // 3. Walk them in the order they were done.
  done.sort(order);
  walk(done, offset, today, totals, tally);
  if (ghostTimes.length > 0) {
    // Their number is already in the value; only the dates are missing.
    const { times } = totals.ticks;
    times.push(...ghostTimes);
    times.sort((a, b) => a - b);
  }

  // 4. What can only be said about a list as it stands.
  for (const { collection, endless, size, doneTotal } of lists) {
    if (endless) continue;
    const finished = summary.lists[collection.id]?.finished ?? 0;
    if (size >= SMALLEST_LIST && doneTotal === size) {
      finishScore += finishPoints(size);
    } else if (finished > 0 && doneTotal >= finished) {
      // Finished once, and added to since. That does not undo it.
      finishScore += finishPoints(finished);
      totals['lists-finished'].value += 1;
      if (finished >= 20) totals['lists-of-20-finished'].value += 1;
      if (collection.kind === 'set' && finished >= 50) totals['sets-of-50-finished'].value += 1;
      if (collection.kind === 'set' && finished >= 150) totals['sets-of-150-finished'].value += 1;
    }
    if (size >= 20 && size - doneTotal === 1) totals['lists-one-left'].value += 1;
  }

  // 5. The streak, and what only the log or the backend knows.
  const { reached, ...streak } = weeklyStreak(weeks, weekOfDay(today));
  totals.streak = {
    value: reached.length,
    times: reached.map((week) => weekStart(week) * 86_400_000),
    toward: streak.current,
  };
  const questsDone = Object.values(summary.quests);
  const fromLog: [TotalId, number][] = [
    ['picks', summary.picks],
    ['picks-kept', summary.picksKept],
    ['due-met', summary.dueMet],
    ['due-on-the-day', summary.dueOnTheDay],
    ['due-well-ahead', summary.dueWellAhead],
    ['lists-created', summary.listsCreated],
    ['lists-saved', summary.listsSaved],
    ['checklist-runs', summary.checklistRuns],
    ['quests', questsDone.reduce((sum, n) => sum + n, 0)],
    ['perfect-weeks', questsDone.filter((n) => n >= 3).length],
    ['friends', social.friends ?? 0],
    ['group-lists', social.groupLists ?? 0],
    ['comments', social.comments ?? 0],
    ['saved-by-others', social.savedByOthers ?? 0],
  ];
  for (const [id, value] of fromLog) totals[id] = { value, times: digest.times[id] ?? [] };

  // 6. Points and level.
  const breakdown = {
    ticks: tickScore,
    ratings: totals.ratings.value * POINTS.rating,
    notes: totals.notes.value * POINTS.note,
    finishedLists: finishScore,
    picks: summary.picksScored * POINTS.pick,
    dueDates: summary.dueMetScored * POINTS.dueDate,
    checklists: summary.checklistRuns * POINTS.checklist,
    quests: totals.quests.value * POINTS.quest,
  };
  const points = Object.values(breakdown).reduce((sum, part) => sum + part, 0);
  const level = levelFor(points);

  // 7. Badges and awards.
  const read = (measure: Measure): Tally =>
    'total' in measure
      ? totals[measure.total]
      : (tallies.get(measureKeys.get(measure)!) ?? newTally());

  const badges = BADGES.map((badge): BadgeProgress => {
    const measured = read(badge.measure);
    let tier = 0;
    const tiers = badge.tiers.map(({ goal, label, rarity }, index) => {
      const keptAt = kept[unlockId.badge(badge.id, index + 1)];
      const earned = measured.value >= goal || keptAt !== undefined;
      if (earned) tier = index + 1;
      const at = earned ? (reachedAt(measured, goal) ?? keptAt) : undefined;
      return {
        tier: index + 1,
        label,
        goal,
        rarity,
        how: howTo(badge, index + 1),
        earned,
        ...(at === undefined ? {} : { earnedAt: at }),
      };
    });
    // A higher tier kept from before means the lower ones were earned too.
    for (const step of tiers) step.earned ||= step.tier < tier;
    return { id: badge.id, tier, value: measured.toward ?? measured.value, tiers };
  });

  const awards = AWARDS.map((award): AwardProgress => {
    const measured = read(award.measure);
    const keptAt = kept[unlockId.award(award.id)];
    const earned = measured.value >= award.goal || keptAt !== undefined;
    const at = earned ? (reachedAt(measured, award.goal) ?? keptAt) : undefined;
    return {
      id: award.id,
      earned,
      ...(at === undefined ? {} : { earnedAt: at }),
      value: measured.toward ?? measured.value,
      goal: award.goal,
    };
  });

  // 8. What those open.
  const tierOf = new Map(badges.map((badge) => [badge.id, badge.tier]));
  const won = new Set(awards.filter((award) => award.earned).map((award) => award.id));
  const allowed = (rule: UnlockRule): boolean => {
    switch (rule.by) {
      case 'free':
        return true;
      case 'level':
        return level.level >= rule.level;
      case 'badge':
        return (tierOf.get(rule.badgeId) ?? 0) >= rule.tier;
      case 'award':
        return won.has(rule.awardId);
    }
  };
  const titles = TITLES.filter(
    ({ id, rule }) => allowed(rule) || kept[unlockId.title(id)] !== undefined,
  );
  const avatars = AVATARS.filter(
    ({ id, rule }) => allowed(rule) || kept[unlockId.avatar(id)] !== undefined,
  );

  return {
    points,
    breakdown,
    level,
    streak,
    badges,
    awards,
    titles: titles.map(({ id }) => id),
    avatars: avatars.map(({ id }) => id),
    unlocks: [
      ...badges.flatMap(badgeUnlocks),
      ...awards.filter(({ earned }) => earned).map(awardUnlock),
      ...LEVELS.slice(1, level.level).map(levelUnlock),
      ...titles.filter(isEarned).map((title) => openedUnlock('title', title)),
      ...avatars.filter(isEarned).map((avatar) => openedUnlock('avatar', avatar)),
    ],
    counts: {
      ticks: totals.ticks.value,
      ratings: totals.ratings.value,
      notes: totals.notes.value,
      listsStarted: totals['lists-started'].value,
      listsFinished: totals['lists-finished'].value,
      badges: badges.filter(({ tier }) => tier > 0).length,
      awards: won.size,
    },
  };
}

/** The date-ordered walk that builds every total about things done. */
function walk(
  done: readonly Done[],
  offset: (ms: number) => number,
  today: number,
  totals: Totals,
  tally: (key: string) => Tally,
) {
  const seen = new Set<string>();
  const spreads = new Map<string, Set<string | number>>();
  const topicCounts = new Map<Topic, number>();
  const kinds = new Set<ListKind>();
  const verdicts = { loved: 0, liked: 0, meh: 0 };
  const months = new Map<number, Set<number>>();

  let day = NaN;
  let date = { year: 0, month: 0, day: 0 };
  let first: { year: number; month: number; day: number } | null = null;
  let onDay = 0;
  let listsOnDay = new Set<ListContext>();
  let bestMonths = 0;

  for (const { at, list, item, own, sentiment, noteLength } of done) {
    const { collection, topic } = list;
    hit(totals.ticks, at);

    // The calendar.
    if (!Number.isNaN(at)) {
      const thisDay = dayIndex(at, offset);
      if (thisDay !== day) {
        if (thisDay - day >= COMEBACK_DAYS) hit(totals.comebacks, at);
        day = thisDay;
        date = dateOfDay(day);
        onDay = 0;
        listsOnDay = new Set();
        const { year, month } = date;
        const seenMonths = months.get(year) ?? new Set();
        if (!months.has(year)) {
          months.set(year, seenMonths);
          hit(totals.years, at);
        }
        if (!seenMonths.has(month)) {
          seenMonths.add(month);
          if (seenMonths.size > bestMonths) {
            bestMonths = seenMonths.size;
            hit(totals['months-in-a-year'], at);
          }
          if (seenMonths.size === 12) hit(totals['full-years'], at);
        }
        if (month === 2 && date.day === 29) hit(totals['leap-days'], at);
        if (month === 1 && date.day === 1) hit(totals['new-years-days'], at);
        first ??= date;
        if (year > first.year && month === first.month && date.day === first.day) {
          hit(totals.anniversaries, at);
        }
      }
      if (++onDay === 2) hit(totals['busy-days'], at);
      if (!listsOnDay.has(list)) {
        listsOnDay.add(list);
        if (listsOnDay.size === 3) hit(totals['three-list-days'], at);
      }
      // Exactly midnight (here or in UTC) means "a date with no time".
      const minute = minuteOfDay(at, offset);
      if (minute !== 0 && at % 86_400_000 !== 0) {
        if (minute < 240) hit(totals['small-hours'], at);
        else if (minute < 420) hit(totals['early-mornings'], at);
      }
    }

    // The list.
    list.run += 1;
    if (list.run === 1) hit(totals['lists-started'], at);
    if (!kinds.has(collection.kind)) {
      kinds.add(collection.kind);
      hit(totals.kinds, at);
    }
    if (collection.sharedWith) hit(totals['shared-ticks'], at);
    if (own) hit(totals['own-items'], at);
    if (!list.endless) {
      const { run, size } = list;
      if (size >= 10 && run === Math.ceil(size / 2)) hit(totals['lists-halfway'], at);
      if (size >= SMALLEST_LIST && run === size) {
        hit(totals['lists-finished'], at);
        if (size >= 20) hit(totals['lists-of-20-finished'], at);
        if (collection.kind === 'set' && size >= 50) hit(totals['sets-of-50-finished'], at);
        if (collection.kind === 'set' && size >= 150) hit(totals['sets-of-150-finished'], at);
      }
      const section = item.group ? list.sections.get(item.group) : undefined;
      if (section && ++section.run === section.size) {
        for (const [key, wanted] of sectionMeasures) {
          if (section.size >= wanted.size && (!wanted.topic || wanted.topic === topic)) {
            hit(tally(key), at);
          }
        }
      }
    }

    // What the user made of it.
    if (sentiment === 'loved' || sentiment === 'liked' || sentiment === 'meh') {
      hit(totals.ratings, at);
      if (sentiment !== 'liked') hit(totals[sentiment], at);
      verdicts[sentiment] += 1;
      if (Math.min(verdicts.loved, verdicts.liked, verdicts.meh) > totals['even-ratings'].value) {
        hit(totals['even-ratings'], at);
      }
    }
    if (noteLength > 0) {
      hit(totals.notes, at);
      if (noteLength >= LONG_NOTE) hit(totals['long-notes'], at);
      if (sentiment) hit(totals['rated-and-noted'], at);
    }

    // The subject. The same country on two lists is still one country.
    if (topic) {
      const thing = `${topic}|${item.title.toLowerCase()}`;
      if (!seen.has(thing)) {
        seen.add(thing);
        const count = (topicCounts.get(topic) ?? 0) + 1;
        topicCounts.set(topic, count);
        if (count === 1) hit(totals.topics, at);
        if (count === 25) hit(totals['topics-of-25'], at);
        apply(counters.get(topic), item, at);
      }
    }
    apply(counters.get('any'), item, at);
  }
  totals['months-in-a-year'].toward = months.get(dateOfDay(today).year)?.size ?? 0;

  function apply(group: TraitCounter[] | undefined, item: Item, at: number) {
    for (const { key, match, across } of group ?? []) {
      if (!matches(item, match)) continue;
      if (across) {
        const value = across === 'group' ? item.group : item.facts?.[across.fact];
        if (value === undefined) continue;
        let values = spreads.get(key);
        if (!values) spreads.set(key, (values = new Set()));
        if (values.has(value)) continue;
        values.add(value);
      }
      hit(tally(key), at);
    }
  }
}

// ---------------------------------------------------------------------------
// Unlocks
// ---------------------------------------------------------------------------

/** How unlock ids are spelt. */
export const unlockId = {
  badge: (id: string, tier: number) => `badge:${id}:${tier}`,
  award: (id: string) => `award:${id}`,
  level: (level: number) => `level:${level}`,
  title: (id: string) => `title:${id}`,
  avatar: (id: string) => `avatar:${id}`,
};

const isEarned = ({ rule }: { rule: UnlockRule }) => rule.by !== 'free';

function badgeUnlocks({ id, tiers }: BadgeProgress): Unlock[] {
  const badge = badgeById(id)!;
  return tiers
    .filter(({ earned }) => earned)
    .map(({ tier, how, rarity, earnedAt }) => ({
      id: unlockId.badge(id, tier),
      kind: 'badge',
      refId: id,
      tier,
      name: badgeName(badge, tier),
      how,
      rarity,
      ...(earnedAt === undefined ? {} : { at: earnedAt }),
      covers: [],
    }));
}

function awardUnlock({ id, earnedAt }: AwardProgress): Unlock {
  const { name, how, rarity } = awardById(id)!;
  return {
    id: unlockId.award(id),
    kind: 'award',
    refId: id,
    name,
    how,
    rarity,
    ...(earnedAt === undefined ? {} : { at: earnedAt }),
    covers: [],
  };
}

function levelUnlock({ level, name, points }: (typeof LEVELS)[number]): Unlock {
  const rarity: Rarity =
    level <= 10 ? 'common' : level <= 20 ? 'uncommon' : level < LEVELS.length ? 'scarce' : 'rare';
  return {
    id: unlockId.level(level),
    kind: 'level',
    refId: String(level),
    name,
    how: `Reach ${points} points.`,
    rarity,
    covers: [],
  };
}

function openedUnlock(
  kind: 'title' | 'avatar',
  { id, name, rule, rarity }: { id: string; name: string; rule: UnlockRule; rarity: Rarity },
): Unlock {
  return { id: unlockId[kind](id), kind, refId: id, name, how: openedBy(rule), rarity, covers: [] };
}

function openedBy(rule: UnlockRule): string {
  switch (rule.by) {
    case 'free':
      return 'Yours from the start.';
    case 'level':
      return `Comes with level ${rule.level}, ${LEVELS[rule.level - 1].name}.`;
    case 'badge':
      return `Comes with ${badgeName(badgeById(rule.badgeId)!, rule.tier)}.`;
    case 'award':
      return `Comes with ${awardById(rule.awardId)!.name}.`;
  }
}

const KIND_ORDER: UnlockKind[] = ['award', 'badge', 'level', 'title', 'avatar'];
const RARITY_ORDER: Rarity[] = ['rare', 'scarce', 'uncommon', 'common'];

/**
 * Put unlocks in the order to announce them: what was won first (awards, then
 * badges, rarest first), then the level, then what those opened (titles,
 * avatars). Several tiers of one badge, or several levels, become one
 * announcement that `covers` the rest.
 */
export function toAnnounce(unlocks: readonly Unlock[]): Unlock[] {
  const best = new Map<string, Unlock>();
  const rank = (unlock: Unlock) => unlock.tier ?? (unlock.kind === 'level' ? Number(unlock.refId) : 0);
  for (const unlock of unlocks) {
    const group = unlock.kind === 'level' ? 'level' : `${unlock.kind}:${unlock.refId}`;
    const other = best.get(group);
    if (!other) {
      best.set(group, unlock);
      continue;
    }
    const [more, less] = rank(unlock) > rank(other) ? [unlock, other] : [other, unlock];
    best.set(group, { ...more, covers: [...more.covers, less.id, ...less.covers] });
  }
  // Array.prototype.sort is stable, so ties stay in catalogue order.
  return [...best.values()].sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity),
  );
}

/** What `after` has that `before` did not, ready to announce. */
export function diff(before: RewardsState, after: RewardsState): Unlock[] {
  return pending(after, new Set(before.unlocks.map(({ id }) => id)));
}

/** Everything earned whose id is not in `announced`, ready to announce. */
export function pending(state: RewardsState, announced: ReadonlySet<string>): Unlock[] {
  return toAnnounce(state.unlocks.filter(({ id }) => !announced.has(id)));
}

/** A year in review: plain data for a screen to make something lovely of. */
import { allItems } from '../tracker';
import { scoreOf } from '../rating';
import type { Collection, CollectionId, Item, ItemId, Sentiment, Tracker } from '../types';

import { dateOfDay, dayIndex, dayOfDate, weekOfDay, zoneOffset, type TimeZone } from './calendar';
import { toAnnounce } from './evaluate';
import { weeklyStreak } from './streak';
import { FACT, numericFact, topicOf } from './topics';
import type { RewardsState, Topic, Unlock } from './types';

/** One thing done, with enough to show it and to open it. */
export interface Moment {
  collectionId: CollectionId;
  itemId: ItemId;
  title: string;
  listTitle: string;
  /** When it was done. */
  at: number;
  sentiment?: Sentiment;
  /** Out of 10, if rated. */
  score?: number;
}

export type SuperlativeId =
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

export interface Superlative extends Moment {
  id: SuperlativeId;
  /** Heading: "Coldest swim". */
  label: string;
  value: number;
  /** Ready to show: "11°C", "2 h 35 min", "1942", "51.5° N". */
  display: string;
}

export interface YearReview {
  year: number;
  /** Things done. Shopping and packing lists are left out throughout. */
  total: number;
  previousTotal: number;
  /** Lists with something done this year, most first. */
  byList: {
    collectionId: CollectionId;
    title: string;
    done: number;
    /** Its first ever tick was this year. */
    startedThisYear: boolean;
    /** Its last item was ticked this year. */
    finishedThisYear: boolean;
  }[];
  bySubject: { topic: Topic; done: number }[];
  /** Twelve counts, January first. */
  byMonth: number[];
  /** Month (1 to 12) with the most; the earlier one if tied. Null if none. */
  busiestMonth: number | null;
  /** The best single day, if it had two or more things. */
  busiestDay: { at: number; done: number } | null;
  /** Up to five, highest score first. */
  bestRated: Moment[];
  first: Moment | null;
  last: Moment | null;
  rated: number;
  loved: number;
  noted: number;
  /** Weeks with something in them, and the best run of them. */
  activeWeeks: number;
  longestStreak: number;
  /** Badges and awards reached this year, highest tier of each. */
  unlocks: Unlock[];
  /** Only those with at least two things to compare. */
  superlatives: Superlative[];
}

export interface YearInput {
  year: number;
  collections: readonly Collection[];
  trackers: Readonly<Record<CollectionId, Tracker>>;
  /** From `evaluate`; only its unlocks are used. */
  state: Pick<RewardsState, 'unlocks'>;
  timeZone: TimeZone;
}

interface Contest {
  id: SuperlativeId;
  label: string;
  topic?: Topic;
  read(item: Item): number | undefined;
  best: 'highest' | 'lowest';
  display(value: number): string;
}

const duration = (minutes: number) => {
  const [hours, rest] = [Math.floor(minutes / 60), Math.round(minutes % 60)];
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};
const latitude = (value: number) =>
  `${(Math.round(Math.abs(value) * 10) / 10).toFixed(1)}° ${value < 0 ? 'S' : 'N'}`;
const fact = (keys: readonly string[]) => (item: Item) => numericFact(item.facts, keys);

const CONTESTS: readonly Contest[] = [
  { id: 'coldest-swim', label: 'Coldest swim', topic: 'swim', read: fact(FACT.tempC), best: 'lowest', display: (n) => `${n}°C` },
  { id: 'warmest-swim', label: 'Warmest swim', topic: 'swim', read: fact(FACT.tempC), best: 'highest', display: (n) => `${n}°C` },
  { id: 'longest-film', label: 'Longest film', topic: 'film', read: fact(FACT.minutes), best: 'highest', display: duration },
  { id: 'oldest-film', label: 'Oldest film', topic: 'film', read: fact(FACT.year), best: 'lowest', display: String },
  { id: 'longest-cook', label: 'Longest in the kitchen', topic: 'recipe', read: fact(FACT.minutes), best: 'highest', display: duration },
  { id: 'quickest-cook', label: 'Quickest supper', topic: 'recipe', read: fact(FACT.minutes), best: 'lowest', display: duration },
  { id: 'thickest-book', label: 'Thickest book', topic: 'book', read: fact(FACT.pages), best: 'highest', display: (n) => `${n} pages` },
  { id: 'highest-climb', label: 'Highest up', topic: 'walk', read: fact(FACT.height), best: 'highest', display: (n) => `${n} m` },
  { id: 'furthest-north', label: 'Furthest north', read: (item) => item.lat, best: 'highest', display: latitude },
  { id: 'furthest-south', label: 'Furthest south', read: (item) => item.lat, best: 'lowest', display: latitude },
];

export function yearInReview({
  year,
  collections,
  trackers,
  state,
  timeZone,
}: YearInput): YearReview {
  const offset = zoneOffset(timeZone);
  const firstDay = dayOfDate(year, 1, 1);
  const lastDay = dayOfDate(year + 1, 1, 1) - 1;
  const inYear = (ms: number) => {
    const day = dayIndex(ms, offset);
    return day >= firstDay && day <= lastDay;
  };

  const moments: { moment: Moment; item: Item; topic: Topic | null; day: number; noted: boolean }[] = [];
  const byList: YearReview['byList'] = [];
  const subjects = new Map<Topic, number>();
  let previousTotal = 0;

  for (const collection of collections) {
    const tracker = trackers[collection.id];
    if (!tracker || collection.kind === 'checklist') continue;
    const topic = topicOf(collection);
    const items = allItems(collection, tracker);
    let [done, doneEver, earliest, latest] = [0, 0, Infinity, -Infinity];
    for (const item of items) {
      const entry = tracker.entries[item.id];
      if (entry?.status !== 'done') continue;
      doneEver += 1;
      const at = Date.parse(entry.doneAt ?? '');
      if (Number.isNaN(at)) continue;
      earliest = Math.min(earliest, at);
      latest = Math.max(latest, at);
      const day = dayIndex(at, offset);
      if (day < firstDay && dateOfDay(day).year === year - 1) previousTotal += 1;
      if (day < firstDay || day > lastDay) continue;
      done += 1;
      const score = scoreOf(tracker.ratings, item.id);
      moments.push({
        item,
        topic,
        day,
        noted: Boolean(entry.note),
        moment: {
          collectionId: collection.id,
          itemId: item.id,
          title: item.title,
          listTitle: collection.title,
          at,
          ...(entry.sentiment ? { sentiment: entry.sentiment } : {}),
          ...(score === undefined ? {} : { score }),
        },
      });
    }
    if (done === 0) continue;
    if (topic) subjects.set(topic, (subjects.get(topic) ?? 0) + done);
    byList.push({
      collectionId: collection.id,
      title: collection.title,
      done,
      startedThisYear: inYear(earliest),
      finishedThisYear:
        collection.kind !== 'record' && doneEver === items.length && inYear(latest),
    });
  }

  moments.sort((a, b) => a.moment.at - b.moment.at);
  const byMonth = Array.from({ length: 12 }, () => 0);
  const perDay = new Map<number, { at: number; done: number }>();
  for (const { day, moment } of moments) {
    byMonth[dateOfDay(day).month - 1] += 1;
    const sameDay = perDay.get(day);
    if (sameDay) sameDay.done += 1;
    else perDay.set(day, { at: moment.at, done: 1 });
  }
  const busiest = [...perDay.values()].reduce<{ at: number; done: number } | null>(
    (best, one) => (one.done > (best?.done ?? 1) ? one : best),
    null,
  );
  const weeks = new Set(moments.map(({ day }) => weekOfDay(day)));

  const superlatives = CONTESTS.flatMap((contest): Superlative[] => {
    const entrants = moments.flatMap(({ item, topic, moment }) => {
      const value = !contest.topic || contest.topic === topic ? contest.read(item) : undefined;
      return value === undefined ? [] : [{ moment, value }];
    });
    if (entrants.length < 2) return [];
    const winner = entrants.reduce((best, one) =>
      (contest.best === 'highest' ? one.value > best.value : one.value < best.value) ? one : best,
    );
    const { id, label, display } = contest;
    return [{ ...winner.moment, id, label, value: winner.value, display: display(winner.value) }];
  });

  return {
    year,
    total: moments.length,
    previousTotal,
    byList: byList.sort((a, b) => b.done - a.done),
    bySubject: [...subjects].map(([topic, done]) => ({ topic, done })).sort((a, b) => b.done - a.done),
    byMonth,
    busiestMonth: moments.length > 0 ? byMonth.indexOf(Math.max(...byMonth)) + 1 : null,
    busiestDay: busiest,
    bestRated: moments
      .map(({ moment }) => moment)
      .filter(({ score }) => score !== undefined)
      .sort((a, b) => b.score! - a.score! || a.at - b.at)
      .slice(0, 5),
    first: moments[0]?.moment ?? null,
    last: moments[moments.length - 1]?.moment ?? null,
    rated: moments.filter(({ moment }) => moment.sentiment).length,
    loved: moments.filter(({ moment }) => moment.sentiment === 'loved').length,
    noted: moments.filter(({ noted }) => noted).length,
    activeWeeks: weeks.size,
    longestStreak: weeklyStreak(weeks, weekOfDay(lastDay)).longest,
    unlocks: toAnnounce(
      state.unlocks.filter(
        ({ kind, at }) => (kind === 'badge' || kind === 'award') && at !== undefined && inYear(at),
      ),
    ),
    superlatives,
  };
}

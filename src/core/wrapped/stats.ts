/**
 * Every stat Wrapped can make. Each maker returns nothing when there is too
 * little to go on: the least each needs is in `MIN`, in one place.
 *
 * Not here yet: how long a thing sat on a shortlist before it was done. When it
 * was put there is recorded from 31 December 2026 (`Tracker.shortlistedAt`), so
 * there is nothing to tell before the 2027 story. A thing with no date there
 * has a wait nobody knows: leave it out, never guess.
 */
import { allPicturesOf } from '../pictures';
import { dateOfDay, dayIndex, dayOfDate, weekOfDay } from '../rewards/calendar';
import { weeklyStreak } from '../rewards/streak';
import { FACT, numericFact } from '../rewards/topics';
import type { Topic, Unlock } from '../rewards/types';
import { shortlistOf } from '../shortlist';
import type { Item } from '../types';
import { visitsOf } from '../visits';

import { inOrder, weeksOf, type Gathered, type ListInfo, type Tick } from './gather';
import type {
  Act, Cast, Family, ItemRef, MonthCount, NamedCount, PlacedRef, RecordId, Season, SectionCount, Stat, StatData, StatKind, StatOf,
} from './types';
import {
  ALL_ROUNDER, FAMILY_LABEL, RECORD_LABEL, duration, num, roundKm, say, typeName, type Said, type Voice,
} from './words';

/** One to five things is a short year; six or more a full one. */
export const FULL_FROM = 6;

/** The least each stat needs before it is made at all. */
export const MIN = {
  /** Months: a full year's worth of ticks, in at least two different months. */
  monthsTicks: FULL_FROM,
  monthsWithSomething: 2,
  /** Fullest day: two things on one day. */
  fullestDay: 2,
  /** Weekday: eight things. One day leads with 30% of them and half as many again as the next day; else the weekend has 55%, or weekdays 88%. */
  weekdayTicks: 8,
  weekdayShare: 0.3,
  weekdayLead: 1.5,
  weekendShare: 0.55,
  weekdaysShare: 0.88,
  /** Time of day: eight things at four different hours, no one minute holding 40% (seeded and back-filled ticks share a time). Early is 30% before 09:00; late is 45% from 20:00. */
  clockTicks: 8,
  clockHours: 4,
  clockSameMinute: 0.4,
  earlyShare: 0.3,
  lateShare: 0.45,
  /** Seasons: eight things, 300 days of the period gone, one season with 40% and 1.4 times the next. */
  seasonTicks: 8,
  seasonDays: 300,
  seasonShare: 0.4,
  seasonLead: 1.4,
  /** Streak: three weeks one after another. */
  streakWeeks: 3,
  /** The long pause: four things, and 28 days between two of them. */
  comebackTicks: 4,
  comebackDays: 28,
  /** First and last: a full year. A short one names everything instead. */
  firstLastTicks: FULL_FROM,
  /** Scores: two rated things with different scores. Best: one rated thing. */
  scoresRated: 2,
  /** The list that grew most: two lists, the leader alone in front with three. */
  topListLists: 2,
  topListAdded: 3,
  /** Lists begun: a full year. */
  newListsTicks: FULL_FROM,
  /** A finished list has three things or more, as it must for the rewards. */
  finishedItems: 3,
  /** Furthest apart: two places a kilometre apart. */
  furthestKm: 1,
  /** Water: five waters with an area on the list, one of them swum, and a swim in the period. */
  watersOnList: 5,
  /** Continents: two countries in the period, or a continent reached for the first time. */
  continentCountries: 2,
  /** Summits: two tops with a height. */
  summits: 2,
  /** Divisions: two grounds. Cuisines: three tables. */
  grounds: 2,
  tables: 3,
  /** Film minutes: three films. Pages: two books. A span of years: three things and ten years. */
  films: 3,
  books: 2,
  spanThings: 3,
  spanYears: 10,
  /** Records: two of them, each between at least two things that differ. */
  records: 2,
  recordEntrants: 2,
  /** Notes: three. Own words: a note of six words. */
  notes: 3,
  ownWords: 6,
  /** Pictures: two. Together: three things on shared lists. */
  pictures: 2,
  together: 3,
  /** Pace: a set that grew by two with 180 days of the period gone, and one to 99 years to go. */
  paceAdded: 2,
  paceDays: 180,
  paceYears: 99,
  /** The type: a full year. A second family is named from a quarter of it. */
  typeTicks: FULL_FROM,
  typeSecond: 0.25,
} as const;

/** Round numbers of things done, ever. */
export const MILESTONES = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000] as const;

/**
 * Heights to stand a pile of summits against, in metres. General knowledge,
 * not checked against a source here: Everest 8,849 (the 2020 survey), Ben
 * Nevis 1,345, Scafell Pike 978.
 */
export const HEIGHTS = [
  { name: 'Everest', metres: 8849 },
  { name: 'Ben Nevis', metres: 1345 },
  { name: 'Scafell Pike', metres: 978 },
] as const;

const FAMILY: Partial<Record<Topic, Family>> = {
  swim: 'outdoors', walk: 'outdoors', country: 'outdoors', ground: 'outdoors',
  recipe: 'table', restaurant: 'table', pub: 'table',
  film: 'sofa', series: 'sofa', book: 'sofa', album: 'sofa',
};
const FAMILIES: readonly Family[] = ['outdoors', 'table', 'sofa', 'other'];

const clamp = (value: number) => Math.max(0, Math.min(1, value));
/** A kind's weight, scaled by how striking this person's version of it is. */
export const rank = (base: number, strength: number) => Math.round(base * (0.35 + 0.65 * clamp(strength)) * 1000) / 1000;

function stat<K extends StatKind>(
  kind: K, act: Act, score: number, data: StatData[K], said: Said,
  extra: { cast?: Cast; secret?: boolean } = {},
): Stat {
  const made: StatOf<K> = {
    id: extra.cast ? `${kind}:${extra.cast.collectionId}` : kind,
    kind, act, score, ...said, data,
    ...(extra.cast ? { cast: extra.cast } : {}),
    ...(extra.secret ? { private: true as const } : {}),
  };
  return made as unknown as Stat;
}

const refs = (ticks: readonly Tick[]): ItemRef[] => ticks.map(({ ref }) => ref);
const inside = (g: Gathered, day: number) => day >= g.period.from && day <= g.period.to;
/** A list's ticks up to the end of the period: "so far", as it stood then. */
const upTo = (g: Gathered, list: ListInfo) => list.ticks.filter(({ day }) => day <= g.period.to);
const byCount = (a: NamedCount, b: NamedCount) => b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

function tallyOf(names: readonly string[]): NamedCount[] {
  const counts = new Map<string, number>();
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, count]) => ({ name, count })).sort(byCount);
}

/** A list's sections in the order the list has them, with how many of each are done. */
function sectionsOf(list: ListInfo, done: readonly Tick[]): SectionCount[] {
  const sections = new Map<string, SectionCount>();
  for (const { group } of list.items) {
    if (!group) continue;
    const section = sections.get(group) ?? { name: group, count: 0, of: 0 };
    section.of += 1;
    sections.set(group, section);
  }
  for (const { item } of done) if (item.group) sections.get(item.group)!.count += 1;
  return [...sections.values()];
}

/** Monday is 0. Day 0 of the calendar was a Thursday. */
const weekdayOf = (day: number) => (((day + 3) % 7) + 7) % 7;

type Maker = (g: Gathered, voice: Voice) => Stat[];

const opening: Maker = (g, voice) => {
  const total = g.ticks.length;
  if (total === 0) return [];
  const data: StatData['opening'] = {
    total,
    lists: g.lists.filter(({ inPeriod }) => inPeriod.length > 0).length,
    activeWeeks: weeksOf(g.ticks).size,
    before: g.previous > 0 ? g.previous : null,
  };
  return [stat('opening', 'opening', 1, data, (total < FULL_FROM ? say.openingThin : say.opening)(data, voice))];
};

const rollCall: Maker = (g, voice) => {
  if (g.ticks.length === 0 || g.ticks.length >= FULL_FROM) return [];
  const data = { things: refs(g.ticks) };
  return [stat('roll-call', 'what', 0.9, data, say['roll-call'](data, voice))];
};

/** The months the period touches, each with what was done in it. */
export function monthsOf(g: Gathered): MonthCount[] {
  const first = dateOfDay(g.period.from);
  const last = dateOfDay(g.period.to);
  const months: MonthCount[] = [];
  for (let at = first.year * 12 + first.month - 1; at <= last.year * 12 + last.month - 1; at++) {
    const [year, month] = [Math.floor(at / 12), (at % 12) + 1];
    const [start, end] = [dayOfDate(year, month, 1), dayOfDate(year, month + 1, 1) - 1];
    months.push({ year, month, count: 0, complete: start >= g.period.from && end <= g.period.to && end < g.today });
  }
  for (const { day } of g.ticks) {
    const { year, month } = dateOfDay(day);
    months[year * 12 + month - 1 - (first.year * 12 + first.month - 1)].count += 1;
  }
  return months;
}

/** The month with more than every other, if there is one. */
export function busiestOf(months: readonly MonthCount[]): MonthCount | null {
  const most = Math.max(0, ...months.map(({ count }) => count));
  const top = months.filter(({ count }) => count === most);
  return most > 0 && top.length === 1 ? top[0] : null;
}

const months: Maker = (g, voice) => {
  const all = monthsOf(g);
  if (g.ticks.length < MIN.monthsTicks || all.filter(({ count }) => count > 0).length < MIN.monthsWithSomething) return [];
  const busiest = busiestOf(all);
  const complete = all.filter((month) => month.complete);
  const least = Math.min(...complete.map(({ count }) => count));
  const quiet = complete.filter(({ count }) => count === least);
  const data: StatData['months'] = {
    months: all,
    busiest,
    quietest: quiet.length === 1 && quiet[0] !== busiest ? quiet[0] : null,
    empty: complete.filter(({ count }) => count === 0).length,
    steady: busiest === null,
  };
  const strength = busiest ? (busiest.count / g.ticks.length - 1 / all.length) / 0.3 : 0.2;
  return [stat('months', 'when', rank(0.8, strength), data, say.months(data, voice))];
};

const fullestDay: Maker = (g, voice) => {
  const days = new Map<number, Tick[]>();
  for (const tick of g.ticks) days.set(tick.day, [...(days.get(tick.day) ?? []), tick]);
  let best: [number, Tick[]] | null = null;
  for (const one of days) if (one[1].length > (best?.[1].length ?? MIN.fullestDay - 1)) best = one;
  if (!best) return [];
  const data = { day: best[0], things: refs(best[1]) };
  return [stat('fullest-day', 'when', rank(0.6, (data.things.length - 1) / 4), data, say['fullest-day'](data, voice))];
};

const weekday: Maker = (g, voice) => {
  const total = g.ticks.length;
  if (total < MIN.weekdayTicks) return [];
  const counts = Array.from({ length: 7 }, () => 0);
  for (const { day } of g.ticks) counts[weekdayOf(day)] += 1;
  const ordered = [...counts].sort((a, b) => b - a);
  const top = counts.indexOf(ordered[0]);
  const weekend = counts[5] + counts[6];
  let data: StatData['weekday'] | null = null;
  let strength = 0;
  if (ordered[0] / total >= MIN.weekdayShare && ordered[0] >= ordered[1] * MIN.weekdayLead) {
    data = { counts, mode: 'day', weekday: top, count: ordered[0], total, share: ordered[0] / total };
    strength = (data.share - 1 / 7) / 0.4;
  } else if (weekend / total >= MIN.weekendShare) {
    data = { counts, mode: 'weekend', count: weekend, total, share: weekend / total };
    strength = (data.share - 2 / 7) / 0.45;
  } else if ((total - weekend) / total >= MIN.weekdaysShare) {
    data = { counts, mode: 'weekdays', count: total - weekend, total, share: (total - weekend) / total };
    strength = (data.share - 5 / 7) / 0.28;
  }
  return data ? [stat('weekday', 'you', rank(0.75, strength), data, say.weekday(data, voice))] : [];
};

const timeOfDay: Maker = (g, voice) => {
  const total = g.ticks.length;
  if (total < MIN.clockTicks) return [];
  const hours = Array.from({ length: 24 }, () => 0);
  const minutes = new Map<number, number>();
  for (const { minute } of g.ticks) {
    hours[Math.floor(minute / 60)] += 1;
    minutes.set(minute, (minutes.get(minute) ?? 0) + 1);
  }
  if (hours.filter(Boolean).length < MIN.clockHours || Math.max(...minutes.values()) / total >= MIN.clockSameMinute) return [];
  // The small hours belong to the night before.
  const night = ({ minute }: Tick) => (minute < 300 ? minute + 1440 : minute);
  const early = g.ticks.filter(({ minute }) => minute >= 300 && minute < 540).length;
  const late = g.ticks.filter(({ minute }) => minute >= 1200 || minute < 300).length;
  const [earlyBy, lateBy] = [early / total - MIN.earlyShare, late / total - MIN.lateShare];
  if (earlyBy < 0 && lateBy < 0) return [];
  const mode = earlyBy >= lateBy ? 'early' : 'late';
  const ends = g.ticks.reduce(
    ([first, last], tick) => [night(tick) < night(first) ? tick : first, night(tick) > night(last) ? tick : last],
    [g.ticks[0], g.ticks[0]],
  );
  const count = mode === 'early' ? early : late;
  const data: StatData['time-of-day'] = {
    hours, mode, count, total, share: count / total,
    earliest: { ...ends[0].ref, minute: ends[0].minute },
    latest: { ...ends[1].ref, minute: ends[1].minute },
  };
  const strength = mode === 'early' ? (data.share - 0.2) / 0.5 : (data.share - 0.35) / 0.5;
  return [stat('time-of-day', 'you', rank(0.6, strength), data, say['time-of-day'](data, voice))];
};

/** Meteorological seasons of the northern hemisphere: spring is March to May. */
const seasonOf = (month: number): Season =>
  month >= 3 && month <= 5 ? 'spring' : month >= 6 && month <= 8 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter';

const seasons: Maker = (g, voice) => {
  const total = g.ticks.length;
  if (total < MIN.seasonTicks || g.lastDay - g.period.from < MIN.seasonDays) return [];
  const counts: Record<Season, number> = { spring: 0, summer: 0, autumn: 0, winter: 0 };
  for (const { day } of g.ticks) counts[seasonOf(dateOfDay(day).month)] += 1;
  const [first, second] = (Object.keys(counts) as Season[]).sort((a, b) => counts[b] - counts[a]);
  if (counts[first] / total < MIN.seasonShare || counts[first] < counts[second] * MIN.seasonLead) return [];
  const data = { counts, top: first, count: counts[first], total, share: counts[first] / total };
  return [stat('seasons', 'when', rank(0.55, (data.share - 0.25) / 0.45), data, say.seasons(data, voice))];
};

/** The longest run of weeks one after another, and the weeks of the period so far. */
export function runOf(g: Gathered): { longest: number; first: number; last: number; weeks: boolean[] } {
  const ticked = weeksOf(g.ticks);
  const [start, end] = [weekOfDay(g.period.from), weekOfDay(g.lastDay)];
  const weeks: boolean[] = [];
  let [longest, first, last, run] = [0, start, start, 0];
  for (let week = start; week <= end; week++) {
    weeks.push(ticked.has(week));
    run = ticked.has(week) ? run + 1 : 0;
    if (run > longest) [longest, first, last] = [run, week - run + 1, week];
  }
  return { longest, first, last, weeks };
}

const streak: Maker = (g, voice) => {
  const { longest, first, last, weeks } = runOf(g);
  if (longest < MIN.streakWeeks) return [];
  const ticked = weeksOf(g.ticks);
  const within = g.ticks.filter(({ day }) => weekOfDay(day) >= first && weekOfDay(day) <= last);
  const data: StatData['streak'] = {
    longest,
    withRests: weeklyStreak(ticked, weekOfDay(g.lastDay)).longest,
    activeWeeks: ticked.size,
    weeks,
    fromDay: within[0].day,
    toDay: within[within.length - 1].day,
  };
  return [stat('streak', 'when', rank(0.7, (longest - 2) / 10), data, say.streak(data, voice))];
};

const comeback: Maker = (g, voice) => {
  if (g.ticks.length < MIN.comebackTicks) return [];
  let at = -1;
  let days = MIN.comebackDays - 1;
  g.ticks.forEach((tick, index) => {
    const gap = index === 0 ? 0 : tick.day - g.ticks[index - 1].day;
    if (gap > days) [at, days] = [index, gap];
  });
  if (at < 0) return [];
  const data = { days, before: g.ticks[at - 1].ref, after: g.ticks[at].ref };
  return [stat('comeback', 'when', rank(0.5, (days - 21) / 120), data, say.comeback(data, voice))];
};

const firstLast: Maker = (g, voice) => {
  if (g.ticks.length < MIN.firstLastTicks) return [];
  const data = { first: g.ticks[0].ref, last: g.ticks[g.ticks.length - 1].ref, open: !g.period.closed };
  return [stat('first-last', 'when', rank(0.6, 0.5), data, say['first-last'](data, voice))];
};

/** Rated things of the period, best first; equal scores oldest first. */
const ratedOf = (g: Gathered): Tick[] =>
  g.ticks.filter(({ ref }) => ref.score !== undefined).sort((a, b) => b.ref.score! - a.ref.score! || inOrder(a, b));

const scores: Maker = (g, voice) => {
  const rated = ratedOf(g);
  if (rated.length === 0) return [];
  const [highest] = rated;
  const best: StatData['best'] = { best: highest.ref, rated: rated.length, level: rated.filter(({ ref }) => ref.score === highest.ref.score).length };
  // Only for when there is no spread of scores to tell: `scores` says more.
  const made = [stat('best', 'best', rank(0.5, highest.ref.score! / 10), best, say.best(best, voice))];
  const low = rated[rated.length - 1].ref.score!;
  if (rated.length < MIN.scoresRated || low === highest.ref.score) return made;
  const tops = rated.filter(({ ref }) => ref.score === highest.ref.score);
  const data: StatData['scores'] = {
    highest: highest.ref,
    lowest: rated.find(({ ref }) => ref.score === low)!.ref,
    gap: Math.round((highest.ref.score! - low) * 10) / 10,
    rated: rated.length,
    loved: rated.filter(({ sentiment }) => sentiment === 'loved').length,
    tops: refs(tops.slice(0, 8)),
    topCount: tops.length,
    top: refs(rated.slice(0, 5)),
  };
  return [...made, stat('scores', 'best', rank(0.85, data.gap / 7), data, say.scores(data, voice))];
};

const byAdded = (a: ListInfo, b: ListInfo) =>
  b.inPeriod.length - a.inPeriod.length || (a.collection.id < b.collection.id ? -1 : 1);

const topList: Maker = (g, voice) => {
  const grew = g.lists.filter(({ inPeriod }) => inPeriod.length > 0).sort(byAdded);
  if (grew.length < MIN.topListLists) return [];
  const [top, second] = grew;
  const added = top.inPeriod.length;
  if (added < MIN.topListAdded || added === second.inPeriod.length) return [];
  const data: StatData['top-list'] = {
    list: top.cast,
    added,
    before: top.before,
    after: top.before + added,
    ...(top.collection.kind === 'record' ? {} : { of: top.items.length }),
    lists: grew.map(({ cast, inPeriod }) => ({ cast, added: inPeriod.length })),
  };
  return [stat('top-list', 'what', rank(0.75, (added / g.ticks.length - 0.1) / 0.45), data, say['top-list'](data, voice), { cast: top.cast })];
};

const newLists: Maker = (g, voice) => {
  if (g.ticks.length < MIN.newListsTicks) return [];
  const begun = g.lists.filter(({ before, inPeriod }) => before === 0 && inPeriod.length > 0).sort(byAdded);
  if (begun.length === 0) return [];
  const all = begun.length === g.lists.filter((list) => upTo(g, list).length > 0).length;
  const data: StatData['new-lists'] = {
    lists: begun.map(({ cast, inPeriod }) => ({ cast, added: inPeriod.length, first: inPeriod[0].ref })),
    all,
  };
  const strength = (Math.min(begun.length, 4) / 4) * (all ? 0.4 : 1);
  return [stat('new-lists', 'what', rank(0.5, strength), data, say['new-lists'](data, voice), begun.length === 1 ? { cast: begun[0].cast } : {})];
};

const finished: Maker = (g, voice) => {
  const lists = g.lists
    .filter(({ collection, items, ticks }) => {
      if (collection.kind === 'record' || items.length < MIN.finishedItems || ticks.length !== items.length) return false;
      return inside(g, ticks[ticks.length - 1].day);
    })
    .map(({ cast, items, ticks }) => ({ cast, total: items.length, last: ticks[ticks.length - 1].ref }))
    .sort((a, b) => a.last.at - b.last.at || (a.cast.collectionId < b.cast.collectionId ? -1 : 1));
  if (lists.length === 0) return [];
  const data = { lists };
  return [stat('finished', 'what', rank(0.95, 0.6 + 0.2 * lists.length), data, say.finished(data, voice), lists.length === 1 ? { cast: lists[0].cast } : {})];
};

const revisited: Maker = (g, voice) => {
  const goneBack = g.ever
    .map((tick) => {
      const dates = visitsOf(tick.entry).map(({ at }) => Date.parse(at)).filter((at) => inside(g, dayIndex(at, g.offset)));
      return { tick, dates };
    })
    .filter(({ dates }) => dates.length > 0)
    .sort((a, b) => b.dates.length - a.dates.length || a.dates[0] - b.dates[0] || inOrder(a.tick, b.tick));
  if (goneBack.length === 0) return [];
  const [{ tick, dates }] = goneBack;
  const mode = dates.length >= 2 ? 'most' : goneBack.length >= 2 ? 'several' : 'one';
  const data: StatData['revisited'] = {
    mode,
    thing: tick.ref,
    visits: dates.length,
    dates,
    goneBack: goneBack.map((one) => ({ ...one.tick.ref, visits: one.dates.length })),
  };
  const strength = mode === 'most' ? 0.3 + dates.length / 5 : mode === 'several' ? 0.2 + goneBack.length / 8 : 0.1;
  return [stat('revisited', 'where', rank(0.6, strength), data, say.revisited(data, voice), mode === 'several' ? {} : { cast: tick.list.cast })];
};

const RADIANS = Math.PI / 180;
/** Kilometres between two places on a sphere of the earth's mean radius, 6,371 km. */
export function kmBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const [dLat, dLng] = [(b.lat - a.lat) * RADIANS, (b.lng - a.lng) * RADIANS];
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RADIANS) * Math.cos(b.lat * RADIANS) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const onEarth = ({ lat, lng }: Item) =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * A thing's place is whatever its list keeps for it: for a country, a point
 * somewhere in the middle of it. Every pair is compared, which is nothing for
 * the few hundred places a year can hold.
 */
const furthestApart: Maker = (g, voice) => {
  const places: PlacedRef[] = g.ticks.filter(({ item }) => onEarth(item)).map(({ ref, item }) => ({ ...ref, lat: item.lat!, lng: item.lng! }));
  if (places.length < 2) return [];
  let [a, b, far] = [places[0], places[1], -1];
  for (let i = 0; i < places.length; i++) {
    for (let j = i + 1; j < places.length; j++) {
      const km = kmBetween(places[i], places[j]);
      if (km > far) [a, b, far] = [places[i], places[j], km];
    }
  }
  const km = roundKm(far);
  if (km < MIN.furthestKm) return [];
  const north = places.reduce((best, one) => (one.lat > best.lat ? one : best));
  const south = places.reduce((best, one) => (one.lat < best.lat ? one : best));
  const data: StatData['furthest-apart'] = {
    a, b, km, north, south,
    spanKm: roundKm(kmBetween({ lat: north.lat, lng: 0 }, { lat: south.lat, lng: 0 })),
    places,
  };
  return [stat('furthest-apart', 'where', rank(0.85, Math.log10(Math.max(km, 1)) / 4), data, say['furthest-apart'](data, voice))];
};

const ofTopic = (g: Gathered, ...topics: Topic[]) => g.lists.filter(({ topic }) => topic !== null && topics.includes(topic));
const areaOf = (item: Item) => numericFact(item.facts, ['areaKm2']) ?? 0;

const waterShare: Maker = (g, voice) =>
  ofTopic(g, 'swim').flatMap((list) => {
    const waters = list.items.filter((item) => areaOf(item) > 0);
    const swum = upTo(g, list).filter(({ item }) => areaOf(item) > 0);
    if (waters.length < MIN.watersOnList || swum.length === 0 || list.inPeriod.length === 0) return [];
    const sum = (items: readonly Item[]) => items.reduce((total, item) => total + areaOf(item), 0);
    const added = list.inPeriod.filter(({ item }) => areaOf(item) > 0);
    const [swumKm2, totalKm2] = [sum(swum.map(({ item }) => item)), sum(waters)];
    const data: StatData['water-share'] = {
      swumKm2,
      totalKm2,
      share: swumKm2 / totalKm2,
      addedKm2: sum(added.map(({ item }) => item)),
      added: refs(added),
      swum: swum.length,
      waters: waters.length,
    };
    return [stat('water-share', 'where', rank(0.8, 0.3 + Math.sqrt(data.share) + added.length * 0.1), data, say['water-share'](data, voice), { cast: list.cast })];
  });

const continents: Maker = (g, voice) =>
  ofTopic(g, 'country').flatMap((list) => {
    const grouped = (ticks: readonly Tick[]) => ticks.filter(({ item }) => Boolean(item.group));
    const [now, ever] = [grouped(list.inPeriod), grouped(upTo(g, list))];
    const firsts = [...new Set(now.map(({ item }) => item.group!))].filter(
      (name) => inside(g, ever.find(({ item }) => item.group === name)!.day),
    );
    // A list everything on which is new says nothing by calling a continent new.
    const fresh = ever.length > now.length ? firsts : [];
    if (now.length === 0 || (now.length < MIN.continentCountries && fresh.length === 0)) return [];
    const data: StatData['continents'] = {
      period: tallyOf(now.map(({ item }) => item.group!)),
      ever: sectionsOf(list, ever),
      firsts: fresh,
      countries: now.length,
      countriesEver: ever.length,
    };
    const strength = data.period.length / 4 + fresh.length * 0.25 + now.length / 10;
    return [stat('continents', 'where', rank(0.65, strength), data, say.continents(data, voice), { cast: list.cast })];
  });

const summits: Maker = (g, voice) =>
  ofTopic(g, 'walk').flatMap((list) => {
    const tops = list.inPeriod.flatMap((tick) => {
      const metres = numericFact(tick.item.facts, FACT.height);
      return metres === undefined ? [] : [{ tick, metres }];
    });
    if (tops.length < MIN.summits) return [];
    const metres = Math.round(tops.reduce((total, top) => total + top.metres, 0));
    const highest = tops.reduce((best, top) => (top.metres > best.metres ? top : best));
    const against = HEIGHTS.find((height) => metres >= height.metres);
    const data: StatData['summits'] = {
      metres,
      count: tops.length,
      highest: { ...highest.tick.ref, metres: highest.metres },
      compare: against ? { ...against, times: Math.round((metres / against.metres) * 10) / 10 } : null,
    };
    return [stat('summits', 'where', rank(0.75, metres / 6000), data, say.summits(data, voice), { cast: list.cast })];
  });

const divisions: Maker = (g, voice) =>
  ofTopic(g, 'ground').flatMap((list) => {
    const now = list.inPeriod.filter(({ item }) => Boolean(item.group));
    if (now.length < MIN.grounds) return [];
    const ever = upTo(g, list);
    const data: StatData['divisions'] = {
      period: tallyOf(now.map(({ item }) => item.group!)),
      ever: sectionsOf(list, ever.filter(({ item }) => Boolean(item.group))),
      grounds: now.length,
      groundsEver: ever.length,
      of: list.items.length,
    };
    return [stat('divisions', 'what', rank(0.6, data.period.length / 4 + now.length / 10), data, say.divisions(data, voice), { cast: list.cast })];
  });

const cuisines: Maker = (g, voice) =>
  ofTopic(g, 'restaurant').flatMap((list) => {
    const now = list.inPeriod.filter(({ item }) => Boolean(item.group));
    if (now.length < MIN.tables) return [];
    const all = tallyOf(now.map(({ item }) => item.group!));
    const leads = all[0].count >= 2 && all[0].count > (all[1]?.count ?? 0);
    const data: StatData['cuisines'] = { places: now.length, distinct: all.length, favourite: leads && all.length > 1 ? all[0] : null, all };
    return [stat('cuisines', 'what', rank(0.65, all.length / 6 + (data.favourite ? 0.2 : 0)), data, say.cuisines(data, voice), { cast: list.cast })];
  });

/** A list's things of the period that carry one numeric fact. */
const measured = (list: ListInfo, keys: readonly string[]) =>
  list.inPeriod.flatMap((tick) => {
    const value = numericFact(tick.item.facts, keys);
    return value === undefined ? [] : [{ tick, value }];
  });

const screenTime: Maker = (g, voice) =>
  ofTopic(g, 'film').flatMap((list) => {
    const films = measured(list, FACT.minutes);
    if (films.length < MIN.films) return [];
    const longest = films.reduce((best, film) => (film.value > best.value ? film : best));
    const data: StatData['screen-time'] = {
      minutes: Math.round(films.reduce((total, film) => total + film.value, 0)),
      count: films.length,
      longest: { ...longest.tick.ref, minutes: longest.value },
    };
    return [stat('screen-time', 'what', rank(0.6, data.minutes / 1800), data, say['screen-time'](data, voice), { cast: list.cast })];
  });

const pages: Maker = (g, voice) =>
  ofTopic(g, 'book').flatMap((list) => {
    const books = measured(list, FACT.pages);
    if (books.length < MIN.books) return [];
    const thickest = books.reduce((best, book) => (book.value > best.value ? book : best));
    const data: StatData['pages'] = {
      pages: Math.round(books.reduce((total, book) => total + book.value, 0)),
      count: books.length,
      thickest: { ...thickest.tick.ref, pages: thickest.value },
    };
    return [stat('pages', 'what', rank(0.6, data.pages / 3000), data, say.pages(data, voice), { cast: list.cast })];
  });

const yearSpan: Maker = (g, voice) =>
  ofTopic(g, 'film', 'series', 'book').flatMap((list) => {
    const dated = measured(list, FACT.year);
    if (dated.length < MIN.spanThings) return [];
    const oldest = dated.reduce((best, one) => (one.value < best.value ? one : best));
    const newest = dated.reduce((best, one) => (one.value > best.value ? one : best));
    const years = newest.value - oldest.value;
    if (years < MIN.spanYears) return [];
    const data: StatData['year-span'] = {
      topic: list.topic as 'film' | 'series' | 'book',
      oldest: { ...oldest.tick.ref, year: oldest.value },
      newest: { ...newest.tick.ref, year: newest.value },
      years,
    };
    return [stat('year-span', 'what', rank(0.45, years / 120), data, say['year-span'](data, voice), { cast: list.cast })];
  });

interface Contest {
  id: RecordId;
  topic?: Topic;
  read(item: Item): number | undefined;
  best: 'highest' | 'lowest';
  display(value: number): string;
}
const fact = (keys: readonly string[]) => (item: Item) => numericFact(item.facts, keys);
const latitude = (value: number) => `${num(Math.abs(value), 1)}° ${value < 0 ? 'S' : 'N'}`;

/** The same contests as the year in review (`rewards/year.ts`). */
const CONTESTS: readonly Contest[] = [
  { id: 'coldest-swim', topic: 'swim', read: fact(FACT.tempC), best: 'lowest', display: (n) => `${num(n)}°C` },
  { id: 'warmest-swim', topic: 'swim', read: fact(FACT.tempC), best: 'highest', display: (n) => `${num(n)}°C` },
  { id: 'longest-film', topic: 'film', read: fact(FACT.minutes), best: 'highest', display: duration },
  { id: 'oldest-film', topic: 'film', read: fact(FACT.year), best: 'lowest', display: String },
  { id: 'longest-cook', topic: 'recipe', read: fact(FACT.minutes), best: 'highest', display: duration },
  { id: 'quickest-cook', topic: 'recipe', read: fact(FACT.minutes), best: 'lowest', display: duration },
  { id: 'thickest-book', topic: 'book', read: fact(FACT.pages), best: 'highest', display: (n) => `${num(n)} pages` },
  { id: 'highest-climb', topic: 'walk', read: fact(FACT.height), best: 'highest', display: (n) => `${num(n)} m` },
  { id: 'furthest-north', read: (item) => (onEarth(item) ? item.lat : undefined), best: 'highest', display: latitude },
  { id: 'furthest-south', read: (item) => (onEarth(item) ? item.lat : undefined), best: 'lowest', display: latitude },
];

const records: Maker = (g, voice) => {
  const won = CONTESTS.flatMap((contest): StatData['records']['records'] => {
    const entrants = g.ticks.flatMap((tick) => {
      const value = !contest.topic || contest.topic === tick.list.topic ? contest.read(tick.item) : undefined;
      return value === undefined ? [] : [{ tick, value }];
    });
    const values = entrants.map(({ value }) => value);
    // With one entrant, or all of them reading the same, "coldest" would mean nothing.
    if (entrants.length < MIN.recordEntrants || contest.display(Math.min(...values)) === contest.display(Math.max(...values))) return [];
    const winner = entrants.reduce((best, one) =>
      (contest.best === 'highest' ? one.value > best.value : one.value < best.value) ? one : best,
    );
    return [{ id: contest.id, label: RECORD_LABEL[contest.id], value: winner.value, display: contest.display(winner.value), thing: winner.tick.ref }];
  });
  if (won.length < MIN.records) return [];
  const data = { records: won };
  return [stat('records', 'best', rank(0.55, won.length / 6), data, say.records(data, voice))];
};

const wordsIn = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/**
 * A note has no date of its own, so "written in the period" means: on a thing
 * done in the period, or on a visit made in it.
 */
const notes: Maker = (g, voice) => {
  const own = g.ticks.flatMap((tick) => (tick.entry.note?.trim() ? [{ tick, words: wordsIn(tick.entry.note) }] : []));
  const later = g.ever.flatMap(({ entry }) =>
    visitsOf(entry).filter(({ at, note }) => note?.trim() && inside(g, dayIndex(Date.parse(at), g.offset))).map(({ note }) => wordsIn(note!)),
  );
  const made: Stat[] = [];
  if (own.length + later.length >= MIN.notes) {
    const data: StatData['notes'] = {
      notes: own.length + later.length,
      words: [...own.map(({ words }) => words), ...later].reduce((total, words) => total + words, 0),
      things: own.length,
      total: g.ticks.length,
    };
    made.push(stat('notes', 'you', rank(0.4, data.words / 400), data, say.notes(data, voice)));
  }
  const longest = own.reduce<(typeof own)[number] | null>((best, one) => (one.words > (best?.words ?? MIN.ownWords - 1) ? one : best), null);
  if (longest) {
    const data: StatData['own-words'] = { note: longest.tick.entry.note!.trim(), words: longest.words, thing: longest.tick.ref };
    made.push(stat('own-words', 'you', rank(0.5, longest.words / 30), data, say['own-words'](data, voice), { secret: true }));
  }
  return made;
};

const pictures: Maker = (g, voice) => {
  let [count, things] = [0, 0];
  for (const { entry } of g.ever) {
    const added = allPicturesOf(entry).filter(({ addedAt }) => {
      const at = Date.parse(addedAt);
      return !Number.isNaN(at) && inside(g, dayIndex(at, g.offset));
    }).length;
    count += added;
    if (added > 0) things += 1;
  }
  if (count < MIN.pictures) return [];
  const data = { pictures: count, things };
  return [stat('pictures', 'you', rank(0.45, count / 15), data, say.pictures(data, voice))];
};

const together: Maker = (g, voice) => {
  const company = new Map<string, { name: string; count: number; lists: Cast[] }>();
  for (const { collection, cast, inPeriod } of g.lists) {
    const name = collection.sharedWith?.trim();
    if (!name || inPeriod.length === 0) continue;
    const one = company.get(name) ?? { name, count: 0, lists: [] };
    one.count += inPeriod.length;
    one.lists.push(cast);
    company.set(name, one);
  }
  const all = [...company.values()].sort(byCount);
  const count = all.reduce((total, one) => total + one.count, 0);
  if (count < MIN.together) return [];
  const data = { with: all, count, total: g.ticks.length };
  return [stat('together', 'you', rank(0.65, count / g.ticks.length), data, say.together(data, voice))];
};

const milestone: Maker = (g, voice) => {
  const nth = [...MILESTONES].reverse().find((n) => g.ever[n - 1] && inside(g, g.ever[n - 1].day));
  if (!nth) return [];
  const data = { nth, thing: g.ever[nth - 1].ref, ever: g.ever.filter(({ day }) => day <= g.period.to).length };
  return [stat('milestone', 'best', rank(0.7, Math.log10(nth) / 3), data, say.milestone(data, voice))];
};

const pace: Maker = (g, voice) => {
  const days = g.lastDay - g.period.from + 1;
  if (days < MIN.paceDays) return [];
  return g.lists.flatMap((list) => {
    const [added, done] = [list.inPeriod.length, upTo(g, list).length];
    const left = list.items.length - done;
    if (list.collection.kind !== 'set' || added < MIN.paceAdded || left <= 0) return [];
    const years = Math.ceil(left / ((added * 365) / days));
    if (years < 1 || years > MIN.paceYears) return [];
    const data: StatData['pace'] = {
      list: list.cast, done, total: list.items.length, added, left, years,
      finishYear: dateOfDay(g.lastDay).year + years,
    };
    return [stat('pace', 'next', rank(0.6, 0.4 + added / 20), data, say.pace(data, voice), { cast: list.cast })];
  });
};

const type: Maker = (g, voice) => {
  const total = g.ticks.length;
  if (total < MIN.typeTicks) return [];
  const counts: Record<Family, number> = { outdoors: 0, table: 0, sofa: 0, other: 0 };
  for (const { list } of g.ticks) counts[(list.topic && FAMILY[list.topic]) || 'other'] += 1;
  const families = FAMILIES.filter((family) => counts[family] > 0)
    .sort((a, b) => counts[b] - counts[a] || FAMILIES.indexOf(a) - FAMILIES.indexOf(b))
    .map((family) => ({ family, label: FAMILY_LABEL[family], count: counts[family], share: counts[family] / total }));
  const [top, second] = families;
  const even = top.share < 0.4 && families.filter(({ share }) => share >= 0.2).length >= 3;
  const name = even ? ALL_ROUNDER : typeName(top.family, second && second.share >= MIN.typeSecond ? second.family : null);
  const data = { name, families, total };
  return [stat('type', 'you', rank(0.9, 0.75), data, say.type(data, voice))];
};

/** What each list has waiting at the top: the lists most used in the period first. */
const next: Maker = (g, voice) => {
  const waiting = [...g.lists].sort(byAdded).flatMap(({ collection, tracker, cast, items }) => {
    const todo = tracker.queue.filter((id) => tracker.entries[id]?.status !== 'done');
    const chosen = shortlistOf(collection, tracker);
    const id = chosen ? todo.find((one) => chosen.has(one)) : collection.ranked ? todo[0] : undefined;
    const item = items.find((one) => one.id === id);
    return item ? [{ cast, itemId: item.id, title: item.title, left: todo.length }] : [];
  });
  if (waiting.length === 0) return [];
  const { year, closed, to } = g.period;
  const data: StatData['next'] = {
    next: waiting.slice(0, 5),
    ...(year !== undefined && (closed || to - g.today <= 45) ? { year: year + 1 } : {}),
  };
  return [stat('next', 'next', 0.9, data, (g.ticks.length === 0 ? say.nextEmpty : say.next)(data, voice))];
};

const unlocksOf = (unlocks: readonly Unlock[]): Maker => (g, voice) => {
  const best = new Map<string, Unlock>();
  for (const unlock of unlocks) {
    if ((unlock.kind !== 'badge' && unlock.kind !== 'award') || unlock.at === undefined || !inside(g, dayIndex(unlock.at, g.offset))) continue;
    const key = `${unlock.kind}:${unlock.refId}`;
    if ((unlock.tier ?? 0) >= (best.get(key)?.tier ?? 0)) best.set(key, unlock);
  }
  const reached = [...best.values()].sort((a, b) => a.at! - b.at! || (a.id < b.id ? -1 : 1));
  if (reached.length === 0) return [];
  const data: StatData['unlocks'] = {
    unlocks: reached.map(({ id, kind, refId, tier, name }) => ({ id, kind, refId, ...(tier === undefined ? {} : { tier }), name })),
  };
  return [stat('unlocks', 'you', rank(0.55, reached.length / 8), data, say.unlocks(data, voice))];
};

/** Every stat there is enough to make, in no particular order. */
export function allStats(g: Gathered, voice: Voice, unlocks: readonly Unlock[] = []): Stat[] {
  const makers: Maker[] = [
    opening, rollCall, months, fullestDay, weekday, timeOfDay, seasons, streak, comeback, firstLast, scores,
    topList, newLists, finished, revisited, furthestApart, waterShare, continents, summits, divisions, cuisines,
    screenTime, pages, yearSpan, records, notes, pictures, together, milestone, pace, type, next, unlocksOf(unlocks),
  ];
  return makers.flatMap((make) => make(g, voice));
}

/**
 * Every word Wrapped says, in one place so that it can be read through.
 *
 * British English, sentence case, no emoji. Plain and warm: nothing here tells
 * anyone they missed something. The app's inside words (tracker, entry,
 * collection) never appear. Notes are quoted by `ownWords` alone.
 */
import { dateOfDay, dayIndex, type ZoneOffset } from '../rewards/calendar';

import type { Family, ItemRef, MonthCount, Period, RecordId, Season, StatData, Summary } from './types';

export interface Said {
  headline: string;
  line: string;
  spoken: string;
}

/** What the wording needs to know about the period and the calendar. */
export interface Voice {
  period: Period;
  offset: ZoneOffset;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'] as const;

export const monthName = (month: number): string => MONTHS[month - 1];
export const weekdayName = (weekday: number): string => WEEKDAYS[weekday];

/** 1,234 and 12.5, with no help from the device's own formatting. */
export function num(value: number, places = 0): string {
  const [whole, part] = value.toFixed(places).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return part ? `${grouped}.${part}` : grouped;
}

/** "three", "twelve", "13". */
export const inWords = (value: number): string =>
  Number.isInteger(value) && value >= 0 && value <= 12 ? SMALL[value] : num(value);
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const InWords = (value: number) => capital(inWords(value));

/** "1 thing", "3 things". */
export const count = (value: number, one: string, many = `${one}s`): string =>
  `${num(value)} ${value === 1 ? one : many}`;
export const countWords = (value: number, one: string, many = `${one}s`): string =>
  `${inWords(value)} ${value === 1 ? one : many}`;

/** "A", "A and B", "A, B and C". */
export function listed(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
/** The first few named, and how many more there are. */
export function someOf(names: readonly string[], most: number): string {
  if (names.length <= most) return listed(names);
  return `${names.slice(0, most).join(', ')} and ${countWords(names.length - most, 'other')}`;
}

/** Out of 10: "10", "8.5". */
export const scoreText = (score: number): string => (score === 10 ? '10' : score.toFixed(1));

/** "3 h 5 min". */
export function duration(minutes: number): string {
  const whole = Math.round(minutes);
  const [hours, rest] = [Math.floor(whole / 60), whole % 60];
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${num(hours)} h` : `${num(hours)} h ${rest} min`;
}

/** Whole kilometres; a tenth under ten; the nearest ten from a thousand up. */
export function roundKm(km: number): number {
  if (km < 10) return Math.round(km * 10) / 10;
  if (km < 1000) return Math.round(km);
  return Math.round(km / 10) * 10;
}
export const kmText = (km: number): string => `${num(km, km < 10 && !Number.isInteger(km) ? 1 : 0)} km`;

/** "3.1%", "42%", "less than 0.1%". `share` is 0 to 1. */
export function percent(share: number): string {
  const value = share * 100;
  if (value > 0 && value < 0.1) return 'less than 0.1%';
  return `${value < 10 ? num(value, 1).replace(/\.0$/, '') : num(Math.round(value))}%`;
}

/** "23:05". */
export const clock = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** "14 March", with the year when the period is not one calendar year. */
export function dayText(day: number, { period }: Voice): string {
  const { year, month, day: date } = dateOfDay(day);
  return `${date} ${monthName(month)}${period.year === undefined ? ` ${year}` : ''}`;
}
export const when = (at: number, voice: Voice) => dayText(dayIndex(at, voice.offset), voice);
const monthText = ({ month, year }: MonthCount, { period }: Voice) =>
  `${monthName(month)}${period.year === undefined ? ` ${year}` : ''}`;

/** "the year before", "the twelve months before". */
const theStretchBefore = ({ period }: Voice) => (period.year === undefined ? 'The twelve months before' : 'The year before');
/** "this year", or "these twelve months". */
const thisStretch = ({ period }: Voice) => (period.year === undefined ? 'these twelve months' : 'this year');

const SEASON_MONTHS: Record<Season, string> = {
  spring: 'March and May',
  summer: 'June and August',
  autumn: 'September and November',
  winter: 'December and February',
};

export const FAMILY_LABEL: Record<Family, string> = {
  outdoors: 'out of doors',
  table: 'at the table',
  sofa: 'on the sofa',
  other: 'on everything else',
};

/**
 * The made-up type: the biggest family, and the next when it is a quarter of
 * the year or more. Made up, but the shares it is said with are the true ones.
 */
const TYPES: Record<Family, Partial<Record<Family, string>> & { alone: string }> = {
  outdoors: { alone: 'Fresh-air fiend', table: 'Walks for the lunch', sofa: 'Explorer with a library card', other: 'Out more than in' },
  table: { alone: 'Knife and fork first', outdoors: 'Eats well, then walks it off', sofa: 'Supper and a film', other: 'Good at a table' },
  sofa: { alone: 'Champion of the great indoors', outdoors: 'Armchair mountaineer', table: 'Dinner in front of the telly', other: 'Happy on the sofa' },
  other: { alone: 'One of a kind', outdoors: 'A bit of everything, mostly outside', table: 'A bit of everything, mostly at a table', sofa: 'A bit of everything, mostly sat down' },
};
export const ALL_ROUNDER = 'All-rounder';
export const typeName = (top: Family, second: Family | null): string =>
  (second && TYPES[top][second]) || TYPES[top].alone;

export const RECORD_LABEL: Record<RecordId, string> = {
  'coldest-swim': 'Coldest swim',
  'warmest-swim': 'Warmest swim',
  'longest-film': 'Longest film',
  'oldest-film': 'Oldest film',
  'longest-cook': 'Longest in the kitchen',
  'quickest-cook': 'Quickest supper',
  'thickest-book': 'Thickest book',
  'highest-climb': 'Highest up',
  'furthest-north': 'Furthest north',
  'furthest-south': 'Furthest south',
};

const titles = (things: readonly ItemRef[]) => things.map(({ title }) => title);
const tally = (parts: readonly { name: string; count: number }[]) =>
  parts.map(({ name, count: n }) => `${name} ${num(n)}`).join(', ');

type Say<K extends keyof StatData> = (data: StatData[K], voice: Voice) => Said;

export const say: { [K in keyof StatData]: Say<K> } & {
  /** The opening of a short year, in words. */
  openingThin: Say<'opening'>;
  nextEmpty: Say<'next'>;
} = {
  opening({ total, lists, activeWeeks, before }, voice) {
    const where = lists === 1 ? 'All on one list' : `Across ${countWords(lists, 'list')}`;
    const weeks = `with something in ${countWords(activeWeeks, 'week')} of it`;
    const compare = before === null ? '' : ` ${theStretchBefore(voice)} had ${num(before)}.`;
    return {
      headline: `${num(total)} things in ${voice.period.label}`,
      line: `${where}, ${weeks}.${compare}`,
      spoken: `In ${voice.period.label} you did ${count(total, 'thing')}. ${where}, ${weeks}.${compare}`,
    };
  },
  openingThin({ total, lists }, voice) {
    const headline = total === 1 ? 'One thing, and it was yours' : `${InWords(total)} things, and every one of them yours`;
    const line = voice.period.closed ? 'A short story, and a true one.' : 'A short story so far, and a true one.';
    return {
      headline,
      line,
      spoken: `In ${voice.period.label} you did ${countWords(total, 'thing')}${lists > 1 ? `, on ${countWords(lists, 'list')}` : ''}. ${line}`,
    };
  },
  'roll-call'({ things }, voice) {
    const each = things.map((thing) => `${thing.title}, ${when(thing.at, voice)}`);
    return {
      headline: things.length === 1 ? 'Here it is' : 'All of it, in order',
      line: `${each.join('. ')}.`,
      spoken: things.map((thing) => `${thing.title}, on ${thing.listTitle}, ${when(thing.at, voice)}.`).join(' '),
    };
  },
  months({ busiest, quietest, empty, steady, months }, voice) {
    const most = Math.max(...months.map((month) => month.count));
    const quiet = quietest
      ? quietest.count === 0
        ? ` ${monthText(quietest, voice)} was left alone.`
        : ` ${monthText(quietest, voice)} was the quiet one, with ${num(quietest.count)}.`
      : empty > 1
        ? ` ${InWords(empty)} months were left alone.`
        : '';
    if (steady || !busiest) {
      const line = `No month ran away with it: the most in any one was ${num(most)}.${quiet}`;
      return { headline: 'A bit at a time', line, spoken: `Month by month. ${line}` };
    }
    const line = `${capital(countWords(busiest.count, 'thing'))} in ${monthText(busiest, voice)}.${quiet}`;
    return { headline: `${monthName(busiest.month)} was the busy one`, line, spoken: `${monthName(busiest.month)} was the busiest month. ${line}` };
  },
  'fullest-day'({ day, things }, voice) {
    const headline = `${InWords(things.length)} in one day`;
    const line = `${dayText(day, voice)}: ${someOf(titles(things), 4)}.`;
    return { headline, line, spoken: `The fullest day was ${dayText(day, voice)}, with ${countWords(things.length, 'thing')}: ${someOf(titles(things), 4)}.` };
  },
  weekday({ mode, weekday, count: n, total }) {
    if (mode === 'day') {
      const name = weekdayName(weekday ?? 0);
      const line = `${num(n)} of your ${num(total)} things were done on a ${name}.`;
      return { headline: `A ${name} sort`, line, spoken: `You are a ${name} sort. ${line}` };
    }
    if (mode === 'weekend') {
      const line = `${num(n)} of your ${num(total)} things were done on a Saturday or a Sunday.`;
      return { headline: 'Made for the weekend', line, spoken: `Made for the weekend. ${line}` };
    }
    const line = `${num(n)} of your ${num(total)} things were done between Monday and Friday.`;
    return { headline: 'Why wait for the weekend', line, spoken: `Why wait for the weekend. ${line}` };
  },
  'time-of-day'({ mode, count: n, total, earliest, latest }) {
    const [headline, lead, ends] =
      mode === 'early'
        ? ['An early bird', `${num(n)} of ${num(total)} were done before nine in the morning.`, `The earliest: ${earliest.title}, at ${clock(earliest.minute)}.`]
        : ['Best after dark', `${num(n)} of ${num(total)} were done after eight in the evening.`, `The latest: ${latest.title}, at ${clock(latest.minute)}.`];
    return { headline, line: `${lead} ${ends}`, spoken: `${headline}. ${lead} ${ends}` };
  },
  seasons({ top, count: n, total }) {
    const line = `${num(n)} of ${num(total)} fell between ${SEASON_MONTHS[top]}.`;
    return { headline: `${top === 'autumn' ? 'An' : 'A'} ${top} person`, line, spoken: `Most of it happened in ${top}. ${line}` };
  },
  streak({ longest, activeWeeks, fromDay, toDay }, voice) {
    const line = `From ${dayText(fromDay, voice)} to ${dayText(toDay, voice)} no week went by without something. ${InWords(activeWeeks)} weeks had something in them.`;
    return { headline: `${InWords(longest)} weeks running`, line, spoken: `Your longest run was ${countWords(longest, 'week')} one after another. ${line}` };
  },
  comeback({ days, before, after }, voice) {
    const line = `${num(days)} days went by after ${before.title}. ${after.title} ended it, on ${when(after.at, voice)}.`;
    return { headline: `${after.title} broke the silence`, line, spoken: `The longest quiet spell. ${line}` };
  },
  'first-last'({ first, last, open }, voice) {
    const line = `First, ${first.title} on ${when(first.at, voice)}. ${open ? 'Latest' : 'Last'}, ${last.title} on ${when(last.at, voice)}.`;
    return { headline: open ? 'From the first to the latest' : 'How it began and how it ended', line, spoken: line };
  },
  scores({ highest, lowest, gap, rated, loved, tops, topCount }) {
    const shared = topCount > 1;
    const headline = shared
      ? `${InWords(topCount)} things got ${highest.score === 10 ? 'a ten' : scoreText(highest.score ?? 0)}`
      : `${highest.title} came top`;
    const top = shared ? `${someOf(titles(tops), 3)}.` : `You gave it ${scoreText(highest.score ?? 0)}.`;
    const bottom = `At the other end, ${lowest.title} got ${scoreText(lowest.score ?? 0)}: a gap of ${scoreText(gap)}.`;
    const love = loved > 0 ? ` You loved ${num(loved)} of the ${num(rated)} you rated.` : '';
    return { headline, line: `${top} ${bottom}`, spoken: `${headline}. ${top} ${bottom}${love}` };
  },
  best({ best, rated, level }) {
    const score = scoreText(best.score ?? 0);
    // Nothing is the best of a lot that all got the same.
    if (level > 1) {
      const line = `You gave it ${score}, one of the ${inWords(level)} with your top score.`;
      return { headline: `One of the best: ${best.title}`, line, spoken: `One of the best was ${best.title}. ${line}` };
    }
    const line = `You gave it ${score}${rated > 1 ? `, the best of the ${inWords(rated)} you rated` : ''}.`;
    return { headline: `The best of it: ${best.title}`, line, spoken: `The best of it was ${best.title}. ${line}` };
  },
  'top-list'({ list, added, before, after, of }, voice) {
    const span = of === undefined ? `from ${num(before)} to ${num(after)}` : `from ${num(before)} to ${num(after)} of ${num(of)}`;
    const line = `${InWords(added)} more ${thisStretch(voice)}: ${span}.`;
    return { headline: `${list.listTitle} grew the most`, line, spoken: `${list.listTitle} grew the most. ${line}` };
  },
  'new-lists'({ lists, all }, voice) {
    const [first] = lists;
    const headline = lists.length === 1 ? `${first.cast.listTitle} was new` : `${InWords(lists.length)} lists begun`;
    const line =
      lists.length === 1
        ? `First on it: ${first.first.title}, on ${when(first.first.at, voice)}.`
        : `${someOf(lists.map(({ cast }) => cast.listTitle), 3)}${all ? ': every list you have' : ''}.`;
    return { headline, line, spoken: `${headline}. ${line}` };
  },
  finished({ lists }, voice) {
    const [first] = lists;
    const headline = lists.length === 1 ? `You finished ${first.cast.listTitle}` : `${InWords(lists.length)} lists finished`;
    const line =
      lists.length === 1
        ? `All ${num(first.total)}, the last of them ${first.last.title} on ${when(first.last.at, voice)}.`
        : `${listed(lists.map(({ cast }) => cast.listTitle))}.`;
    return { headline, line, spoken: `${headline}. ${line}` };
  },
  revisited({ mode, thing, visits, goneBack }) {
    if (mode === 'most') {
      const others = goneBack.length - 1;
      const line = `You went back ${visits === 2 ? 'twice' : `${inWords(visits)} times`}${others > 0 ? `, and to ${countWords(others, 'other thing')} besides` : ''}.`;
      return { headline: `Back to ${thing.title}`, line, spoken: `The one you kept going back to was ${thing.title}. ${line}` };
    }
    if (mode === 'one') {
      const line = `Done before, and worth doing again. It is on ${thing.listTitle}.`;
      return { headline: `Back to ${thing.title}`, line, spoken: `You went back to ${thing.title}. ${line}` };
    }
    const line = `${someOf(titles(goneBack), 4)}.`;
    return { headline: `${InWords(goneBack.length)} worth going back to`, line, spoken: `You went back to ${countWords(goneBack.length, 'thing')} you had already done: ${line}` };
  },
  'furthest-apart'({ a, b, km, north, south, spanKm }) {
    const line = `Between ${a.title} and ${b.title}, as the crow flies.`;
    const reach =
      north.itemId === south.itemId && north.collectionId === south.collectionId
        ? ''
        : ` Furthest north was ${north.title}, furthest south ${south.title}: ${kmText(spanKm)} from top to bottom.`;
    return { headline: `${kmText(km)} apart`, line, spoken: `The two things furthest apart were ${kmText(km)} from each other. ${line}${reach}` };
  },
  'water-share'({ share, swum, waters, added }, voice) {
    const fresh = added.length > 0 ? ` New ${thisStretch(voice)}: ${someOf(titles(added), 3)}.` : '';
    const line = `By area: the ${num(swum)} ${swum === 1 ? 'water' : 'waters'} you have swum in, against all ${num(waters)} on the list.${fresh}`;
    return { headline: `${percent(share)} of the water`, line, spoken: `You have swum in ${percent(share)} of the water on your list. ${line}` };
  },
  continents({ period, ever, firsts, countries, countriesEver }) {
    const reached = ever.filter(({ count: n }) => n > 0).length;
    const headline = `${InWords(countries)} ${countries === 1 ? 'country' : 'countries'}, ${countWords(period.length, 'continent')}`;
    const first = firsts.length > 0 ? ` ${listed(firsts)} for the first time.` : '';
    const line = `${tally(period)}.${first} All told: ${count(countriesEver, 'country', 'countries')} in ${inWords(reached)} of ${inWords(ever.length)} continents.`;
    return { headline, line, spoken: `${headline}. ${line}` };
  },
  summits({ metres, count: n, highest, compare }) {
    const against = compare ? ` ${compare.name}, ${num(compare.times, 1).replace(/\.0$/, '')} times over.` : '';
    const line = `${InWords(n)} tops stood one on another.${against} The heights of the summits, not the climbing it took.`;
    return {
      headline: `${num(metres)} m of summits`,
      line,
      spoken: `The summits you stood on add up to ${num(metres)} metres. ${line} The highest was ${highest.title}, ${num(highest.metres)} metres.`,
    };
  },
  divisions({ period, grounds, groundsEver, of }) {
    const headline =
      period.length === 1 ? `${InWords(grounds)} ${grounds === 1 ? 'ground' : 'grounds'}, all ${period[0].name}` : `Grounds in ${countWords(period.length, 'division')}`;
    const line = `${tally(period)}. So far: ${num(groundsEver)} of ${num(of)}.`;
    return { headline, line, spoken: `${headline}. ${line}` };
  },
  cuisines({ places, distinct, favourite, all }) {
    if (distinct === 1) {
      const headline = `All ${all[0].name}, ${countWords(places, 'table')}`;
      const line = 'No other cuisine got a look in.';
      return { headline, line, spoken: `You ate at ${countWords(places, 'place')}. ${headline}. ${line}` };
    }
    const headline = favourite ? `Mostly ${favourite.name}` : `${InWords(distinct)} cuisines, ${countWords(places, 'table')}`;
    const line = favourite
      ? `${InWords(favourite.count)} of ${inWords(places)} tables. Then ${someOf(all.filter(({ name }) => name !== favourite.name).map(({ name }) => name), 3)}.`
      : `${someOf(all.map(({ name }) => name), 5)}.`;
    return { headline, line, spoken: `You ate at ${countWords(places, 'place')}, across ${countWords(distinct, 'cuisine')}. ${headline}. ${line}` };
  },
  'screen-time'({ minutes, count: n, longest }) {
    const line = `${InWords(n)} films end to end. The longest: ${longest.title}, ${duration(longest.minutes)}.`;
    return { headline: `${duration(minutes)} of film`, line, spoken: `You watched ${duration(minutes)} of film. ${line}` };
  },
  pages({ pages, count: n, thickest }) {
    const line = `Across ${countWords(n, 'book')}. The thickest: ${thickest.title}, ${count(thickest.pages, 'page')}.`;
    return { headline: `${num(pages)} pages read`, line, spoken: `You read ${count(pages, 'page')}. ${line}` };
  },
  'year-span'({ topic, oldest, newest, years }) {
    const things = topic === 'book' ? 'books' : topic === 'film' ? 'films' : 'series';
    const line = `${num(years)} years of ${things}: ${oldest.title} the oldest, ${newest.title} the newest.`;
    return { headline: `From ${oldest.year} to ${newest.year}`, line, spoken: `Your ${things} ran from ${oldest.year} to ${newest.year}. ${line}` };
  },
  records({ records }) {
    const each = records.map(({ label, thing, display }) => `${label}: ${thing.title}, ${display}`);
    return { headline: 'For the record', line: `${each.slice(0, 2).join('. ')}.`, spoken: `For the record. ${each.join('. ')}.` };
  },
  notes({ notes, words, things, total }) {
    const line = `${InWords(notes)} ${notes === 1 ? 'note' : 'notes'}, on ${num(things)} of your ${num(total)} things. They stay with you.`;
    return { headline: `${num(words)} words in the margins`, line, spoken: `You wrote ${count(words, 'word')} of notes. ${line}` };
  },
  'own-words'({ note, thing }, voice) {
    const line = `What you wrote about ${thing.title}, ${when(thing.at, voice)}.`;
    return { headline: 'In your own words', line, spoken: `In your own words, about ${thing.title}: ${note}` };
  },
  pictures({ pictures, things }) {
    const line = `Of ${countWords(things, 'different thing')}. They are kept on this device and nowhere else.`;
    return { headline: `${InWords(pictures)} pictures kept`, line, spoken: `You kept ${countWords(pictures, 'picture')}. ${line}` };
  },
  together({ with: company, count: n, total }) {
    const names = listed(company.map(({ name }) => name));
    const lists = company.flatMap(({ lists: all }) => all.map(({ listTitle }) => listTitle));
    const line = `${num(n)} of your ${num(total)} things, on ${someOf(lists, 3)}.`;
    return { headline: `${num(n)} on the lists you keep with ${names}`, line, spoken: `${num(n)} of your ${num(total)} things were on lists you keep with ${names}: ${someOf(lists, 3)}.` };
  },
  milestone({ nth, thing }, voice) {
    const line = `It was ${thing.title}, on ${when(thing.at, voice)}.`;
    return { headline: `Your ${num(nth)}th thing`, line, spoken: `You did your ${num(nth)}th thing ever. ${line}` };
  },
  pace({ list, added, left, years, finishYear }, voice) {
    const line = `At ${voice.period.year === undefined ? 'the last twelve months’' : 'this year’s'} pace of ${num(added)}, the ${inWords(left)} still to go take ${countWords(years, 'year')}. A sum, not a promise.`;
    return { headline: `${list.listTitle}: done by ${finishYear}?`, line, spoken: `At this pace, ${list.listTitle} would be finished in ${finishYear}. ${line}` };
  },
  type({ name, families }) {
    const shares = families.slice(0, 2).map(({ label, share }) => `${percent(share)} ${label}`);
    const line = `${capital(listed(shares))}. A made-up name for a true mix.`;
    return { headline: name, line, spoken: `If the year had to be a type of person: ${name}. ${line}` };
  },
  next({ next, year }) {
    const each = next.map(({ title, cast }) => `${title} on ${cast.listTitle}`);
    const headline = year === undefined ? 'Next on your lists' : `First up for ${year}`;
    return { headline, line: `${someOf(each, 3)}.`, spoken: `${headline}: ${listed(each)}.` };
  },
  nextEmpty({ next }) {
    const each = next.map(({ title, cast }) => `${title} on ${cast.listTitle}`);
    return { headline: 'Waiting at the top of your lists', line: `${someOf(each, 3)}.`, spoken: `Waiting at the top of your lists: ${listed(each)}.` };
  },
  unlocks({ unlocks }) {
    const line = `${someOf(unlocks.map(({ name }) => name), 3)}.`;
    return { headline: `${InWords(unlocks.length)} for the collection`, line, spoken: `You earned ${countWords(unlocks.length, 'badge or award', 'badges and awards')}: ${line}` };
  },
};

/** Why a stat is or is not in the story, for the page that lists them all. */
export const REASON = {
  opening: 'Always first.',
  next: 'Always last.',
  chosen: 'Among the most striking.',
  thin: 'Left out of a short story.',
  empty: 'Nothing was done in the period.',
  kind: 'Another list had a stronger one of the same kind.',
  clash: (other: string) => `Says the same as “${other}”, which was stronger.`,
  act: (act: string) => `That part of the story (${act}) was full.`,
  limit: 'The story was full.',
} as const;

/** The year as plain writing, for sharing as text. Counts, titles and scores only. */
export function summaryLines(summary: Omit<Summary, 'lines'>): string[] {
  const { label, total, lists, empty, topLists, best, type, busiestMonth, longestStreak, furthestKm } = summary;
  const end = 'Kept in Bucket List.';
  if (empty) return [`My ${label}: nothing written down yet.`, '', end];
  const lines = [`My ${label}: ${count(total, 'thing')} done${lists > 1 ? ` across ${count(lists, 'list')}` : ''}.`];
  if (topLists.length > 0) lines.push(`Most on: ${topLists.map(({ cast, count: n }) => `${cast.listTitle} (${num(n)})`).join(', ')}.`);
  if (busiestMonth) lines.push(`Busiest month: ${monthName(busiestMonth.month)}.`);
  if (best) lines.push(`Best of it: ${best.title}, ${scoreText(best.score)}.`);
  if (longestStreak >= 2) lines.push(`Longest run: ${count(longestStreak, 'week')}.`);
  if (furthestKm !== null) lines.push(`Furthest apart: ${kmText(furthestKm)}.`);
  if (type) lines.push(`Type: ${type}.`);
  return [...lines, '', end];
}

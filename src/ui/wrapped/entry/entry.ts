/**
 * What the two ways into Wrapped say: the card on Me and the one on the home
 * desk. Pure: what can be opened today and how much was done in, the words out.
 *
 * Four states. In December the year is open and still filling ("so far"). In
 * January it has settled. From February to November it is kept, with a quiet
 * line about the year being lived. And when no year can be opened there is
 * only that line, and nothing to press.
 *
 * Until there is a year of the person's own to open with anything in it, Me
 * offers the sample in its place. Never both, and never on the desk.
 */
import { dateOfDay, type TimeZone } from '@/core/rewards/calendar';
import type { Collection, CollectionId, Tracker } from '@/core/types';
import { gather } from '@/core/wrapped/gather';
import type { Season } from '@/core/wrapped/season';
import { SAMPLE_NAME } from '@/data/sampleYear/who';

import { count } from '../../rewards/words';

export type EntryState = 'so-far' | 'settled' | 'kept' | 'waiting';

export interface EarlierYear {
  year: number;
  /** False where going back needs membership: pressing it asks, as the year book does. */
  open: boolean;
}

/** The made-up year to play, while there is none of their own. */
export interface SampleOffer {
  year: number;
  heading: string;
  line: string;
  action: string;
  href: string;
  /** How their own year stands, said quietly under it. */
  own: string;
  spoken: string;
}

export interface Entry {
  state: EntryState;
  /** The year the card is about: the one to open, or the one being lived when there is none. */
  year: number;
  /** Things done in it so far. */
  done: number;
  heading: string;
  line: string;
  /** The shorter line the desk has room for. */
  deskLine: string;
  /** What pressing does. Absent when there is nothing to open. */
  action?: string;
  /** Where pressing goes. Absent when there is nothing to open. */
  href?: string;
  /** The year being lived, said quietly under one that is over. February to November. */
  ahead?: string;
  /** Years before this one with something in them, newest first. */
  earlier: EarlierYear[];
  /** The year whose year book is offered: only one with something written in it. */
  book?: number;
  /** In the place of all the above on Me, for somebody with no story of their own to open. The desk does not mention it. */
  sample?: SampleOffer;
  /** Whether the home desk says so: December and January, with something to tell. */
  desk: boolean;
  /** What the close on the desk card says it does. */
  putAway: string;
  /** Everything above in one breath, for a screen reader. */
  spoken: string;
}

/** The story of a year. The newest needs no year in its address. */
export const storyAddress = (year?: number): string => (year === undefined ? '/wrapped' : `/wrapped?year=${year}`);

/** Where an old `/me/year` address goes now: the same year's story. */
export function oldYearAddress(asked: string | string[] | undefined): string {
  return typeof asked === 'string' && /^\d{4}$/.test(asked) ? storyAddress(Number(asked)) : storyAddress();
}

/**
 * How many things the person did themselves in each calendar year. Read by the
 * engine's own `gather`, so a year's figure is the `total` of that year's
 * story, without the story being worked out to count it.
 */
export function doneByYear(
  collections: readonly Collection[],
  trackers: Readonly<Record<CollectionId, Tracker>>,
  now: Date,
  timeZone: TimeZone,
): Record<number, number> {
  const { ever, today } = gather({ period: { from: 0, to: 0, label: '', closed: true }, collections, trackers, now, timeZone });
  const done: Record<number, number> = {};
  for (const { day } of ever) {
    // Nothing real is dated after today; a made-up person looked at on an earlier day has such ticks.
    if (day > today) continue;
    const { year } = dateOfDay(day);
    done[year] = (done[year] ?? 0) + 1;
  }
  return done;
}

/** The sample is of the year anybody's own story would be of today. */
function sampleOf(year: number, own: string): SampleOffer {
  const heading = 'A sample year';
  const line = `${SAMPLE_NAME}’s ${year}, and all of it made up. Your own takes its place as soon as it can be played.`;
  const action = 'Play the sample';
  return { year, heading, line, action, href: '/me/sample', own, spoken: `The lap of honour. ${heading}. ${line} ${action}` };
}

/** A date until the last month, then a countdown: "opens on 1 December", "opens in 12 days". */
function opens(daysLeft: number): string {
  if (daysLeft > 30) return 'opens on 1 December';
  return daysLeft <= 1 ? 'opens tomorrow' : `opens in ${daysLeft} days`;
}

export function entryOf({ season, years }: { season: Season; years: readonly number[] }, done: Readonly<Record<number, number>>): Entry {
  const lead = years.includes(season.year) ? season.year : null;
  const before = new Set(years.filter((year) => year < season.year));
  for (const [year, things] of Object.entries(done)) if (Number(year) < season.year && things > 0) before.add(Number(year));
  const earlier = [...before].sort((a, b) => b - a).map((year) => ({ year, open: years.includes(year) }));
  const things = (year: number) => done[year] ?? 0;
  const theirs = years.some((year) => things(year) > 0);

  if (lead === null) {
    // Nothing to open. Only ever outside December: in December the year being lived is open.
    const year = season.waiting?.year ?? season.year + 1;
    const when = opens(season.waiting?.daysLeft ?? 365);
    const n = things(year);
    // No sign is hung to say what this is, so the heading does.
    const heading = 'The lap of honour';
    const start = `Your look back at ${year} ${when}.`;
    const line = n > 0 ? `${start} ${count(n, 'thing')} in it so far.` : `${start} Nothing in it yet. The first thing you tick starts it.`;
    return {
      state: 'waiting', year, done: n, heading, line, deskLine: line, earlier, desk: false,
      ...(n > 0 ? { book: year } : {}),
      ...(theirs ? {} : { sample: sampleOf(season.year, line) }),
      putAway: '',
      spoken: `${heading}. ${line}`,
    };
  }

  const n = things(lead);
  const state: EntryState = !season.settled ? 'so-far' : season.prompt ? 'settled' : 'kept';
  const heading = state === 'so-far' ? `${lead} so far` : `Your ${lead}`;
  const said = n > 0 ? `${count(n, 'thing')} done. ` : '';
  const line =
    state === 'so-far'
      ? n > 0
        ? `${said}Anything you tick before the year is out goes in too.`
        : 'Nothing in it yet. Anything you tick before the year is out goes in.'
      : state === 'settled'
        ? `${said}The year is over, so this is how it stays.`
        : `${said}It hangs here whenever you want it again.`;
  const deskLine = state === 'so-far' ? `${count(n, 'thing')}, and counting.` : `${count(n, 'thing')}, all settled.`;
  const waiting = season.waiting;
  const ahead =
    state === 'kept' && waiting
      ? `${waiting.year} ${opens(waiting.daysLeft)}. ${things(waiting.year) > 0 ? `${count(things(waiting.year), 'thing')} in it so far.` : 'Nothing in it yet.'}`
      : undefined;
  const action = 'Open it';
  return {
    state, year: lead, done: n, heading, line, deskLine, action, href: storyAddress(), earlier,
    ...(ahead ? { ahead } : {}),
    ...(n > 0 ? { book: lead } : {}),
    ...(theirs ? {} : { sample: sampleOf(lead, `Nothing in your ${lead} yet. Anything you tick before the year is out goes in.`) }),
    desk: season.prompt && n > 0,
    putAway: `Put this away until ${season.settled ? '' : 'next '}December. It stays on the Me tab.`,
    spoken: `The lap of honour. ${heading}. ${line} ${action}`,
  };
}

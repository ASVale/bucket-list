/**
 * The sample Wrapped: a made-up year, put through the real engine, so
 * that its cards are the ones a real year gets. Loaded only when it is opened.
 *
 * It is always the newest year that anybody's Wrapped can be opened for. That
 * can be a year with weeks still to run, so it is told as it stood on
 * 1 December, the day it opens, and holds nothing later: it never says that
 * something was done on a day that has not come. The clock and the time zone
 * are its own, so the cards are the same wherever and whenever they are seen.
 */
import { dayOfDate, weekOfDay, weekStart, type TimeZone } from '@/core/rewards/calendar';
import { createTracker } from '@/core/tracker';
import type { Collection, Tracker } from '@/core/types';
import { wrapped, yearPeriod, type Wrapped } from '@/core/wrapped';

import { LISTS, type SampleList } from './lists';
import { SAMPLE_NAME } from './who';

export { SAMPLE_NAME };

const UTC: TimeZone = () => 0;
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

/** "28 sun 11:00" in a year, or "-1 28 sun 11:00" in the one before. Week 1 is the week 4 January is in. */
function dateOf(when: string, year: number): string {
  const [week, day, time] = when.replace(/^-1 /, '').split(' ') as [string, string, string];
  const first = weekStart(weekOfDay(dayOfDate(when.startsWith('-1 ') ? year - 1 : year, 1, 4)));
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return new Date(((first + (Number(week) - 1) * 7 + DAYS.indexOf(day)) * 1440 + hours * 60 + minutes) * 60_000).toISOString();
}

function keep({ rows, ...about }: SampleList, year: number): [Collection, Tracker] {
  const named = rows.map((row, at) => ({ ...row, id: `${about.id}-${at + 1}` }));
  const collection: Collection = { ...about, ranked: true, items: named.map(({ when: _when, how: _how, ...item }) => item) };
  return [
    collection,
    createTracker(collection, {
      done: named.flatMap(({ id, when, how }) => (when ? [{ itemId: id, doneAt: dateOf(when, year), ...(how ? { sentiment: how } : {}) }] : [])),
      queueFirst: named.filter(({ when }) => !when).map(({ id }) => id),
    }),
  ];
}

/** The sample's story of a year. Everything a screen reader is told of it begins by saying that it is a sample. */
export function sampleYear(year: number): Wrapped {
  const kept = LISTS.map((list) => keep(list, year));
  const now = new Date(Date.UTC(year, 11, 1, 12));
  const told = wrapped({
    period: yearPeriod(year, now, UTC),
    collections: kept.map(([collection]) => collection),
    trackers: Object.fromEntries(kept.map(([collection, tracker]) => [collection.id, tracker])),
    now,
    timeZone: UTC,
  });
  const [, ...facts] = told.summary.lines;
  return {
    ...told,
    story: told.story.map((stat) => ({ ...stat, spoken: `Sample. ${stat.spoken}` })),
    summary: {
      ...told.summary,
      lines: [
        `Sample. ${SAMPLE_NAME}’s year is made up.`,
        `${SAMPLE_NAME}’s ${year}: ${told.total} things done across ${told.summary.lists} lists.`,
        // All but the last two, which say where a real year is kept.
        ...facts.slice(0, -2),
      ],
    },
  };
}

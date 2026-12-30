import { createTracker, tick } from '../../tracker';
import type { Collection, Target, Tracker } from '../../types';
import { addDays, instantOf } from '../calendar';
import { paceFor } from '../pace';

const LONDON = 'Europe/London';
const make = (count: number): Collection => ({
  id: 'c',
  title: 'C',
  kind: 'set',
  formId: 'plain',
  ranked: true,
  wording: { done: 'watched', todo: 'to watch', noun: 'film' },
  items: Array.from({ length: count }, (_, i) => ({ id: `i${i}`, title: `Item ${i}` })),
});
const noon = (date: string) => instantOf(date, '12:00', LONDON);
/** `count` items, with one done on each of the dates given. */
const tracker = (count: number, doneOn: string[] = []): Tracker =>
  doneOn.reduce((t, date, i) => tick(t, `i${i}`, noon(date)), createTracker(make(count)));
const pace = (t: Tracker, target: Target, on: string) => paceFor(t, target, noon(on), LONDON);

describe('what is needed', () => {
  const needed = (count: number, today: string, finishBy: string) =>
    pace(tracker(count), { setOn: today, finishBy }, today).needed?.text;

  it.each([
    [36, '2027-01-01', '2027-12-31', '3 a month'],
    [12, '2027-01-01', '2027-12-31', '1 a month'],
    [2, '2027-01-01', '2027-12-31', '1 every 6 months'],
    [52, '2027-01-01', '2027-12-31', '1 a week'],
    [2, '2027-01-01', '2027-01-14', '1 a week'],
    [365, '2027-01-01', '2027-12-31', '7 a week'],
    [730, '2027-01-01', '2027-12-31', '2 a day'],
    [4, '2027-01-01', '2027-01-07', '4 to go'],
  ])('%i items from %s to %s is %s', (count, today, finishBy, text) => {
    expect(needed(count, today, finishBy)).toBe(text);
  });
});

describe('ahead, on track or behind', () => {
  // Ten items in the ten days to 10 January: one a day.
  const target = { setOn: '2027-01-01', finishBy: '2027-01-10' };

  it('starts on track and falls behind by whole items', () => {
    const t = tracker(10);
    expect(pace(t, target, '2027-01-01')).toMatchObject({ status: 'on-track', catchUp: 0, daysLeft: 10 });
    expect(pace(t, target, '2027-01-02')).toMatchObject({ status: 'behind', catchUp: 1 });
    expect(pace(t, target, '2027-01-04')).toMatchObject({ status: 'behind', catchUp: 3 });
  });

  it('is ahead by at least one, and counts only from the day the target was set', () => {
    const early = tracker(12, ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-01']);
    expect(pace(early, target, '2027-01-02')).toMatchObject({ status: 'ahead', doneSince: 2, remaining: 8 });
  });

  it('is due all of the last day, late the next, and finished whenever it is', () => {
    const t = tracker(2, ['2027-01-01']);
    expect(pace(t, target, '2027-01-10')).toMatchObject({ daysLeft: 1, needed: { text: '1 to go' } });
    expect(pace(t, target, '2027-01-11')).toMatchObject({ status: 'late', daysLeft: 0, needed: null, catchUp: 1 });
    const all = tracker(1, ['2027-01-01']);
    expect(pace(all, target, '2027-02-01')).toMatchObject({ status: 'finished', projectedFinish: null, needed: null });
  });
});

describe('projected finish', () => {
  const target = { setOn: '2027-01-01', finishBy: '2027-12-31' };

  it('uses the dates things were done over the last 90 days only', () => {
    // Nine in the 90 days to 1 April, plus older ones that must not count.
    const recent = Array.from({ length: 9 }, (_, i) => addDays('2027-04-01', -10 * i));
    const t = tracker(20, [...recent, '2026-01-01', '2026-01-02']);
    expect(pace(t, target, '2027-04-01')).toMatchObject({
      remaining: 9,
      recentPerMonth: 3,
      projectedFinish: addDays('2027-04-01', 90),
    });
  });

  it('does not take the first day of a new list as a habit', () => {
    expect(pace(tracker(3, ['2027-01-01']), target, '2027-01-01').projectedFinish).toBe('2027-01-29');
  });

  it('is unknown when nothing was done lately, and ignores future dates', () => {
    expect(pace(tracker(3, ['2026-06-01']), target, '2027-01-01').projectedFinish).toBeNull();
    expect(pace(tracker(3, ['2027-06-01']), target, '2027-01-01')).toMatchObject({ doneSince: 0, projectedFinish: null });
  });
});

import { dayOfDate, weekIndex, weekOfDay, zoneOffset } from '../calendar';
import { weeklyStreak } from '../streak';

const week = (y: number, m: number, d: number) => weekOfDay(dayOfDate(y, m, d));
// Mondays: June 2026 weeks start 1, 8, 15, 22 and 29 (whose Thursday is 2 July).
const june = week(2026, 6, 1);

describe('weeklyStreak', () => {
  it('is nothing with no weeks', () => {
    expect(weeklyStreak([], june)).toMatchObject({
      current: 0, longest: 0, thisWeek: false, restAvailable: true, reached: [],
    });
  });

  it('counts consecutive weeks once each, in any order', () => {
    const streak = weeklyStreak([june + 2, june, june + 1, june + 1], june + 2);
    expect(streak).toMatchObject({ current: 3, longest: 3, thisWeek: true });
    expect(streak.reached).toEqual([june, june + 1, june + 2]);
  });

  it('does not hold the present week against anyone', () => {
    const streak = weeklyStreak([june, june + 1], june + 2);
    expect(streak).toMatchObject({ current: 2, thisWeek: false, restAvailable: true });
    expect(streak.recent.at(-1)).toEqual({ week: june + 2, state: 'open' });
  });

  it('forgives one empty week in a month, without counting it', () => {
    const streak = weeklyStreak([june, june + 2], june + 2);
    expect(streak).toMatchObject({ current: 2, longest: 2, restAvailable: false });
    expect(streak.recent.slice(-3).map(({ state }) => state)).toEqual(['ticked', 'rest', 'ticked']);
  });

  it('ends on a second empty week in the same month', () => {
    expect(weeklyStreak([june, june + 3], june + 3)).toMatchObject({ current: 1, longest: 1 });
    expect(weeklyStreak([june, june + 1], june + 4).current).toBe(0);
  });

  it('forgives two in a row when they fall in different months', () => {
    // Empty: 22 June (June) and 29 June (July, by its Thursday).
    expect(weeklyStreak([june + 2, june + 5], june + 5).current).toBe(2);
  });

  it('does not spend a rest week while there is no streak', () => {
    // Broken by the first two weeks of June; the rest was spent on the first.
    const streak = weeklyStreak([june - 1, june + 3, june + 4], june + 4);
    expect(streak).toMatchObject({ current: 2, longest: 2 });
    // July is untouched.
    expect(streak.restAvailable).toBe(true);
  });

  it('keeps the longest after a break', () => {
    const run = [0, 1, 2, 3, 4].map((n) => june - 20 + n);
    expect(weeklyStreak([...run, june], june)).toMatchObject({ current: 1, longest: 5 });
  });

  it('carries on across a 53-week year end', () => {
    const start = week(2026, 12, 14);
    expect(weeklyStreak([0, 1, 2, 3, 4].map((n) => start + n), start + 4).current).toBe(5);
  });

  it('carries on across both clock changes', () => {
    const offset = zoneOffset('Europe/London');
    for (const change of ['2026-03-29', '2026-10-25']) {
      // Late on the Sunday the clocks change, then just after midnight on Monday.
      const sunday = Date.parse(`${change}T22:30:00Z`);
      const monday = Date.parse(`${change}T23:30:00Z`) + 3_600_000;
      const weeks = [sunday, monday].map((ms) => weekIndex(ms, offset));
      expect(weeks[1] - weeks[0]).toBe(1);
      expect(weeklyStreak(weeks, weeks[1]).current).toBe(2);
    }
  });

  it('ignores weeks still to come and copes with ancient ones', () => {
    expect(weeklyStreak([june, june + 9], june).longest).toBe(1);
    expect(weeklyStreak([week(1, 1, 8), june], june)).toMatchObject({ current: 1, longest: 1 });
  });

  it('always gives twelve recent weeks, oldest first', () => {
    const { recent } = weeklyStreak([june], june);
    expect(recent).toHaveLength(12);
    expect(recent[0]).toEqual({ week: june - 11, state: 'quiet' });
  });
});

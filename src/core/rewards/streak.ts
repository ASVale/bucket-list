/**
 * The weekly streak. A week counts when anything was ticked off in it. One
 * empty week in each calendar month is forgiven without being asked for: it
 * neither adds to the streak nor ends it. A week belongs to the month its
 * Thursday is in. The present week is never held against anyone.
 */
import { monthOfWeek } from './calendar';
import type { Streak, StreakWeek } from './types';

const RECENT_WEEKS = 12;

export interface StreakResult extends Streak {
  /** `reached[n - 1]` is the week in which the longest streak first got to n. */
  reached: number[];
}

/**
 * @param weeks Week indexes with a tick, any order, repeats allowed.
 * @param thisWeek The present week index. Later weeks are ignored.
 */
export function weeklyStreak(weeks: Iterable<number>, thisWeek: number): StreakResult {
  const ticked = new Set<number>();
  for (const week of weeks) if (week <= thisWeek) ticked.add(week);
  const sorted = [...ticked].sort((a, b) => a - b);

  const restMonths = new Set<number>();
  const rested = new Set<number>();
  const reached: number[] = [];
  let current = 0;

  /** Walk the empty weeks between two others, resting or ending the streak. */
  const cross = (from: number, to: number) => {
    for (let week = from + 1; week < to && current > 0; week++) {
      const month = monthOfWeek(week);
      if (restMonths.has(month)) {
        current = 0;
      } else {
        restMonths.add(month);
        rested.add(week);
      }
    }
  };

  sorted.forEach((week, index) => {
    if (index > 0) cross(sorted[index - 1], week);
    current += 1;
    if (current > reached.length) reached.push(week);
  });
  if (sorted.length > 0) cross(sorted[sorted.length - 1], thisWeek);

  const thisWeekTicked = ticked.has(thisWeek);
  const recent: StreakWeek[] = [];
  for (let week = thisWeek - RECENT_WEEKS + 1; week <= thisWeek; week++) {
    const state = ticked.has(week)
      ? 'ticked'
      : week === thisWeek
        ? 'open'
        : rested.has(week)
          ? 'rest'
          : 'quiet';
    recent.push({ week, state });
  }

  return {
    current,
    longest: reached.length,
    thisWeek: thisWeekTicked,
    restAvailable: !restMonths.has(monthOfWeek(thisWeek)),
    recent,
    reached,
  };
}

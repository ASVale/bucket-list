import type { CalendarDate, Target, Tracker } from '../types';
import { addDays, dateIn, daysBetween } from './calendar';

/** What it takes to finish in time: `count` every `every` `per`s. */
export interface NeededPace {
  count: number;
  every: number;
  per: 'day' | 'week' | 'month';
  /** "3 a month", "1 a week", "1 every 2 months", or "4 to go" in the last week. */
  text: string;
}

export interface Pace {
  /**
   * Against a steady line from the day the target was set to the finish date:
   * `ahead` / `behind` mean by at least one whole item. `late` is past the date
   * with items left; `finished` is nothing left to do.
   */
  status: 'ahead' | 'on-track' | 'behind' | 'late' | 'finished';
  remaining: number;
  /** Done since the target was set. */
  doneSince: number;
  /** Days left including today and the finish date itself; 0 once it is past. */
  daysLeft: number;
  /** Null when finished or late. */
  needed: NeededPace | null;
  /** The fewest items to do now to be on track again. 0 unless behind or late. */
  catchUp: number;
  /** Items per 30 days over the recent past (up to 90 days). */
  recentPerMonth: number;
  /** When the list would be finished at the recent pace; null if nothing recent. */
  projectedFinish: CalendarDate | null;
}

const RECENT_DAYS = 90;
/** Someone who started yesterday has not shown a pace yet: assume two weeks. */
const MIN_WINDOW_DAYS = 14;
const MONTH_DAYS = 365 / 12;
const EPSILON = 1e-9;

function neededPace(remaining: number, daysLeft: number): NeededPace {
  // The slack stops 36 films in 365 days being called "4 a month".
  const roundUp = (value: number) => Math.max(1, Math.ceil(value - 0.1));
  if (daysLeft <= 7) return { count: remaining, every: 1, per: 'week', text: `${remaining} to go` };
  const perMonth = (remaining / daysLeft) * MONTH_DAYS;
  const perWeek = (remaining / daysLeft) * 7;
  if (daysLeft > MONTH_DAYS && perMonth <= 4) {
    const every = perMonth < 1 ? Math.max(1, Math.floor(1 / perMonth + EPSILON)) : 1;
    const count = roundUp(perMonth);
    return every > 1
      ? { count, every, per: 'month', text: `${count} every ${every} months` }
      : { count, every, per: 'month', text: `${count} a month` };
  }
  const per = perWeek <= 7 ? 'week' : 'day';
  const count = roundUp(per === 'week' ? perWeek : remaining / daysLeft);
  return { count, every: 1, per, text: `${count} a ${per}` };
}

/**
 * How a list is going against its target. Counts what is in the queue as left
 * to do, and uses the dates things were actually done (which may have been
 * back-filled), never the dates they were typed in.
 */
export function paceFor(tracker: Tracker, target: Target, now: Date, tz?: string): Pace {
  const today = dateIn(now, tz);
  const doneOn = Object.values(tracker.entries)
    .filter((entry) => entry.status === 'done' && !Number.isNaN(Date.parse(entry.doneAt ?? '')))
    .map((entry) => dateIn(new Date(entry.doneAt!), tz))
    .filter((date) => date <= today);

  const remaining = tracker.queue.filter((id) => tracker.entries[id]?.status !== 'done').length;
  const doneSince = doneOn.filter((date) => date >= target.setOn).length;
  const daysLeft = Math.max(0, daysBetween(today, target.finishBy) + 1);
  const wholeRun = Math.max(1, daysBetween(target.setOn, target.finishBy) + 1);
  const elapsed = Math.min(wholeRun, Math.max(0, daysBetween(target.setOn, today)));
  const behindBy = ((remaining + doneSince) * elapsed) / wholeRun - doneSince;

  let status: Pace['status'] = 'on-track';
  if (remaining === 0) status = 'finished';
  else if (daysLeft === 0) status = 'late';
  else if (behindBy >= 1 - EPSILON) status = 'behind';
  else if (behindBy <= -1 + EPSILON) status = 'ahead';

  const recent = doneOn.filter((date) => daysBetween(date, today) < RECENT_DAYS).length;
  const first = doneOn.reduce((a, b) => (a < b ? a : b), today);
  const window = Math.min(RECENT_DAYS, Math.max(MIN_WINDOW_DAYS, daysBetween(first, today) + 1));

  return {
    status,
    remaining,
    doneSince,
    daysLeft,
    needed: status === 'finished' || status === 'late' ? null : neededPace(remaining, daysLeft),
    catchUp:
      status === 'behind' ? Math.floor(behindBy + EPSILON) : status === 'late' ? remaining : 0,
    recentPerMonth: Math.round((recent / window) * 300) / 10,
    projectedFinish:
      remaining > 0 && recent > 0
        ? addDays(today, Math.ceil((remaining * window) / recent - EPSILON))
        : null,
  };
}

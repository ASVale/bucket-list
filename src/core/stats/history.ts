import { addDays, dateIn, daysBetween } from '../schedule/calendar';
import type { CalendarDate, ItemView, Target } from '../types';

/** A done item and the day it was done. */
export interface DatedItem {
  item: ItemView;
  on: CalendarDate;
}

/** Done items with a usable date, oldest first. */
export function datedDone(items: readonly ItemView[], tz?: string): DatedItem[] {
  return items
    .flatMap((item) => {
      const time = item.status === 'done' ? Date.parse(item.doneAt ?? '') : NaN;
      return Number.isNaN(time) ? [] : [{ item, time, on: dateIn(new Date(time), tz) }];
    })
    .sort((a, b) => a.time - b.time)
    .map(({ item, on }) => ({ item, on }));
}

export interface ProgressPoint {
  on: CalendarDate;
  /** How many were done by the end of that day. */
  count: number;
}

export interface ProgressHistory {
  /** One per day on which something was done, oldest first. */
  points: ProgressPoint[];
  /** Done with no usable date. They are counted from the start of the line. */
  undated: number;
  total: number;
  done: number;
}

/** Fewer dated ticks than this do not make a line. */
export const MIN_FOR_PROGRESS = 3;

/** The running total. Null until things have been done on three or more days. */
export function progressOf(items: readonly ItemView[], tz?: string): ProgressHistory | null {
  const dated = datedDone(items, tz);
  const done = items.filter((item) => item.status === 'done').length;
  const undated = done - dated.length;
  const points: ProgressPoint[] = [];
  dated.forEach(({ on }, index) => {
    const last = points[points.length - 1];
    if (last?.on === on) last.count = undated + index + 1;
    else points.push({ on, count: undated + index + 1 });
  });
  return points.length < MIN_FOR_PROGRESS ? null : { points, undated, total: items.length, done };
}

/** The steady line a target asks for: from where things stood to everything. */
export function targetLine(
  progress: ProgressHistory,
  target: Target,
): { from: ProgressPoint; to: ProgressPoint } {
  const before = progress.points.filter((point) => point.on < target.setOn);
  return {
    from: { on: target.setOn, count: before[before.length - 1]?.count ?? progress.undated },
    to: { on: target.finishBy, count: progress.total },
  };
}

export interface Period {
  /** "2026-12" for a month, "2026" for a year. */
  key: string;
  done: number;
}

/** The last `count` months up to and including this one, empty months included. */
export function perMonth(
  dated: readonly DatedItem[],
  now: Date,
  count = 12,
  tz?: string,
): Period[] {
  const today = dateIn(now, tz);
  const end = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, index) => {
    const month = end - count + 1 + index;
    const key = `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`;
    return { key, done: dated.filter(({ on }) => on.startsWith(key)).length };
  });
}

/** Every year from the first tick to this one, empty years included. */
export function perYear(dated: readonly DatedItem[], now: Date, tz?: string): Period[] {
  if (dated.length === 0) return [];
  const first = Number(dated[0].on.slice(0, 4));
  const last = Math.max(first, Number(dateIn(now, tz).slice(0, 4)));
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const key = String(first + index);
    return { key, done: dated.filter(({ on }) => on.startsWith(key)).length };
  });
}

export interface Milestones {
  first: DatedItem;
  /** Null when only one thing has a date. */
  latest: DatedItem | null;
  /** The longest stretch with nothing done between two things that were. */
  longestGap: { days: number; from: DatedItem; to: DatedItem } | null;
  /** The month with the most done. */
  bestMonth: { month: string; done: number; /** Others with as many. */ alsoCount: number } | null;
}

/**
 * Firsts, lasts and the like. The gap needs three things done, or it is only
 * the distance between first and last; a best month needs at least two in it.
 */
export function milestonesOf(dated: readonly DatedItem[]): Milestones | null {
  if (dated.length === 0) return null;
  let gap: Milestones['longestGap'] = null;
  if (dated.length >= 3) {
    for (let i = 1; i < dated.length; i++) {
      const days = daysBetween(dated[i - 1].on, dated[i].on);
      if (days > (gap?.days ?? 1)) gap = { days, from: dated[i - 1], to: dated[i] };
    }
  }
  const months = new Map<string, number>();
  for (const { on } of dated) months.set(on.slice(0, 7), (months.get(on.slice(0, 7)) ?? 0) + 1);
  const most = Math.max(...months.values());
  // The latest of equals: the one most likely to be remembered.
  const best = [...months].filter(([, done]) => done === most).sort(([a], [b]) => (a < b ? 1 : -1));
  return {
    first: dated[0],
    latest: dated.length > 1 ? dated[dated.length - 1] : null,
    longestGap: gap,
    bestMonth: most >= 2 ? { month: best[0][0], done: most, alsoCount: best.length - 1 } : null,
  };
}

/** Evenly spaced days for labelling an axis, both ends included. */
export function axisDays(from: CalendarDate, to: CalendarDate, count: number): CalendarDate[] {
  const span = daysBetween(from, to);
  if (span <= 0 || count < 2) return [from];
  return Array.from({ length: count }, (_, i) => addDays(from, Math.round((span * i) / (count - 1))));
}

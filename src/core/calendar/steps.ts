/** What is open over the calendar, one thing on another, and what pressing a day opens. */
import type { CalendarDate } from '../types';
import type { Days, Happening } from './happenings';

/** What has no date is held in a clip, and opens as a day does. */
export type DayKey = CalendarDate | 'undated';

export type Step =
  /** Everything of a day, spread out. */
  | { kind: 'day'; day: DayKey }
  /** One of them. */
  | { kind: 'thing'; day: DayKey; key: string }
  | { kind: 'lists' }
  | { kind: 'months' };

export const onDay = (days: Pick<Days, 'byDay' | 'undated'>, day: DayKey): readonly Happening[] =>
  (day === 'undated' ? days.undated : days.byDay.get(day)) ?? [];

export const dayOf = ({ on }: Happening): DayKey => on ?? 'undated';
export const stepTo = (one: Happening): Step => ({ kind: 'thing', day: dayOf(one), key: one.key });

/** Pressing a day: with one thing in it, that thing; with more, all of them to pick from; with none, nothing. */
export function opening(days: Pick<Days, 'byDay' | 'undated'>, day: DayKey): Step | null {
  const there = onDay(days, day);
  if (there.length === 0) return null;
  return there.length === 1 ? stepTo(there[0]!) : { kind: 'day', day };
}

import {
  daysBetween,
  monthName,
  type CalendarDate,
  type Pace,
  type Target,
} from '@/core';
import { countOf, pluralOf, upperFirst } from '@/core/schedule/words';
import { shortDay } from '@/ui/sheets/futureDates';

export interface PaceWords {
  /** The one thing to remember: "3 a month". */
  headline: string;
  /** What it is for: "to finish by 30 Jun 2027". */
  rest: string;
  /** Where things stand against a steady line. */
  standing: string;
  /** Where the recent past would lead, if it leads anywhere. */
  forecast: string | null;
}

const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

/** A pace said aloud. `lastDone` is the latest day anything was done. */
export function paceWords(
  pace: Pace,
  target: Target,
  noun: string,
  today: CalendarDate,
  lastDone: CalendarDate | null,
): PaceWords {
  const by = shortDay(target.finishBy, today);
  if (pace.status === 'finished') {
    const spare = lastDone ? daysBetween(lastDone, target.finishBy) : 0;
    return {
      headline: 'Finished',
      rest: spare === 0 ? 'on the very day' : spare > 0 ? `with ${days(spare)} to spare` : `${days(-spare)} over`,
      standing: `The date was ${by}.`,
      forecast: null,
    };
  }
  const recent = pace.recentPerMonth;
  const forecast =
    pace.projectedFinish === null
      ? 'Nothing done lately, so there is no telling when.'
      : `At your recent pace, about ${recent} a month, you’d finish around ${monthName(pace.projectedFinish)} ${pace.projectedFinish.slice(0, 4)}.`;
  if (pace.status === 'late' || !pace.needed) {
    return {
      headline: `${pace.remaining} to go`,
      rest: `and ${by} has been and gone`,
      standing: 'Pick a new date, or carry on without one.',
      forecast,
    };
  }
  const { text } = pace.needed;
  const standing = {
    ahead: 'Ahead of the line.',
    'on-track': 'Right on the line.',
    behind: `${upperFirst(countOf(pace.catchUp, noun))} behind the line.`,
  }[pace.status];
  const last = pace.daysLeft <= 7;
  return {
    headline: text,
    rest: last
      ? pace.daysLeft === 1 ? 'and today is the day' : `and ${days(pace.daysLeft)} left, today included`
      : `to finish by ${by}`,
    standing,
    forecast,
  };
}

/** "Fifteen jobs with no date" */
export const undatedWords = (count: number, noun: string) =>
  `${count} ${count === 1 ? noun : pluralOf(noun)} with no date`;

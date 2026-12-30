import { dateIn, daysBetween, dueStatus, type ItemView } from '@/core';
import { spokenTime } from '@/core/schedule/words';
import { dayOf, dueSentence, monthOf, weekdayName, yearOf } from '@/ui/sheets/futureDates';
import { MONTHS } from '@/ui/sheets/dateMaths';

/** Red and swaying, amber, or plain manila. */
export type Tone = 'late' | 'soon' | 'later';

/** What is printed on a job's swing tag. */
export interface DueTag {
  tone: Tone;
  /** Small, along the top: "Overdue", "Due Sun", "By". */
  top: string;
  /** Large, to be read across a room: "8", "3", "Today". */
  big: string;
  /** Under it: "days", "Jan". */
  foot: string;
  /** On one line, for the row of tags under the sign: "8 days over", "3 Jan". */
  short: string;
  /** Said aloud: "Overdue by 8 days". */
  says: string;
}

const plural = (count: number, word: string) => (count === 1 ? word : `${word}s`);

/** Null for a job that is done or has no date. */
export function dueTag(item: Pick<ItemView, 'status' | 'dueOn' | 'dueAt' | 'due'>, now: Date): DueTag | null {
  if (item.status === 'done' || !item.dueOn) return null;
  const due = { on: item.dueOn, at: item.dueAt };
  // The host judges how close a date is; work it out only if it has not.
  const status = item.due ?? dueStatus(due, now);
  const today = dateIn(now);
  const away = daysBetween(today, item.dueOn);
  const says = dueSentence(due, now);
  const time = item.dueAt ? spokenTime(item.dueAt) : '';
  const month = MONTHS[monthOf(item.dueOn)];
  const day = String(dayOf(item.dueOn));

  if (status === 'overdue') {
    const late = Math.max(0, -away);
    if (late === 0) return { tone: 'late', top: 'Overdue', big: 'Now', foot: time, short: 'Now', says };
    const [count, unit] =
      late < 100 ? [late, 'day'] : late < 730 ? [Math.floor(late / 30.44), 'month'] : [Math.floor(late / 365.25), 'year'];
    const foot = plural(count, unit);
    return { tone: 'late', top: 'Overdue', big: String(count), foot, short: `${count} ${foot} over`, says };
  }
  if (status === 'today') return { tone: 'soon', top: 'Due', big: 'Today', foot: time, short: time ? `Today ${time}` : 'Today', says };
  if (status === 'soon') {
    const weekday = weekdayName(item.dueOn).slice(0, 3);
    return { tone: 'soon', top: `Due ${weekday}`, big: day, foot: month, short: `${weekday} ${day} ${month}`, says };
  }
  // Nearly a year off, the year says more than the day.
  if (away > 330) {
    const year = String(yearOf(item.dueOn));
    return { tone: 'later', top: 'By', big: month, foot: year, short: `${month} ${year}`, says };
  }
  return { tone: 'later', top: 'By', big: day, foot: month, short: `${day} ${month}`, says };
}

import { flags } from '@/config/flags';
import { daysBetween, weekdayOf, type CalendarDate, type ItemId, type ItemView } from '@/core';

import { MONTHS, WEEKDAYS } from '../sheets/dateMaths';

type Todo = Pick<ItemView, 'id'>;

/** What to do first: the list's own order. Where due dates are on, what has one comes before it, soonest first. */
export function doFirst<T extends Todo>(dated: readonly T[], todo: readonly T[]): T[] {
  if (!flags.dueDates) return [...todo];
  const first = new Set(dated.map(({ id }) => id));
  return [...dated, ...todo.filter(({ id }) => !first.has(id))];
}

/** Something just ticked, which keeps its place for a moment so that it can be seen to be done. */
export interface Held<T extends Todo> {
  item: T;
  at: number;
}

/**
 * The few that are shown: so many, less those just ticked, which are in the place
 * they had. `also` are on show wherever they come, which is for what was just written in.
 */
export function shownNow<T extends Todo>(
  picks: readonly T[],
  held: readonly Held<T>[],
  most: number,
  also: readonly ItemId[] = [],
): T[] {
  const gone = new Set(held.map(({ item }) => item.id));
  const left = picks.filter(({ id }) => !gone.has(id));
  const shown = left.slice(0, Math.max(0, most - held.length));
  shown.push(...left.filter((item) => also.includes(item.id) && !shown.includes(item)));
  for (const { item, at } of [...held].sort((a, b) => a.at - b.at)) shown.splice(Math.min(at, shown.length), 0, item);
  return shown;
}

export interface DueMark {
  text: string;
  /** Late and today are marked; anything further off is only written. */
  kind: 'late' | 'today' | 'later';
}

const short = (names: readonly string[], at: number) => names[at].slice(0, 3);

/** "8 days late", "Today", "Tomorrow", "Sun 3 Jan", "21 Jan". Null when no day was given, and always while due dates are off. */
export function dueMark({ dueOn, dueAt, due }: Pick<ItemView, 'dueOn' | 'dueAt' | 'due'>, today: CalendarDate): DueMark | null {
  if (!flags.dueDates || !dueOn) return null;
  const days = daysBetween(today, dueOn);
  if (days < -13) return { text: `${Math.floor(-days / 7)} weeks late`, kind: 'late' };
  if (days < 0) return { text: days === -1 ? '1 day late' : `${-days} days late`, kind: 'late' };
  // The time it was for has gone by.
  if (days === 0 && due === 'overdue') return { text: dueAt ? `Since ${dueAt}` : 'Late', kind: 'late' };
  if (days === 0) return { text: dueAt ? `Today ${dueAt}` : 'Today', kind: 'today' };
  if (days === 1) return { text: 'Tomorrow', kind: 'later' };
  const date = `${Number(dueOn.slice(8))} ${short(MONTHS, Number(dueOn.slice(5, 7)) - 1)}`;
  if (days < 7) return { text: `${short(WEEKDAYS, weekdayOf(dueOn) % 7)} ${date}`, kind: 'later' };
  return { text: days > 300 ? `${date} ${dueOn.slice(0, 4)}` : date, kind: 'later' };
}

/** One mark for a whole list: what is late or for today on it, and nothing for what can wait. None at all while due dates are off. */
export function listDue(dated: readonly ItemView[], today: CalendarDate): (DueMark & { spoken: string }) | null {
  if (!flags.dueDates) return null;
  const now = dated.filter(({ due }) => due === 'overdue' || due === 'today');
  if (now.length === 0) return null;
  const marks = now.map((item) => dueMark(item, today)!);
  const [first] = marks;
  if (now.length === 1) return { ...first, spoken: `${now[0].title}, ${first.text.toLowerCase()}` };
  const late = marks.filter(({ kind }) => kind === 'late').length;
  const text = late === now.length ? `${late} late` : late === 0 ? `${now.length} today` : `${now.length} due`;
  return { text, kind: first.kind, spoken: `${now.length} things due, ${late > 0 ? `${late} of them late` : 'all today'}` };
}

/** What is written small beside a thing: how many to get, or whom a present is for, or which room a job is in. */
export function sideNote(item: Pick<ItemView, 'facts' | 'group'>, sorted: boolean): string | null {
  const quantity = item.facts?.qty;
  if (quantity !== undefined && String(quantity).trim()) {
    const said = String(quantity).trim();
    return /^\d+$/.test(said) ? (said === '1' ? null : `\u00d7 ${said}`) : said;
  }
  return sorted ? (item.group ?? null) : null;
}

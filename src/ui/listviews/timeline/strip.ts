/**
 * What is on the tape and where: the timeline turned into a run of pieces of
 * known height, the furthest date first. Pure, so that 200 items cost sums.
 */
import {
  dateIn,
  daysBetween,
  monthName,
  type CalendarDate,
  type ItemId,
  type ItemPicture,
  type ItemView,
  type Timeline,
  type TimelineEvent,
} from '@/core';

/** A time something was done again: which time, and what was kept of it. */
export interface Again {
  /** 2 for the second time, and so on. */
  nth: number;
}

export type Piece =
  /** The metal end of the tape. */
  | { kind: 'tip' }
  | { kind: 'target'; on: CalendarDate; late: boolean }
  | { kind: 'month'; month: string; title: string; count: number; ahead: boolean }
  /** Months with nothing in them, tucked away. */
  | { kind: 'fold'; months: number; ahead: boolean }
  | { kind: 'due'; item: ItemView; on: CalendarDate; showDay: boolean }
  /**
   * Something done, or done again (`again`). `note` and `picture` are those of
   * that time; `lines` is how many lines the note is given.
   */
  | { kind: 'done'; item: ItemView; on: CalendarDate | null; showDay: boolean; again?: Again; note?: string; picture?: ItemPicture; lines: number }
  /** Nothing planned: what to do about it. */
  | { kind: 'no-plans' }
  | { kind: 'today' }
  | { kind: 'no-history' }
  /**
   * The head of a year of history: how much was done in it and (`ids`) what,
   * for the small map of where the year went. `folds` where the year is rolled
   * up until asked for.
   */
  | { kind: 'year'; year: string; count: number; open: boolean; folds: boolean; ids: ItemId[] }
  | { kind: 'undated'; count: number }
  /** The rest of the tape, rolled up. */
  | { kind: 'coil' };

export interface Placed {
  key: string;
  top: number;
  height: number;
  piece: Piece;
}

export interface Strip {
  pieces: Placed[];
  height: number;
  /** Where today falls, from the top of the tape. */
  todayTop: number;
}

const HEIGHTS: Record<Piece['kind'], number> = {
  tip: 34,
  target: 96,
  month: 44,
  fold: 40,
  due: 74,
  done: 52,
  'no-plans': 92,
  today: 100,
  'no-history': 84,
  year: 60,
  undated: 44,
  coil: 118,
};
/** These hold no text that grows. */
const FIXED = new Set<Piece['kind']>(['tip', 'coil']);

/** With more history than this, years before last are rolled into one line each. */
export const COLLAPSE_ABOVE = 40;

interface StripInput {
  timeline: Timeline;
  items: readonly ItemView[];
  today: CalendarDate;
  openYears: ReadonlySet<string>;
  /** How much larger the system text is, already limited. */
  scale?: number;
  /** About how many letters of a note fit on a line beside the tape. */
  noteChars?: number;
  /** The list has a map: each year's head makes room for a small one. */
  yearMaps?: boolean;
}

/** What a small map of a year adds to the height of its head. */
export const YEAR_MAP = 112;
/** A line of a note, and the height a picture needs. */
const NOTE_LINE = 19;
const WITH_PICTURE = 86;
/** A picture beside a note takes about this many letters of its line. */
const PICTURE_CHARS = 10;

function heightOf(piece: Piece, scale: number, yearMaps: boolean): number {
  if (FIXED.has(piece.kind)) return HEIGHTS[piece.kind];
  if (piece.kind === 'done') {
    const words = HEIGHTS.done + piece.lines * NOTE_LINE + (piece.again ? 4 : 0);
    return Math.max(Math.round(words * scale), piece.picture ? WITH_PICTURE : 0);
  }
  if (piece.kind === 'year') return Math.round(HEIGHTS.year * scale) + (yearMaps && piece.ids.length > 0 ? YEAR_MAP : 0);
  return Math.round(HEIGHTS[piece.kind] * scale);
}

const monthIndex = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));

export function stripOf({ timeline, items, today, openYears, scale = 1, noteChars = 34, yearMaps = false }: StripInput): Strip {
  const views = new Map(items.map((item) => [item.id, item]));
  const pieces: { key: string; piece: Piece }[] = [];
  const add = (key: string, piece: Piece) => pieces.push({ key, piece });

  const events = timeline.months.flatMap((month) => month.events).reverse();
  type Plan = Extract<TimelineEvent, { kind: 'due' | 'target' }>;
  type Done = Extract<TimelineEvent, { kind: 'done' }>;
  const plans = events.filter((event): event is Plan => event.kind !== 'done');
  const ahead = plans.filter((event) => event.on >= today);
  // Overdue things have not happened, so they wait at today, not in the past.
  const late = plans.filter((event) => event.on < today);
  // Each time something was done again is a day of its own in the history.
  type Past = { on: CalendarDate; itemId: ItemId; visit?: number };
  const again: Past[] = [];
  for (const item of items) {
    item.visits?.forEach((visit, index) => {
      const when = new Date(visit.at);
      if (!Number.isNaN(when.getTime())) again.push({ on: dateIn(when), itemId: item.id, visit: index });
    });
  }
  const first: Past[] = events.filter((event): event is Done => event.kind === 'done').map(({ on, itemId }) => ({ on, itemId }));
  // Newest first; on one day, in the order they already had.
  const history = again.length === 0 ? first : [...first, ...again].map((past, order) => ({ past, order })).sort((a, b) => (a.past.on === b.past.on ? a.order - b.order : a.past.on < b.past.on ? 1 : -1)).map(({ past }) => past);

  /** A line of history, with as much room as its note needs. */
  const done = (item: ItemView, on: CalendarDate | null, showDay: boolean, visit?: number): Piece => {
    const time = visit === undefined ? undefined : item.visits?.[visit];
    const note = (time ? time.note : item.note)?.trim() || undefined;
    const picture = time ? time.picture : item.picture;
    const room = Math.max(12, noteChars - (picture ? PICTURE_CHARS : 0));
    const lines = note ? (note.length > room ? 2 : 1) : 0;
    return { kind: 'done', item, on, showDay, again: visit === undefined ? undefined : { nth: visit + 2 }, note, picture, lines };
  };

  /** Month headings, with a fold where the tape skips empty months. */
  const heading = (month: string, before: string | null, count: number, isAhead: boolean) => {
    const skipped = before ? Math.abs(monthIndex(before) - monthIndex(month)) - 1 : 0;
    if (skipped > 0) add(`fold-${month}`, { kind: 'fold', months: skipped, ahead: isAhead });
    const title = `${monthName(`${month}-01`)} ${month.slice(0, 4)}`;
    add(`month-${month}-${isAhead}`, { kind: 'month', month, title, count, ahead: isAhead });
  };

  add('tip', { kind: 'tip' });
  let month: string | null = null;
  let day: string | null = null;
  const plan = (event: Plan) => {
    if (event.kind === 'target') {
      add('target', { kind: 'target', on: event.on, late: event.on < today });
    } else {
      const item = views.get(event.itemId);
      if (item) add(item.id, { kind: 'due', item, on: event.on, showDay: event.on !== day });
    }
    day = event.on;
  };
  for (const event of ahead) {
    const its = event.on.slice(0, 7);
    if (its !== month) {
      const due = ahead.filter((other) => other.kind === 'due' && other.on.startsWith(its)).length;
      heading(its, month, due, true);
      month = its;
    }
    plan(event);
  }
  // The stretch between the soonest plan and now.
  const now = today.slice(0, 7);
  const quiet = month ? monthIndex(month) - monthIndex(now) - 1 : 0;
  if (quiet > 0) add('fold-now', { kind: 'fold', months: quiet, ahead: true });
  late.forEach(plan);
  if (plans.length === 0) add('no-plans', { kind: 'no-plans' });
  add('today', { kind: 'today' });

  if (history.length === 0 && timeline.undated.length === 0) add('no-history', { kind: 'no-history' });
  const years = [...new Set(history.map((event) => event.on.slice(0, 4)))];
  const folding = history.length > COLLAPSE_ABOVE && years.length > 2;
  month = now;
  day = null;
  let newest = true;
  years.forEach((year, index) => {
    const its = history.filter((event) => event.on.startsWith(year));
    const folds = folding && index >= 2;
    const open = !folds || openYears.has(year);
    add(`year-${year}`, { kind: 'year', year, count: its.length, open, folds, ids: [...new Set(its.map((event) => event.itemId))] });
    // The line for a year says enough: no fold between it and its months. The
    // newest year still measures its first month from today.
    if (index > 0) month = null;
    if (!open) return;
    for (const event of its) {
      const own = event.on.slice(0, 7);
      if (newest || own !== month) {
        const count = its.filter((other) => other.on.startsWith(own)).length;
        heading(own, month, count, false);
        month = own;
        newest = false;
      }
      const item = views.get(event.itemId);
      if (item) add(event.visit === undefined ? item.id : `${item.id}@${event.visit}`, done(item, event.on, event.on !== day, event.visit));
      day = event.on;
    }
  });
  if (timeline.undated.length > 0) {
    add('undated', { kind: 'undated', count: timeline.undated.length });
    for (const id of timeline.undated) {
      const item = views.get(id);
      if (item) add(id, done(item, null, false));
    }
  }
  add('coil', { kind: 'coil' });

  let top = 0;
  const placed = pieces.map(({ key, piece }) => {
    const height = heightOf(piece, scale, yearMaps);
    const at = { key, piece, top, height };
    top += height;
    return at;
  });
  return {
    pieces: placed,
    height: top,
    todayTop: placed.find(({ piece }) => piece.kind === 'today')?.top ?? 0,
  };
}

/** "Three months with nothing in them" is a fold; this says how long it is. */
export const foldWords = (months: number) =>
  months < 12
    ? `${months} empty ${months === 1 ? 'month' : 'months'}`
    : months % 12 === 0
      ? `${months / 12} empty ${months === 12 ? 'year' : 'years'}`
      : `over ${Math.floor(months / 12)} empty ${months < 24 ? 'year' : 'years'}`;

/** Days early (positive) or over (negative) that a finished list came in at. */
export const daysToSpare = (finishBy: CalendarDate, lastDone: CalendarDate) =>
  daysBetween(lastDone, finishBy);

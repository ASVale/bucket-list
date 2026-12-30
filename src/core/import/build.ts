/** Sheet + plan → what will go on the list, and everything that will not. */
import { dateIn, instantOf } from '../schedule/calendar';
import { cleanLine, foldForSearch, lengthOf, normaliseParagraphs } from '../social/text';
import type { Due, Item } from '../types';

import { finishExtras } from './extras';
import { headingOf, rowsBelow, type Plan } from './plan';
import { columnLetter, isBlank, type Sheet } from './sheet';
import type { Job } from './slices';
import { IGNORE, targetById, type CellContext, type RowDraft } from './targets';

/** Something on its way onto a list, with its history if it has any. */
export interface Arrival {
  item: Omit<Item, 'id'>;
  done: boolean;
  /** ISO 8601. Missing when it is done but nobody wrote down when. */
  doneAt?: string;
  /** Out of 10, as converted. Its place among the others is worked out from this. */
  score?: number;
  note?: string;
  due?: Due;
}

export interface ReadRow extends Arrival {
  /** Where it is in the spreadsheet. */
  row: number;
}

export type SkipReason = 'no-name' | 'repeated' | 'already-there';

export interface Skipped {
  row: number;
  reason: SkipReason;
  title: string;
}

/** Something on a row that came in, but could not be used as it was. */
export interface Trouble {
  row: number;
  /** "C", as at the top of the spreadsheet. */
  column: string;
  /** What the column is called there, if it has a heading. */
  heading: string;
  title: string;
  text: string;
}

export interface Reading {
  rows: ReadRow[];
  skipped: Skipped[];
  troubles: Trouble[];
  /** Rows with a name or a note cut to length. */
  shortened: number;
  /** Rows between the first and the last with nothing in them. */
  blank: number;
  /** Rows ticked only because they have a rating. */
  tickedByRating: number;
}

export interface BuildOptions {
  now: Date;
  /** The list's own word for done. */
  doneWord: string;
  /** Titles already on the list. */
  existing: readonly string[];
  limits: { title: number; note: number };
}

/** Troubles past this are counted by the screen from the first ones; nobody reads 500. */
export const MOST_TROUBLES = 500;

const keyOf = (title: string) => foldForSearch(title);

function noteOf(row: RowDraft, most: number): { note: string; cut: boolean } {
  const own = normaliseParagraphs(row.note ?? '');
  const link = row.link ?? '';
  const room = most - (link ? link.length + 1 : 0);
  const kept = [...own].slice(0, room).join('').trimEnd();
  return { note: [kept, link].filter(Boolean).join('\n'), cut: lengthOf(own) > room };
}

export function* buildRows(sheet: Sheet, plan: Plan, options: BuildOptions): Job<Reading> {
  const { now, doneWord, limits } = options;
  const today = dateIn(now);
  const below = rowsBelow(sheet, plan.headings);
  const columns = plan.columns.flatMap((column, index) => {
    const target = column.target === IGNORE ? undefined : targetById(column.target);
    if (!target) return [];
    const context: CellContext = {
      today, doneWord, scale: column.scale, monthFirst: column.monthFirst, from1904: sheet.from1904,
    };
    return [{ index, target, context, heading: headingOf(sheet, plan.headings, index) }];
  });
  // A plain yes or no is heard first: what the other columns say is read in its light.
  columns.sort((a, b) => Number(b.target.id === 'done') - Number(a.target.id === 'done'));

  const seen = new Set(options.existing.map(keyOf));
  const there = new Set(seen);
  const reading: Reading = { rows: [], skipped: [], troubles: [], shortened: 0, blank: 0, tickedByRating: 0 };
  const orders = new Map<ReadRow, number>();
  let last = plan.headings === null ? (below[0]?.number ?? 1) - 1 : sheet.rows[plan.headings].number;

  for (let at = 0; at < below.length; at++) {
    if (at % 50 === 49) yield;
    const { number, cells } = below[at];
    reading.blank += Math.max(0, number - last - 1);
    last = number;

    const draft: RowDraft = { item: {} };
    const wrong: { index: number; heading: string; text: string }[] = [];
    for (const { index, target, context, heading } of columns) {
      const cell = cells[index] ?? null;
      if (isBlank(cell)) continue;
      const text = target.read(cell, draft, context);
      if (text) wrong.push({ index, heading, text });
    }

    const named = draft.title ?? '';
    const title = cleanLine(named, limits.title);
    const skip = (reason: SkipReason) => reading.skipped.push({ row: number, reason, title });
    if (!title) {
      skip('no-name');
      continue;
    }
    const key = keyOf(title);
    if (seen.has(key)) {
      skip(there.has(key) ? 'already-there' : 'repeated');
      continue;
    }
    seen.add(key);

    finishExtras(draft);

    // Half a place is no place.
    if ((draft.item.lat === undefined) !== (draft.item.lng === undefined)) {
      delete draft.item.lat;
      delete draft.item.lng;
      const { index = 0, heading = '' } = columns.find(({ target }) => /tude$/.test(target.id)) ?? {};
      wrong.push({ index, heading, text: 'A pin needs both a latitude and a longitude, so it has none.' });
    }

    // A day it was done says it was, and so does a rating, unless the sheet says no.
    let done = draft.done ?? draft.doneOn !== undefined;
    if (!done && draft.doneOn) {
      const { index = 0, heading = '' } = columns.find(({ target }) => target.id === 'doneOn') ?? {};
      wrong.push({ index, heading, text: 'It has a day but the sheet says it is not done, so the day was left out.' });
    }
    if (!done && draft.score !== undefined) {
      if (draft.done === undefined) {
        done = true;
        reading.tickedByRating++;
      } else {
        const { index = 0, heading = '' } = columns.find(({ target }) => target.id === 'rating') ?? {};
        wrong.push({ index, heading, text: 'It is rated but the sheet says it is not done, so the rating was left out.' });
      }
    }

    const { note, cut } = noteOf(draft, limits.note);
    const longTitle = lengthOf(cleanLine(named, limits.title + 1)) > limits.title;
    if (cut || longTitle) reading.shortened++;

    const row: ReadRow = { row: number, item: { ...draft.item, title }, done };
    if (done && draft.doneOn) {
      // Midday, so that the day stays the day wherever it is looked at from.
      const moment = instantOf(draft.doneOn.on, draft.doneOn.at ?? '12:00');
      row.doneAt = (moment > now ? now : moment).toISOString();
    }
    if (done && draft.score !== undefined) row.score = draft.score;
    if (note) row.note = note;
    if (draft.due) row.due = draft.due;
    if (draft.order !== undefined) orders.set(row, draft.order);
    reading.rows.push(row);
    for (const { index, heading, text } of wrong) {
      if (reading.troubles.length < MOST_TROUBLES) {
        reading.troubles.push({ row: number, column: columnLetter(index), heading, title, text });
      }
    }
  }

  if (orders.size > 0) {
    const place = (row: ReadRow) => orders.get(row) ?? Infinity;
    const [placed, rest] = [reading.rows.filter((row) => orders.has(row)), reading.rows.filter((row) => !orders.has(row))];
    reading.rows = [...placed.sort((a, b) => place(a) - place(b)), ...rest];
  }
  return reading;
}

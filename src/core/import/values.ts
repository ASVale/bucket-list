/** What a cell means, once it is known what its column is for. */
import { isCalendarDate } from '../schedule/calendar';
import { foldForSearch } from '../social/text';
import type { CalendarDate, ClockTime, Sentiment } from '../types';

import { fromSerial } from './serial';
import { isBlank, isDateCell, textOf, type Cell } from './sheet';

// --- Dates ---------------------------------------------------------------------

export interface DateRead {
  on: CalendarDate;
  at?: ClockTime;
  /** Could as well have been the other way round, as 03/04/2025 could. */
  either?: boolean;
  /** Written month first, and can only have been: 12/25/2024. */
  american?: boolean;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const monthOf = (word: string) => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

/** Two figures mean 1950 to 2049. */
const fullYear = (written: string) => {
  const year = Number(written);
  return written.length > 2 ? year : year < 50 ? 2000 + year : 1900 + year;
};

function made(year: number, month: number, day: number): CalendarDate | null {
  const on = `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
  return year >= 1900 && year <= 9999 && isCalendarDate(on) ? on : null;
}

function timeFrom(text: string): ClockTime | undefined {
  const found = /(?:^|[T\s,])(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(am|pm)?/i.exec(text);
  if (!found) return undefined;
  let hour = Number(found[1]);
  if (found[3]) hour = (hour % 12) + (found[3].toLowerCase() === 'pm' ? 12 : 0);
  const at = `${pad(hour)}:${found[2]}`;
  return hour < 24 && Number(found[2]) < 60 && at !== '00:00' ? at : undefined;
}

/** Day numbers a person's own dates could be: 1927 to 2119. */
const isSerial = (value: number) => value >= 10_000 && value <= 80_000;

/**
 * A cell as a day. Day first, as in Britain, unless told that the column is
 * month first; where only one reading makes a real date, that one is taken.
 */
export function readDate(cell: Cell, options: { monthFirst?: boolean; from1904?: boolean } = {}): DateRead | null {
  if (isBlank(cell) || typeof cell === 'boolean') return null;
  if (isDateCell(cell)) return { ...cell };
  if (typeof cell === 'number') return isSerial(cell) ? fromSerial(cell, options.from1904 ?? false) : null;
  const text = (cell as string).slice(0, 80).trim();
  if (/^\d{5}(\.\d+)?$/.test(text)) return isSerial(Number(text)) ? fromSerial(Number(text), false) : null;

  const time = timeFrom(text);
  const dated = (on: CalendarDate | null, more: Partial<DateRead> = {}): DateRead | null =>
    on ? { on, ...(time && { at: time }), ...more } : null;

  let found = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(text);
  if (found) return dated(made(Number(found[1]), Number(found[2]), Number(found[3])));

  // The day of the week adds nothing, and is sometimes wrong.
  const bare = text.replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*[\s,.]+/i, '');

  found = /^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{4}|\d{2})(?!\d)/.exec(bare);
  if (found) {
    const [first, second] = [Number(found[1]), Number(found[2])];
    const year = fullYear(found[3]);
    const british = made(year, second, first);
    const american = made(year, first, second);
    if (british && american) return dated(options.monthFirst ? american : british, first === second ? {} : { either: true });
    return british ? dated(british) : dated(american, { american: true });
  }

  // "3 April 2025", "3rd of Apr 25", "03-Apr-2025"
  found = /^(\d{1,2})(?:st|nd|rd|th)?[\s\-/.]*(?:of\s+)?([a-z]{3,9})[\s\-/.,]*(\d{4}|\d{2})(?!\d)/i.exec(bare);
  if (found && monthOf(found[2]) > 0) return dated(made(fullYear(found[3]), monthOf(found[2]), Number(found[1])));
  // "April 3, 2025"
  found = /^([a-z]{3,9})[\s.]+(\d{1,2})(?:st|nd|rd|th)?[\s,]+(\d{4})(?!\d)/i.exec(bare);
  if (found && monthOf(found[1]) > 0) return dated(made(Number(found[3]), monthOf(found[1]), Number(found[2])));
  return null;
}

// --- Done or not -----------------------------------------------------------------

const YES = new Set([
  'y', 'yes', 'yep', 'x', 'true', 't', '1', 'done', 'complete', 'completed', 'finished', 'ticked', 'got', 'have',
  'watched', 'seen', 'read', 'visited', 'been', 'cooked', 'made', 'played', 'heard', 'walked', 'climbed', 'swum',
  'eaten at', 'bought', 'given', 'packed', 'fixed', 'tried', 'drunk in', 'dipped', 'listened', 'ok',
]);
const NO = new Set([
  'n', 'no', 'nope', 'false', 'f', '0', '-', '–', '—', 'none', 'not yet', 'not started', 'not done', 'todo', 'need',
  'want', 'wanted', 'wishlist', 'wish list', 'planned', 'pending', 'in progress', 'started', 'reading', 'watching',
  'unwatched', 'unread', 'unseen', 'outstanding', 'someday', 'later', 'next', 'tbc', 'n/a',
]);
const TICKS = /^[✓✔☑✅√🗸]/u;
const CROSSES = /^[✗✘❌☐⬜□]/u;

/** Yes, no, or null for something that is neither. A date counts as a yes. */
export function readDone(cell: Cell, doneWord = ''): boolean | null {
  if (isBlank(cell)) return false;
  if (typeof cell === 'boolean') return cell;
  if (isDateCell(cell)) return true;
  if (typeof cell === 'number') return cell === 1 ? true : cell === 0 ? false : isSerial(cell) ? true : null;
  const text = foldForSearch(textOf(cell)).trim().replace(/[.!]+$/, '');
  if (TICKS.test(text)) return true;
  if (CROSSES.test(text)) return false;
  if (YES.has(text) || (doneWord && text === foldForSearch(doneWord))) return true;
  if (NO.has(text) || /^to \w/.test(text)) return false;
  return readDate(cell) ? true : null;
}

// --- Ratings ---------------------------------------------------------------------

/** What a rating in the sheet is out of. */
export type Scale = 5 | 10 | 100;

const STARS = /[★⭐🌟*]/gu;
const HALF = /[½⯨]/u;

/** A rating out of 10, whatever it was out of; null when it is not one. */
export function readRating(cell: Cell, scale: Scale): number | null {
  if (isBlank(cell) || typeof cell === 'boolean' || isDateCell(cell)) return null;
  const inTen = (value: number, outOf: number) =>
    Number.isFinite(value) && value >= 0 && value <= outOf ? Math.round((value / outOf) * 100) / 10 : null;
  if (typeof cell === 'number') return inTen(cell, scale);
  const text = (cell as string).trim().slice(0, 40);
  const stars = text.match(STARS)?.length ?? 0;
  if (stars > 0 && !/\d/.test(text)) return inTen(stars + (HALF.test(text) ? 0.5 : 0), stars > 5 ? 10 : 5);
  const found = /^(\d{1,3}(?:[.,]\d+)?)\s*(½)?\s*(%|(?:\/|out of)\s*(\d{1,3})|stars?|[★⭐*])?$/iu.exec(text);
  if (!found) return null;
  const value = Number(found[1].replace(',', '.')) + (found[2] ? 0.5 : 0);
  if (found[3] === '%') return inTen(value, 100);
  if (found[4]) return Number(found[4]) > 0 ? inTen(value, Number(found[4])) : null;
  return inTen(value, found[3] ? (value > 5 ? 10 : 5) : scale);
}

/** What a column of ratings is most likely out of, from its heading and highest number. */
export function scaleOf(heading: string, cells: readonly Cell[]): Scale {
  const said = /(?:\/|out of|of)\s*(100|10|5)\b/i.exec(heading);
  if (said) return Number(said[1]) as Scale;
  if (/%|percent/i.test(heading)) return 100;
  if (/star/i.test(heading)) return 5;
  let most = 0;
  for (const cell of cells) {
    const value = typeof cell === 'number' ? cell : typeof cell === 'string' ? Number(cell.replace(',', '.')) : NaN;
    if (value > most) most = value;
  }
  return most > 10 ? 100 : most > 5 ? 10 : 5;
}

/** The band a rating out of 10 falls in. See `BANDS` in `rating.ts`. */
export const bandOf = (score: number): Sentiment => (score > 7 ? 'loved' : score > 4 ? 'liked' : 'meh');

// --- Places, numbers and links -----------------------------------------------------

/** Degrees, as "51.5", "51,5", "51.5° N" or "0.12 W". */
export function readDegrees(cell: Cell, most: 90 | 180): number | null {
  if (typeof cell === 'number') return Math.abs(cell) <= most ? cell : null;
  if (typeof cell !== 'string') return null;
  const found = /^([+\-−]?\d{1,3}(?:[.,]\d{1,12})?)\s*°?\s*([nsew])?$/i.exec(cell.trim());
  if (!found) return null;
  const side = found[2]?.toLowerCase();
  if (side && (most === 90 ? 'ew' : 'ns').includes(side)) return null;
  const value = Number(found[1].replace(',', '.').replace('−', '-')) * (side === 's' || side === 'w' ? -1 : 1);
  return Math.abs(value) <= most ? value : null;
}

/** A place in an order: "1", "2nd", "#3". */
export function readOrder(cell: Cell): number | null {
  if (typeof cell === 'number') return Number.isFinite(cell) ? cell : null;
  const found = typeof cell === 'string' ? /^#?\s*(\d{1,6}(?:\.\d{1,4})?)(?:st|nd|rd|th)?\.?$/i.exec(cell.trim()) : null;
  return found ? Number(found[1]) : null;
}

/** A web address, kept as text. Nothing is ever fetched from it. */
export function readLink(cell: Cell): string | null {
  if (typeof cell !== 'string') return null;
  const text = cell.trim();
  if (text.length > 500) return null;
  if (/^https?:\/\/[^\s/.]+\.[^\s]+$/i.test(text)) return text;
  return /^www\.[^\s/.]+\.[^\s]+$/i.test(text) ? `https://${text}` : null;
}

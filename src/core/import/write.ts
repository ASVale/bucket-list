/** A list as a spreadsheet, with headings that `plan.ts` knows on the way back in. */
import { flags } from '@/config/flags';

import { dateIn } from '../schedule/calendar';
import type { ItemView } from '../types';

import { extraColumns } from './extras';
import { targetById } from './targets';

interface Column {
  label: string;
  /** Only there when something on the list has one. */
  ifAny?: boolean;
  /** For a person to read. It is not on the blank sheet, and bringing a sheet in passes it over. */
  toRead?: boolean;
  /** Only ever a number, so it needs no guarding. */
  number?: boolean;
  text(item: ItemView): string;
}

const labelled = (id: string) => targetById(id)!.label;

const COLUMNS: readonly Column[] = [
  { label: labelled('title'), text: (item) => item.title },
  { label: labelled('done'), text: (item) => (item.status === 'done' ? 'yes' : '') },
  {
    label: labelled('doneOn'),
    text: ({ status, doneAt }) =>
      status === 'done' && doneAt && !Number.isNaN(Date.parse(doneAt)) ? dateIn(new Date(doneAt)) : '',
  },
  { label: `${labelled('rating')} (out of 10)`, number: true, text: ({ score }) => (score === undefined ? '' : score.toFixed(1)) },
  { label: labelled('note'), text: ({ note }) => note ?? '' },
  // A line to each in the one cell.
  {
    label: 'Later visits',
    ifAny: true,
    toRead: true,
    text: ({ visits = [] }) =>
      visits.map(({ at, note }) => [dateIn(new Date(at)), note].filter(Boolean).join(': ')).join('\n'),
  },
  ...(flags.dueDates ? [{ label: labelled('due'), text: ({ dueOn, dueAt }: ItemView) => [dueOn, dueAt].filter(Boolean).join(' ') }] : []),
  { label: labelled('section'), ifAny: true, text: ({ group }) => group ?? '' },
  { label: labelled('detail'), ifAny: true, text: ({ subtitle }) => subtitle ?? '' },
  { label: labelled('tags'), ifAny: true, text: ({ tags }) => (tags ?? []).join(', ') },
  { label: labelled('latitude'), ifAny: true, number: true, text: ({ lat }) => (lat === undefined ? '' : String(lat)) },
  { label: labelled('longitude'), ifAny: true, number: true, text: ({ lng }) => (lng === undefined ? '' : String(lng)) },
  { label: labelled('order'), number: true, text: ({ rank }) => (rank === undefined ? '' : String(rank)) },
  ...extraColumns.map(({ label, text }) => ({ label, text, ifAny: true })),
];

/**
 * A cell as it is written. One that a spreadsheet would take for a formula gets
 * an apostrophe in front, which is how a person types such a thing in by hand;
 * reading it back takes the apostrophe off (`csv.ts`).
 */
export function csvCell(text: string, isNumber = false): string {
  const safe = !(isNumber && /^-?\d+(\.\d+)?$/.test(text)) && /^'*[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",;\t\r\n]|^\s|\s$/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Excel takes a file for the wrong alphabet without this at the front. */
const MARK = '\ufeff';

const lines = (rows: readonly string[][]) => `${MARK}${rows.map((row) => row.join(',')).join('\r\n')}\r\n`;

/** Everything recorded on a list, notes included, one thing to a line. */
export function toSpreadsheet(items: readonly ItemView[]): string {
  const columns = COLUMNS.filter(({ ifAny, text }) => !ifAny || items.some((item) => text(item) !== ''));
  return lines([
    columns.map(({ label }) => csvCell(label)),
    ...items.map((item) => columns.map(({ text, number }) => csvCell(text(item), number))),
  ]);
}

/** Headings and nothing else, to be filled in. "Link" is among the extra ones. */
export function blankTemplate(): string {
  return lines([COLUMNS.filter(({ toRead }) => !toRead).map(({ label }) => label)]);
}

/** A name a file can have on any computer. */
export function sheetFileName(title: string): string {
  const safe = title.replace(/[\\/:*?"<>|\u0000-\u001f.]+/g, ' ').replace(/\s+/g, ' ').trim();
  return `${[...safe].slice(0, 60).join('').trim() || 'My list'}.csv`;
}

/** What a spreadsheet comes to once read, whichever kind of file it was. */
import type { CalendarDate, ClockTime } from '../types';

/** A date the spreadsheet itself knows to be one. */
export interface DateCell {
  on: CalendarDate;
  at?: ClockTime;
}

export type Cell = string | number | boolean | DateCell | null;

export interface SheetRow {
  /** Its number down the side of the spreadsheet, so a problem can be found there. */
  number: number;
  /** From column A on. May be shorter than the sheet is wide. */
  cells: Cell[];
}

export interface Sheet {
  name: string;
  /** Rows with something in them, in order. */
  rows: SheetRow[];
  /** Columns in use, at most `IMPORT_LIMITS.columns`. */
  width: number;
  /** Rows with something in them past the last one kept. */
  rowsOver: number;
  /** Whether there was anything in the columns past the last one kept. */
  columnsOver: boolean;
  /** Formulas with no answer stored beside them. They are never worked out here. */
  unanswered: number;
  /** Cells showing a fault such as #N/A. Read as empty. */
  faults: number;
  /** Which day the workbook counts from. Only matters to a date that lost its format. */
  from1904: boolean;
}

export interface Workbook {
  sheets: Sheet[];
  /** Sheets the file keeps hidden, which are left out. */
  hidden: number;
}

export const isDateCell = (cell: Cell | undefined): cell is DateCell =>
  typeof cell === 'object' && cell !== null;

export const isBlank = (cell: Cell | undefined): boolean =>
  cell === null || cell === undefined || (typeof cell === 'string' && cell.trim() === '');

/**
 * `write.ts` puts an apostrophe before anything a spreadsheet would take for a
 * formula. This takes it off again.
 */
export const unguard = (text: string): string => (/^'+[=+\-@\t\r]/.test(text) ? text.slice(1) : text);

/** A number as a spreadsheet shows it: without the noise of binary sums. */
export const plainNumber = (value: number): string => String(Number(value.toPrecision(15)));

/** A cell as text, which is how a name or a note is read whatever the cell holds. */
export function textOf(cell: Cell | undefined): string {
  if (cell === null || cell === undefined) return '';
  if (typeof cell === 'string') return cell;
  if (typeof cell === 'number') return plainNumber(cell);
  if (typeof cell === 'boolean') return cell ? 'TRUE' : 'FALSE';
  const [year, month, day] = cell.on.split('-');
  return `${day}/${month}/${year}${cell.at ? ` ${cell.at}` : ''}`;
}

/** 0 → "A", 27 → "AB" */
export function columnLetter(index: number): string {
  let letters = '';
  for (let left = index + 1; left > 0; left = Math.floor((left - 1) / 26)) {
    letters = String.fromCharCode(65 + ((left - 1) % 26)) + letters;
  }
  return letters;
}

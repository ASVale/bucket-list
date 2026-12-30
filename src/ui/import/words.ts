/** Everything the import says that depends on numbers. */
import { countOf } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import { IMPORT_LIMITS, type Reading, type Sheet, type Skipped } from '@/core/import';

export const number = (value: number) => value.toLocaleString('en-GB');

/** "Two films", "143 films", "1,997 films", to begin a line with. */
export const things = (count: number, noun: string) =>
  upperFirst(countOf(count, noun)).replace(/^\d+/, (digits) => number(Number(digits)));
export const rowsWord = (count: number) => `${number(count)} ${count === 1 ? 'row' : 'rows'}`;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** What was found, in a line. */
export const sheetLine = ({ rows, width }: Sheet): string =>
  `${rowsWord(rows.length)} with something in, across ${width} ${width === 1 ? 'column' : 'columns'}.`;

/** What was not read, and why. Empty when all of it was. */
export function sheetNotes(sheet: Sheet, hidden: number): string[] {
  const notes: string[] = [];
  if (sheet.rowsOver > 0) {
    notes.push(`Only the first ${rowsWord(IMPORT_LIMITS.rows)} are read. ${number(sheet.rowsOver)} more are left behind: put them in a second file to bring them in after.`);
  }
  if (sheet.columnsOver) notes.push(`Only the first ${IMPORT_LIMITS.columns} columns are read.`);
  if (sheet.unanswered > 0) {
    notes.push(`${sheet.unanswered === 1 ? 'One formula has' : `${number(sheet.unanswered)} formulas have`} no answer saved in the file, so ${sheet.unanswered === 1 ? 'it is' : 'they are'} read as empty. Open it in Excel and save it again to put that right.`);
  }
  if (sheet.faults > 0) notes.push(`${sheet.faults === 1 ? 'One cell shows' : `${number(sheet.faults)} cells show`} an error, such as #N/A, and ${sheet.faults === 1 ? 'is' : 'are'} read as empty.`);
  if (hidden > 0) notes.push(`${hidden === 1 ? 'One hidden sheet was' : `${number(hidden)} hidden sheets were`} left alone.`);
  return notes;
}

/** Why a row stays behind. */
export function skipText({ reason, title }: Skipped): string {
  if (reason === 'no-name') return 'It has no name.';
  return reason === 'repeated' ? `“${title}” is on the sheet more than once. The first is kept.` : `“${title}” is on the list already.`;
}

export interface SkipCount {
  count: number;
  text: string;
}

export function skipCounts({ skipped, blank }: Reading): SkipCount[] {
  const of = (reason: Skipped['reason']) => skipped.filter((one) => one.reason === reason).length;
  return [
    { count: of('no-name'), text: 'with no name' },
    { count: of('repeated'), text: 'said twice on the sheet' },
    { count: of('already-there'), text: 'on the list already' },
    { count: blank, text: blank === 1 ? 'blank row' : 'blank rows' },
  ].filter(({ count }) => count > 0);
}

/** "Bring in 143 films" */
export const bringLabel = (count: number, noun: string) => `Bring in ${lowerFirst(things(count, noun))}`;

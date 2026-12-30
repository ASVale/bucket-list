/** From the bytes of a file, or text pasted in, to a workbook. */
import { readSeparated, separatorOf } from './csv';
import { decodeText } from './decode';
import { IMPORT_LIMITS } from './limits';
import { SheetError } from './problem';
import type { Workbook } from './sheet';
import type { Job } from './slices';
import { readXlsx } from './xlsx';
import { openZip } from './zip';

/** The lists in a Letterboxd export. A workbook has none of these at its top. */
const LETTERBOXD = ['watched.csv', 'diary.csv', 'watchlist.csv'];

const startsWith = (bytes: Uint8Array, mark: readonly number[]) => mark.every((byte, at) => bytes[at] === byte);

const ZIP = [0x50, 0x4b];
/** Excel before 2007, and any newer workbook with a password on it. */
const OLD_OFFICE = [0xd0, 0xcf, 0x11, 0xe0];

/** Text has no zero bytes, unless it is in UTF-16 and says so. */
function looksLikeText(bytes: Uint8Array): boolean {
  if (startsWith(bytes, [0xff, 0xfe]) || startsWith(bytes, [0xfe, 0xff])) return true;
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return false; // %PDF
  let odd = 0;
  const sample = bytes.subarray(0, 4096);
  for (const byte of sample) {
    if (byte === 0) return false;
    if (byte < 9 || (byte > 13 && byte < 32)) odd++;
  }
  return odd * 50 <= sample.length;
}

export const isZip = (bytes: Uint8Array): boolean => startsWith(bytes, ZIP);

/** The size can be asked before the file is read, and is asked again after. */
export function checkSize(bytes: number): void {
  if (bytes > IMPORT_LIMITS.fileBytes) throw new SheetError('too-big');
}

function finish(book: Workbook): Workbook {
  const sheets = book.sheets.filter((sheet) => sheet.rows.length > 0);
  if (sheets.length === 0) throw new SheetError('empty');
  return { ...book, sheets };
}

function* read(bytes: Uint8Array, name: string): Job<Workbook> {
  checkSize(bytes.length);
  if (bytes.length === 0) throw new SheetError('empty');
  if (startsWith(bytes, OLD_OFFICE)) throw new SheetError('old-excel');
  if (isZip(bytes)) {
    const zip = openZip(bytes);
    if (zip.some((part) => part.endsWith('.iwa') || part === 'index.zip')) throw new SheetError('numbers-app');
    if (zip.has('content.xml') && zip.has('mimetype')) throw new SheetError('open-document');
    if (LETTERBOXD.some((name) => zip.has(name))) throw new SheetError('letterboxd');
    return finish(yield* readXlsx(zip));
  }
  if (!looksLikeText(bytes)) throw new SheetError('not-a-sheet');
  const text = decodeText(bytes);
  // A web page or a workbook in plain XML, saved with the wrong name.
  if (/^\s*(<!doctype|<html|<\?xml|\{\\rtf)/i.test(text.slice(0, 200))) throw new SheetError('not-a-sheet');
  const separator = /\.tsv$/i.test(name) ? '\t' : separatorOf(text, 'file');
  return finish({ sheets: [yield* readSeparated(text, '', separator)], hidden: 0 });
}

/** Whatever goes wrong comes out as a `SheetError`, which has words for it. */
function* guarded<T>(job: Job<T>): Job<T> {
  try {
    return yield* job;
  } catch (error) {
    throw error instanceof SheetError ? error : new SheetError('damaged');
  }
}

export const readFile = (bytes: Uint8Array, name: string): Job<Workbook> => guarded(read(bytes, name));

function* paste(text: string): Job<Workbook> {
  // Letters, not bytes, but near enough: the point is to stop somewhere.
  checkSize(text.length);
  const tidy = text.replace(/^\ufeff/, '');
  return finish({ sheets: [yield* readSeparated(tidy, '', separatorOf(tidy, 'paste'))], hidden: 0 });
}

export const readPasted = (text: string): Job<Workbook> => guarded(paste(text));

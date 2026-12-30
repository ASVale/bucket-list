/**
 * Reads an .xlsx workbook: text, numbers, dates and yes/no from every sheet
 * that is not hidden. A formula is read as the answer stored with it and never
 * worked out. Links, pictures, macros and anything outside the file are not so
 * much as looked at.
 */
import { isCalendarDate } from '../schedule/calendar';

import { decodeText } from './decode';
import { IMPORT_LIMITS } from './limits';
import { SheetError } from './problem';
import { fromSerial, lookOfFormat, type NumberLook } from './serial';
import { plainNumber, unguard, type Cell, type Sheet, type SheetRow, type Workbook } from './sheet';
import type { Job } from './slices';
import { XmlReader } from './xml';
import type { Zip } from './zip';

const { rows: MOST_ROWS, columns: MOST_COLUMNS, cell: MOST_LETTERS, strings: MOST_STRINGS } = IMPORT_LIMITS;

/** Tags between breaths. */
const STRIDE = 4000;

/** "_x000D_" is how a workbook writes a character that XML cannot hold. */
const unescapeCell = (text: string) =>
  text.includes('_x')
    ? text.replace(/_x([0-9a-f]{4})_/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    : text;

function* openXml(zip: Zip, name: string): Job<XmlReader> {
  return new XmlReader(decodeText(yield* zip.open(name)));
}

interface Relation {
  id: string;
  type: string;
  target: string;
}

/** What a part points to inside the file. Anything outside it is passed over. */
function* relationsOf(zip: Zip, part: string): Job<Relation[]> {
  const slash = part.lastIndexOf('/');
  const folder = part.slice(0, slash + 1);
  const name = `${folder}_rels/${part.slice(slash + 1)}.rels`;
  if (!zip.has(name)) return [];
  const xml = yield* openXml(zip, name);
  const found: Relation[] = [];
  while (xml.next() !== 'end' && found.length < IMPORT_LIMITS.parts) {
    if (xml.kind !== 'open' || xml.name !== 'Relationship') continue;
    if (xml.attribute('TargetMode')?.toLowerCase() === 'external') continue;
    const target = xml.attribute('Target') ?? '';
    found.push({
      id: xml.attribute('Id') ?? '',
      type: xml.attribute('Type') ?? '',
      target: resolve(target.startsWith('/') ? '' : folder, target),
    });
  }
  return found;
}

function resolve(folder: string, target: string): string {
  const path: string[] = [];
  for (const step of `${folder}${target}`.replace(/\\/g, '/').split('/')) {
    if (step === '..') path.pop();
    else if (step && step !== '.') path.push(step);
  }
  return path.join('/');
}

/** Every piece of text the sheets share. Notes on how to pronounce it are left out. */
function* readStrings(xml: XmlReader): Job<string[]> {
  const strings: string[] = [];
  let current = '';
  let inText = false;
  let spoken = false;
  for (let steps = 1; xml.next() !== 'end'; steps++) {
    if (steps % STRIDE === 0) yield;
    if (xml.kind === 'text') {
      if (inText && !spoken && current.length <= MOST_LETTERS) current += xml.text();
    } else if (xml.name === 'si') {
      if (xml.kind === 'open') current = '';
      if (xml.kind === 'close' || xml.empty) {
        strings.push(unguard(unescapeCell(current.slice(0, MOST_LETTERS + 1))));
        if (strings.length >= MOST_STRINGS) break;
      }
    } else if (xml.name === 't') inText = xml.kind === 'open' && !xml.empty;
    else if (xml.name === 'rPh') spoken = xml.kind === 'open' && !xml.empty;
  }
  return strings;
}

/** What each cell style makes of a number. */
function* readLooks(xml: XmlReader): Job<NumberLook[]> {
  const codes = new Map<number, string>();
  const looks: NumberLook[] = [];
  let inCells = false;
  for (let steps = 1; xml.next() !== 'end'; steps++) {
    if (steps % STRIDE === 0) yield;
    if (xml.name === 'cellXfs' && xml.kind !== 'text') inCells = xml.kind === 'open' && !xml.empty;
    if (xml.kind !== 'open') continue;
    if (xml.name === 'numFmt') codes.set(Number(xml.attribute('numFmtId')), xml.attribute('formatCode') ?? '');
    else if (xml.name === 'xf' && inCells) {
      const id = Number(xml.attribute('numFmtId') ?? 0);
      looks.push(lookOfFormat(id, codes.get(id)));
    }
  }
  return looks;
}

/** "BC12" → column 54, row 12. Null for anything else. */
function placeOf(reference: string | undefined): { column: number; row: number } | null {
  const found = /^\$?([A-Z]{1,3})\$?(\d{1,7})$/.exec(reference ?? '');
  if (!found) return null;
  let column = 0;
  for (const letter of found[1]) column = column * 26 + letter.charCodeAt(0) - 64;
  return { column: column - 1, row: Number(found[2]) };
}

interface Shared {
  strings: string[];
  looks: NumberLook[];
  from1904: boolean;
}

function valueOf(type: string | undefined, written: string, look: NumberLook, shared: Shared): Cell {
  switch (type) {
    case 's':
      return (/^\d+$/.test(written) ? shared.strings[Number(written)] : undefined) ?? null;
    case 'str':
    case 'inlineStr':
      return unguard(unescapeCell(written)) || null;
    case 'b':
      return written.trim() === '1' || written.trim().toLowerCase() === 'true';
    case 'd': {
      const [, on, at] = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/.exec(written) ?? [];
      return isCalendarDate(on) ? (at && at !== '00:00' ? { on, at } : { on }) : written || null;
    }
    default: {
      const value = written.trim() === '' ? NaN : Number(written);
      if (!Number.isFinite(value)) return written.trim() || null;
      if (look === 'date') return fromSerial(value, shared.from1904) ?? value;
      if (look === 'time') {
        const at = fromSerial(1 + (value % 1), false)?.at;
        return value >= 0 && value < 1 ? (at ?? '00:00') : value;
      }
      return look === 'percent' ? `${plainNumber(value * 100)}%` : value;
    }
  }
}

function* readSheet(name: string, xml: XmlReader, shared: Shared): Job<Sheet> {
  const sheet: Sheet = {
    name, rows: [], width: 0, rowsOver: 0, columnsOver: false, unanswered: 0, faults: 0, from1904: shared.from1904,
  };
  const merges: { from: { column: number; row: number }; to: { row: number } }[] = [];
  let row: SheetRow = { number: 0, cells: [] };
  /** Has something in it. `cells` cannot say, as columns too far over are not kept. */
  let used = false;
  let column = -1;
  let type: string | undefined;
  let style = 0;
  let written = '';
  let answered = false;
  let formula = false;
  let reading = false;
  let spoken = false;

  const endCell = () => {
    if (type === 'e') {
      sheet.faults++;
      return;
    }
    if (formula && !answered) sheet.unanswered++;
    if (written === '') return;
    const value = valueOf(type, written, shared.looks[style] ?? null, shared);
    if (value === null || (typeof value === 'string' && value.trim() === '')) return;
    used = true;
    if (column >= MOST_COLUMNS) {
      sheet.columnsOver = true;
      return;
    }
    if (sheet.rows.length >= MOST_ROWS) return;
    while (row.cells.length < column) row.cells.push(null);
    row.cells[column] = value;
  };
  const endRow = () => {
    if (!used) return;
    if (sheet.rows.length >= MOST_ROWS) sheet.rowsOver++;
    else {
      sheet.rows.push(row);
      sheet.width = Math.max(sheet.width, row.cells.length);
    }
  };

  for (let steps = 1; xml.next() !== 'end'; steps++) {
    if (steps % STRIDE === 0) yield;
    const { kind, name: tag } = xml;
    if (kind === 'text') {
      if (reading && !spoken && written.length <= MOST_LETTERS) written += xml.text().slice(0, MOST_LETTERS + 1);
      continue;
    }
    const opens = kind === 'open';
    const closes = kind === 'close' || xml.empty;
    if (tag === 'v' || tag === 't') {
      reading = opens && !xml.empty;
      if (tag === 'v' && reading) answered = true;
    } else if (tag === 'c') {
      if (opens) {
        column = placeOf(xml.attribute('r'))?.column ?? column + 1;
        type = xml.attribute('t');
        style = Number(xml.attribute('s') ?? 0);
        written = '';
        answered = formula = false;
      }
      if (closes) endCell();
    } else if (tag === 'f') formula = true;
    else if (tag === 'rPh') spoken = opens && !xml.empty;
    else if (tag === 'row') {
      if (opens) {
        const number = Number(xml.attribute('r'));
        row = { number: Number.isInteger(number) && number > 0 ? number : row.number + 1, cells: [] };
        column = -1;
        used = false;
      }
      if (closes) endRow();
    } else if (tag === 'mergeCell' && opens && merges.length < IMPORT_LIMITS.merges) {
      const [first, last] = (xml.attribute('ref') ?? '').split(':');
      const [from, to] = [placeOf(first), placeOf(last)];
      if (from && to && to.row > from.row && from.column < sheet.width) merges.push({ from, to });
    }
  }

  // Cells merged down several rows say the same thing on each of them.
  const byNumber = new Map(sheet.rows.map((one, index) => [one.number, index]));
  let filled = 0;
  for (const { from, to } of merges) {
    const first = byNumber.get(from.row);
    const value = first === undefined ? null : (sheet.rows[first].cells[from.column] ?? null);
    if (first === undefined || value === null) continue;
    for (let at = first + 1; at < sheet.rows.length && sheet.rows[at].number <= to.row; at++) {
      const { cells } = sheet.rows[at];
      while (cells.length <= from.column) cells.push(null);
      cells[from.column] ??= value;
      if (++filled % STRIDE === 0) yield;
      if (filled > MOST_ROWS * MOST_COLUMNS) return sheet;
    }
  }
  return sheet;
}

export function* readXlsx(zip: Zip): Job<Workbook> {
  const top = yield* relationsOf(zip, '');
  const main = top.find(({ type }) => type.endsWith('/officeDocument'))?.target ?? 'xl/workbook.xml';
  if (!zip.has(main)) throw new SheetError('not-a-sheet');

  const listed: { name: string; id: string; hidden: boolean }[] = [];
  let from1904 = false;
  const book = yield* openXml(zip, main);
  while (book.next() !== 'end') {
    if (book.kind !== 'open') continue;
    if (book.name === 'workbookPr') from1904 = /^(1|true)$/i.test(book.attribute('date1904') ?? '');
    else if (book.name === 'sheet' && listed.length < IMPORT_LIMITS.parts) {
      const state = book.attribute('state') ?? 'visible';
      listed.push({ name: (book.attribute('name') ?? '').slice(0, 60), id: book.attribute('id') ?? '', hidden: state !== 'visible' });
    }
  }

  const relations = yield* relationsOf(zip, main);
  const partOf = (kind: string) => relations.find(({ type, target }) => type.endsWith(`/${kind}`) && zip.has(target))?.target;
  const stringsPart = partOf('sharedStrings');
  const stylesPart = partOf('styles');
  const shared: Shared = {
    strings: stringsPart ? yield* readStrings(yield* openXml(zip, stringsPart)) : [],
    looks: stylesPart ? yield* readLooks(yield* openXml(zip, stylesPart)) : [],
    from1904,
  };

  const shown = listed.filter(({ hidden }) => !hidden);
  const sheets: Sheet[] = [];
  for (const { name, id } of shown.slice(0, IMPORT_LIMITS.sheets)) {
    const relation = relations.find((one) => one.id === id);
    // Sheets that are only a chart have no cells.
    if (!relation?.type.endsWith('/worksheet')) continue;
    if (!zip.has(relation.target)) throw new SheetError('damaged');
    sheets.push(yield* readSheet(name, yield* openXml(zip, relation.target), shared));
  }
  return { sheets, hidden: listed.length - shown.length };
}

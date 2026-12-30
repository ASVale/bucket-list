/** Reads text with something between the cells: a .csv, a .tsv, or cells pasted in. */
import { IMPORT_LIMITS } from './limits';
import { unguard, type Cell, type Sheet, type SheetRow } from './sheet';
import type { Job } from './slices';

export type Separator = ',' | ';' | '\t' | '|' | null;

const SEPARATORS = ['\t', ';', ',', '|'] as const;
/** Lines looked at when working out what the separator is. */
const SAMPLE = 30;
const STRIDE = 20_000;

/** How many of each separator are outside quotes on each of the first lines. */
function countsIn(text: string): number[][] {
  const lines: number[][] = [];
  let line = [0, 0, 0, 0];
  let quoted = false;
  let used = false;
  // Enough for any thirty sensible lines; a file with none would be read twice.
  const end = Math.min(text.length, 100_000);
  for (let at = 0; at < end && lines.length < SAMPLE; at++) {
    const char = text[at];
    if (char === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (char === '\n' || char === '\r') {
      if (used) lines.push(line);
      line = [0, 0, 0, 0];
      used = false;
      continue;
    } else {
      const which = (SEPARATORS as readonly string[]).indexOf(char);
      if (which >= 0) line[which]++;
    }
    used = true;
  }
  if (used && lines.length < SAMPLE) lines.push(line);
  return lines;
}

/**
 * What stands between the cells. In a file it is whichever is there most
 * steadily. A pasted list has to be more certain: "Lock, Stock and Two Smoking
 * Barrels" on a line of its own is one film and not two cells.
 */
export function separatorOf(text: string, from: 'file' | 'paste'): Separator {
  const lines = countsIn(text);
  // Spreadsheets always copy with tabs, so in something pasted one tab settles it.
  if (from === 'paste' && lines.some(([tabs]) => tabs > 0)) return '\t';
  let best: Separator = null;
  let bestScore = 0;
  SEPARATORS.forEach((separator, which) => {
    const counts = lines.map((line) => line[which]);
    const most = Math.max(0, ...counts);
    if (most === 0) return;
    // How many lines agree with the commonest count that is not none.
    const tally = new Map<number, number>();
    for (const count of counts) if (count > 0) tally.set(count, (tally.get(count) ?? 0) + 1);
    const agreeing = Math.max(...tally.values());
    if (from === 'paste' && (lines.length < 2 || agreeing < lines.length)) return;
    // Titles with a comma in them now and then do not make a second column.
    if (from === 'file' && lines.length > 2 && counts.filter((count) => count > 0).length * 2 < lines.length) return;
    const score = agreeing / lines.length + (counts[0] > 0 ? 0.5 : 0);
    if (score > bestScore) {
      best = separator;
      bestScore = score;
    }
  });
  return best;
}

const { columns: MOST_COLUMNS, cell: MOST_LETTERS } = IMPORT_LIMITS;

export function* readSeparated(
  text: string, name: string, separator: Separator, quotes = true, most: number = IMPORT_LIMITS.rows,
): Job<Sheet> {
  const sheet: Sheet = {
    name, rows: [], width: 0, rowsOver: 0, columnsOver: false, unanswered: 0, faults: 0, from1904: false,
  };
  let at = 0;
  // "sep=;" on the first line is Excel's own way of saying it.
  const said = /^sep=(.)\r?\n/i.exec(text.slice(0, 12));
  const between = said ? said[1] : separator;
  if (said) at = said[0].length;

  let row: SheetRow = { number: said ? 2 : 1, cells: [] };
  let column = 0;
  let used = false;
  let steps = 0;

  const endCell = (raw: string) => {
    const value: Cell = raw.trim() === '' ? null : unguard(raw);
    if (value !== null) {
      used = true;
      if (column >= MOST_COLUMNS) sheet.columnsOver = true;
      else if (sheet.rows.length < most) {
        while (row.cells.length < column) row.cells.push(null);
        row.cells[column] = value;
      }
    }
    column++;
  };
  const endRow = () => {
    if (used) {
      if (sheet.rows.length >= most) sheet.rowsOver++;
      else {
        sheet.rows.push(row);
        sheet.width = Math.max(sheet.width, row.cells.length);
      }
    }
    row = { number: row.number + 1, cells: [] };
    column = 0;
    used = false;
  };

  while (at < text.length) {
    if (++steps % STRIDE === 0) yield;
    let raw = '';
    if (quotes && text[at] === '"') {
      // Quoted: runs to the next lone quote, over as many lines as it takes.
      at++;
      for (;;) {
        const quote = text.indexOf('"', at);
        // Never closed, so it was only ever a character: read the lot again.
        if (quote < 0) return yield* readSeparated(text, name, separator, false, most);
        if (raw.length <= MOST_LETTERS) raw += text.slice(at, Math.min(quote, at + MOST_LETTERS + 1));
        at = quote + 1;
        if (++steps % STRIDE === 0) yield;
        if (text[at] !== '"') break;
        raw += '"';
        at++;
      }
    }
    const start = at;
    while (at < text.length && text[at] !== between && text[at] !== '\n' && text[at] !== '\r') at++;
    raw += text.slice(start, Math.min(at, start + MOST_LETTERS + 1));
    endCell(raw.replace(/\r\n?/g, '\n'));
    if (at < text.length && text[at] === between) {
      at++;
      if (at === text.length) endCell('');
      continue;
    }
    if (at >= text.length) break;
    at += text[at] === '\r' && text[at + 1] === '\n' ? 2 : 1;
    endRow();
  }
  endRow();
  return sheet;
}

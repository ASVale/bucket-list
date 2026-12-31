/** A first guess at what is in a sheet: which row is headings, what each column is. */
import { foldForSearch } from '../social/text';

import { isBlank, isDateCell, textOf, type Cell, type Sheet, type SheetRow } from './sheet';
import { IGNORE, OFFERED, targetById, TARGETS, type Target } from './targets';
import { readDate, scaleOf, type Scale } from './values';

export interface ColumnPlan {
  /** A target's id, or `IGNORE`. */
  target: string;
  /** What ratings in it are out of. */
  scale: Scale;
  /** Dates in it are read as 04/03 for 3 April. */
  monthFirst: boolean;
}

export interface Plan {
  /** Which of `sheet.rows` holds the headings; null when it has none. */
  headings: number | null;
  columns: ColumnPlan[];
}

/** Cells looked at when working out what a column is. */
const SAMPLE = 200;
/** Headings are looked for this far down, below a title or two. */
const TITLES = 5;
/** Less certain than this and the column is left out. */
const ENOUGH = 0.5;

/** "Rating (out of 5):" → "rating out of 5" */
const tidy = (heading: string) => foldForSearch(heading).replace(/[^a-z0-9#%]+/g, ' ').trim();
/** Without what is in brackets: "Rating (out of 5)" → "rating" */
const bare = (heading: string) => tidy(heading.replace(/\([^)]*\)|\[[^\]]*\]/g, ' '));

/** How well a heading names a target: 1 exactly, less if it is only in there somewhere. */
function named(heading: string, { headings, label }: Target): number {
  const said = tidy(heading);
  if (!said || said.length > 40) return 0;
  const short = bare(heading);
  const known = (text: string) => text !== '' && (headings.includes(text) || text === label.toLowerCase());
  if (known(said) || known(short)) return 1;
  const words = ` ${said} `;
  return headings.some((one) => one.length > 2 && words.includes(` ${one} `)) ? 0.6 : 0;
}

const exactly = (cell: Cell) => typeof cell === 'string' && TARGETS.some((target) => named(cell, target) === 1);
const roughly = (cell: Cell) => typeof cell === 'string' && TARGETS.some((target) => named(cell, target) > 0);

/** Which row is headings, or null if the first row is already one of the things. */
export function findHeadings({ rows, width }: Sheet): number | null {
  const filled = rows.slice(0, TITLES).map((row) => row.cells.filter((cell) => !isBlank(cell)));
  for (const [index, cells] of filled.entries()) {
    if (cells.some((cell) => typeof cell !== 'string')) continue;
    // Only a title or two stands above headings, never whole rows of things.
    if (filled.slice(0, index).some((above) => above.length >= cells.length)) continue;
    // "Done" over a column that goes on to say "done" is one of the answers.
    const repeated = rows[index].cells.some(
      (cell, column) => exactly(cell) && cellsOf(rows.slice(index + 1), column).some((below) => tidy(textOf(below)) === tidy(textOf(cell))),
    );
    if (repeated) continue;
    // One word on its own has to be the very word, or "Book club" would be a heading.
    if (width === 1 ? exactly(cells[0]) : cells.length > 1 && cells.some(exactly) && cells.filter(roughly).length * 3 >= cells.length) {
      return index;
    }
  }
  // Nothing known, but words over a column of numbers or dates are its heading.
  const [first, ...rest] = rows;
  if (!first || rest.length === 0 || first.cells.some((cell) => !isBlank(cell) && typeof cell !== 'string')) return null;
  const odd = first.cells.some((cell, column) => {
    if (isBlank(cell) || readDate(cell) || !Number.isNaN(Number(cell))) return false;
    const below = cellsOf(rest, column);
    const plain = below.filter((one) => typeof one === 'number' || isDateCell(one) || !Number.isNaN(Number(textOf(one))) || readDate(one));
    return below.length > 0 && plain.length / below.length >= 0.7;
  });
  return odd ? 0 : null;
}

/** What is in a column, blanks left out, as far down as it takes to tell. */
export function cellsOf(rows: readonly SheetRow[], column: number, most = SAMPLE): Cell[] {
  const cells: Cell[] = [];
  for (const row of rows) {
    const cell = row.cells[column];
    if (!isBlank(cell)) cells.push(cell);
    if (cells.length >= most) break;
  }
  return cells;
}

export const headingOf = (sheet: Sheet, headings: number | null, column: number): string =>
  headings === null ? '' : textOf(sheet.rows[headings]?.cells[column]).replace(/\s+/g, ' ').trim();

/** The rows below the headings: the things themselves. */
export const rowsBelow = ({ rows }: Sheet, headings: number | null): SheetRow[] =>
  headings === null ? rows : rows.slice(headings + 1);

function likelihood(target: Target, heading: string, cells: readonly Cell[]): number {
  const name = named(heading, target);
  // An empty column under a good heading is still that column.
  const fit = cells.length === 0 ? 0.6 : target.fits(cells);
  // One or two odd cells do not overrule a plain heading; a column of them does.
  if (name > 0 && fit < 0.2) return cells.length < 3 && name === 1 ? ENOUGH + 0.05 : 0;
  if (name > 0) return name * (0.6 + 0.4 * fit) + fit * 0.2;
  return cells.length === 0 ? 0 : fit * target.alone;
}

/** What each column is most likely to be. Each target is used once; the name always is. */
export function guessColumns(sheet: Sheet, headings: number | null): ColumnPlan[] {
  const below = rowsBelow(sheet, headings);
  const columns = Array.from({ length: sheet.width }, (_, column) => ({
    heading: headingOf(sheet, headings, column),
    cells: cellsOf(below, column),
  }));
  const guesses = columns
    .flatMap(({ heading, cells }, column) =>
      TARGETS.map((target) => ({ column, target: target.id, sure: likelihood(target, heading, cells) })),
    )
    .filter(({ sure }) => sure >= ENOUGH)
    // Equally sure: the column further left, then the target listed first.
    .sort((a, b) => b.sure - a.sure);
  const chosen = new Map<number, string>();
  const used = new Set<string>();
  for (const { column, target } of guesses) {
    if (chosen.has(column) || used.has(target)) continue;
    chosen.set(column, target);
    used.add(target);
  }
  if (!used.has('title')) {
    const name = targetById('title')!;
    const free = columns.map(({ cells }, column) => ({
      column,
      // Names can be long enough to pass for notes.
      fit: cells.length === 0 || !['note', undefined].includes(chosen.get(column)) ? -1 : name.fits(cells),
    }));
    const best = free.reduce((a, b) => (b.fit > a.fit ? b : a), { column: 0, fit: -1 });
    // Better a wrong name that can be changed than none at all.
    chosen.set(best.column, 'title');
  }
  return columns.map(({ heading, cells }, column) => ({
    target: OFFERED.find(({ id }) => id === chosen.get(column))?.id ?? IGNORE,
    scale: scaleOf(heading, cells),
    monthFirst: false,
  }));
}

export function planFor(sheet: Sheet, headings: number | null = findHeadings(sheet)): Plan {
  return { headings, columns: guessColumns(sheet, headings) };
}

/** Give a column a job, taking it away from any other column that had it. */
export function assign(plan: Plan, column: number, target: string): Plan {
  return {
    ...plan,
    columns: plan.columns.map((one, index) =>
      index === column ? { ...one, target } : target !== IGNORE && one.target === target ? { ...one, target: IGNORE } : one,
    ),
  };
}

export interface DateClues {
  /** Dates that could be read either way round. */
  either: number;
  /** Dates that only make sense month first. */
  american: number;
}

/** What can be told about which way round the dates in a column are. */
export function dateClues(rows: readonly SheetRow[], column: number): DateClues {
  const clues = { either: 0, american: 0 };
  for (const cell of cellsOf(rows, column, rows.length)) {
    const date = readDate(cell);
    if (date?.either) clues.either++;
    if (date?.american) clues.american++;
  }
  return clues;
}

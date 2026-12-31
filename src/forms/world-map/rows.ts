import type { ItemView } from '@/core';

/**
 * What the drawer lists, as rows of known height so that 195 of them can be
 * windowed and any one scrolled to. A row is a heading, a line of words, or as
 * many things side by side as the drawer has columns.
 */
export type DrawerRow =
  | { kind: 'head'; key: string; title: string; note: string; quiet: boolean }
  | { kind: 'note'; key: string; text: string }
  | { kind: 'link'; key: string }
  /** How a thing is ticked off, always first. */
  | { kind: 'how'; key: string; text: string }
  | { kind: 'items'; key: string; items: ItemView[]; quiet: boolean };

const ROW = { head: 30, note: 60, link: 58, how: 42, items: 48 } as const;

/** How tall a row stands with its words `text` times the usual size. */
export const rowHeight = (kind: DrawerRow['kind'], text = 1) => Math.round(ROW[kind] * text);

export interface Section {
  /** What its heading says, and what the index calls it. */
  title: string;
  /** Three or four letters for the index along the top: "EUR". */
  short: string;
  done: number;
  total: number;
  /** Where its heading is in the rows of the to-do tab, or -1 if it has none there. */
  at: number;
  ids: string[];
}

const SHORT: Record<string, string> = {
  Africa: 'AFR',
  Asia: 'ASIA',
  Europe: 'EUR',
  'North America': 'N.AM',
  'South America': 'S.AM',
  Oceania: 'OCE',
};

/** "North America" → "N.AM"; anything else, its first four letters. */
export function shortName(group: string): string {
  return SHORT[group] ?? group.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 4).toUpperCase();
}

function chunk(items: readonly ItemView[], columns: number, key: string, quiet: boolean): DrawerRow[] {
  const out: DrawerRow[] = [];
  for (let i = 0; i < items.length; i += columns) {
    out.push({ kind: 'items', key: `${key}-${items[i].id}`, items: items.slice(i, i + columns), quiet });
  }
  return out;
}

interface TodoInput {
  shortlist: readonly ItemView[];
  rest: readonly ItemView[];
  /** Every item, to count each group's done against its all. */
  items: readonly ItemView[];
  columns: number;
  words: { shortlist: string; rest: string; noShortlist: string; todo: string };
  /** Whether the list keeps a shortlist apart from the rest at all. */
  keepsShortlist: boolean;
  /** How a thing is ticked off, said above them all while there is anything to tick. */
  how?: string;
}

/**
 * The to-do tab: the shortlist, then everything else under its group (its
 * continent), in the order the list gives the groups. With no rest there is no
 * second part and no divider.
 */
export function todoRows(input: TodoInput): { rows: DrawerRow[]; sections: Section[] } {
  const { shortlist, rest, items, columns, words, keepsShortlist, how } = input;
  const rows: DrawerRow[] = [];
  if (how && shortlist.length + rest.length > 0) rows.push({ kind: 'how', key: 'how', text: how });
  const split = rest.length > 0;

  // A list that keeps no shortlist has only its groups; one that does says so even when it is empty.
  if (shortlist.length > 0 ? split || keepsShortlist : split && keepsShortlist) {
    rows.push({ kind: 'head', key: 'head-short', title: words.shortlist, note: String(shortlist.length), quiet: false });
    if (shortlist.length === 0) rows.push({ kind: 'note', key: 'no-short', text: words.noShortlist });
  }
  rows.push(...chunk(shortlist, columns, 'short', false));

  // Groups in the order the list first names them.
  const order: string[] = [];
  const tally = new Map<string, { done: number; total: number; ids: string[] }>();
  for (const item of items) {
    const group = item.group?.trim() || '';
    let known = tally.get(group);
    if (!known) {
      known = { done: 0, total: 0, ids: [] };
      tally.set(group, known);
      order.push(group);
    }
    known.total += 1;
    known.ids.push(item.id);
    if (item.status === 'done') known.done += 1;
  }
  const grouped = order.filter((group) => group !== '').length > 1;
  const sections: Section[] = [];
  if (split) {
    if (!grouped) {
      rows.push({ kind: 'head', key: 'head-rest', title: words.rest, note: String(rest.length), quiet: true });
      rows.push(...chunk(rest, columns, 'rest', true));
    } else {
      for (const group of order) {
        const its = rest.filter((item) => (item.group?.trim() || '') === group);
        const counts = tally.get(group)!;
        const title = group || 'Elsewhere';
        const at = its.length > 0 ? rows.length : -1;
        if (its.length > 0) {
          rows.push({ kind: 'head', key: `head-${title}`, title, note: `${its.length} ${words.todo}`, quiet: true });
          rows.push(...chunk(its, columns, `rest-${title}`, true));
        }
        sections.push({ title, short: shortName(title), done: counts.done, total: counts.total, at, ids: counts.ids });
      }
    }
  }
  return { rows, sections };
}

interface DoneInput {
  done: readonly ItemView[];
  columns: number;
  /** Whether to lead with the way to the timeline. */
  link: boolean;
}

/** The done tab: newest first, under the year each was done. */
export function doneRows({ done, columns, link }: DoneInput): DrawerRow[] {
  const rows: DrawerRow[] = [];
  if (link && done.length > 0) rows.push({ kind: 'link', key: 'link' });
  const years: string[] = [];
  const byYear = new Map<string, ItemView[]>();
  for (const item of done) {
    const year = item.doneAt && !Number.isNaN(Date.parse(item.doneAt)) ? String(new Date(item.doneAt).getFullYear()) : '';
    const known = byYear.get(year);
    if (known) known.push(item);
    else {
      byYear.set(year, [item]);
      years.push(year);
    }
  }
  // The undated come last, whatever order they arrived in.
  years.sort((a, b) => (a === '' ? 1 : b === '' ? -1 : 0));
  for (const year of years) {
    const its = byYear.get(year)!;
    if (years.length > 1 || year === '') {
      rows.push({ kind: 'head', key: `year-${year}`, title: year || 'Some time or other', note: String(its.length), quiet: false });
    }
    rows.push(...chunk(its, columns, `done-${year}`, false));
  }
  return rows;
}

/** Where each row starts, for a list that is told its rows' heights. */
export function offsetsOf(rows: readonly DrawerRow[], text = 1): number[] {
  const out: number[] = [];
  let top = 0;
  for (const row of rows) {
    out.push(top);
    top += rowHeight(row.kind, text);
  }
  out.push(top);
  return out;
}

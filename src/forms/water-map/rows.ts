import type { ItemView } from '@/core';

import { REGIONS, regionOf } from './regions';

/**
 * What the drawer lists, as rows of known height, so that five hundred waters
 * can be windowed and any one scrolled to. A row is a heading, a line of
 * words, or as many things side by side as the drawer has columns.
 */
export type DrawerRow =
  | { kind: 'head'; key: string; title: string; note: string; quiet: boolean }
  | { kind: 'note'; key: string; text: string }
  /** How a thing is ticked off, always first. */
  | { kind: 'how'; key: string; text: string }
  | { kind: 'todo'; key: string; items: ItemView[]; quiet: boolean }
  | { kind: 'done'; key: string; items: ItemView[] };

const ROW = { head: 32, note: 66, how: 40, todo: 50, done: 80 } as const;

/** How tall a row stands with its words `text` times the usual size. */
export const rowHeight = (kind: DrawerRow['kind'], text = 1) => Math.round(ROW[kind] * text);

export interface Section {
  id: string;
  title: string;
  /** For the buttons along the top. */
  short: string;
  done: number;
  total: number;
  ids: string[];
}

const area = (item: ItemView) => (typeof item.facts?.areaKm2 === 'number' ? item.facts.areaKm2 : 0);
/** The biggest first, the way a gazetteer leads with the oceans; then by name. */
const bySize = (a: ItemView, b: ItemView) => area(b) - area(a) || a.title.localeCompare(b.title);

/**
 * The parts of the world the list falls into, in the order they are shown.
 * A list of waters is filed by where each water is; any other list by the
 * groups it gives its own things.
 */
export function sectionsOf(items: readonly ItemView[], home: boolean): { sections: Section[]; of: Map<string, string> } {
  const of = new Map<string, string>();
  const found = new Map<string, Section>();
  const order: string[] = [];
  for (const item of items) {
    const group = item.group?.trim() || '';
    const id = home ? regionOf(item) : group;
    of.set(item.id, id);
    let section = found.get(id);
    if (!section) {
      const region = home ? REGIONS.find((one) => one.id === id) : undefined;
      const title = region?.title ?? (group || 'Everything else');
      section = { id, title, short: region?.short ?? (title.length > 16 ? `${title.slice(0, 15).trimEnd()}…` : title), done: 0, total: 0, ids: [] };
      found.set(id, section);
      order.push(id);
    }
    section.total += 1;
    section.ids.push(item.id);
    if (item.status === 'done') section.done += 1;
  }
  const ids = home ? REGIONS.map((region) => region.id).filter((id) => found.has(id)) : order;
  return { sections: ids.map((id) => found.get(id)!), of };
}

function chunk(items: readonly ItemView[], columns: number, key: string, kind: 'todo' | 'done', quiet: boolean): DrawerRow[] {
  const out: DrawerRow[] = [];
  for (let i = 0; i < items.length; i += columns) {
    const group = items.slice(i, i + columns);
    out.push(kind === 'todo' ? { kind, key: `${key}-${items[i].id}`, items: group, quiet } : { kind, key: `${key}-${items[i].id}`, items: group });
  }
  return out;
}

const matcher = (query: string) => {
  const wanted = query.trim().toLowerCase();
  return wanted ? (item: ItemView) => item.title.toLowerCase().includes(wanted) || (item.subtitle ?? '').toLowerCase().includes(wanted) : null;
};

interface TodoInput {
  shortlist: readonly ItemView[];
  rest: readonly ItemView[];
  sections: readonly Section[];
  /** Which section each thing is in. */
  of: ReadonlyMap<string, string>;
  columns: number;
  words: { shortlist: string; rest: string; noShortlist: string; todo: string; honest: string; nothingFound(query: string): string };
  /** Whether the list keeps a shortlist apart from the rest at all. */
  keepsShortlist: boolean;
  home: boolean;
  /** One section only, or null for all. */
  only: string | null;
  query: string;
  /** How a thing is ticked off, said above them all while there is anything to tick. */
  how?: string;
}

/**
 * The to-do tab: the shortlist, then everything else under its part of the
 * world. With no rest there is no second part and no divider. `shown` is
 * every thing listed, for the picker to choose among.
 */
export function todoRows(input: TodoInput): { rows: DrawerRow[]; shown: ItemView[] } {
  const { sections, of, columns, words, keepsShortlist, home, only, query, how } = input;
  const match = matcher(query);
  const keep = (item: ItemView) => (!only || of.get(item.id) === only) && (!match || match(item));
  const shortlist = input.shortlist.filter(keep);
  const rest = input.rest.filter(keep);
  const narrowed = !!only || !!match;
  const rows: DrawerRow[] = [];
  const split = input.rest.length > 0;
  if (how && shortlist.length + rest.length > 0) rows.push({ kind: 'how', key: 'how', text: how });

  if (shortlist.length > 0 ? split || keepsShortlist : split && keepsShortlist && !narrowed) {
    rows.push({ kind: 'head', key: 'head-short', title: words.shortlist, note: String(shortlist.length), quiet: false });
    if (shortlist.length === 0) rows.push({ kind: 'note', key: 'no-short', text: words.noShortlist });
  }
  rows.push(...chunk(shortlist, columns, 'short', 'todo', false));

  if (rest.length > 0) {
    const grouped = sections.length > 1;
    if (!grouped) {
      rows.push({ kind: 'head', key: 'head-rest', title: words.rest, note: String(rest.length), quiet: true });
      rows.push(...chunk(home ? [...rest].sort(bySize) : rest, columns, 'rest', 'todo', true));
    } else {
      for (const section of sections) {
        const its = rest.filter((item) => of.get(item.id) === section.id);
        if (its.length === 0) continue;
        rows.push({ kind: 'head', key: `head-${section.id}`, title: section.title, note: `${its.length} ${words.todo}`, quiet: true });
        rows.push(...chunk(home ? its.sort(bySize) : its, columns, `rest-${section.id}`, 'todo', true));
      }
    }
  }
  if (match && shortlist.length + rest.length === 0) rows.push({ kind: 'note', key: 'none-found', text: words.nothingFound(query.trim()) });
  else if (words.honest && rows.length > 0) rows.push({ kind: 'note', key: 'honest', text: words.honest });
  return { rows, shown: [...shortlist, ...rest] };
}

/** The done tab: the newest first, as the list gives them. */
export function doneRows(input: { done: readonly ItemView[]; columns: number; query: string; words: { nothingFound(query: string): string } }): { rows: DrawerRow[]; shown: ItemView[] } {
  const match = matcher(input.query);
  const done = match ? input.done.filter(match) : [...input.done];
  const rows = chunk(done, input.columns, 'done', 'done', false);
  if (match && done.length === 0) rows.push({ kind: 'note', key: 'none-found', text: input.words.nothingFound(input.query.trim()) });
  return { rows, shown: done };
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

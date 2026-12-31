import type { ItemView } from '@/core';

import type { Metrics } from './metrics';

/** The wall from top to bottom, a rail at a time: what the page's list is given to draw. */
export type WallRow = { key: string; h: number; top: number } & (
  | { kind: 'held'; item: ItemView; chosen: boolean }
  | { kind: 'sign'; title: string; note: string; big?: boolean }
  | { kind: 'tags'; items: ItemView[]; big: boolean }
  | { kind: 'scarves'; items: ItemView[] }
  | { kind: 'how'; text: string }
  | { kind: 'say'; text: string; bare?: boolean }
  | { kind: 'full'; total: number }
  | { kind: 'table' }
  | { kind: 'rail' }
  | { kind: 'invite'; item: ItemView | null }
  | { kind: 'end' }
);
/** The same before it is known where it comes. */
type Loose = WallRow extends infer Row ? (Row extends WallRow ? Omit<Row, 'top'> : never) : never;

export interface Standing {
  group: string;
  done: number;
  total: number;
}

/** Each group of the list and how much of it is done, in the list's own order. */
export function standings(items: readonly ItemView[], order: readonly { group?: string }[]): Standing[] {
  const table = new Map<string, Standing>();
  [...order, ...items].forEach(({ group }) => {
    if (group && !table.has(group)) table.set(group, { group, done: 0, total: 0 });
  });
  items.forEach(({ group, status }) => {
    const row = group && table.get(group);
    if (!row) return;
    row.total++;
    if (status === 'done') row.done++;
  });
  return [...table.values()].filter(({ total }) => total > 0);
}

const inRows = <T,>(items: readonly T[], across: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / across) }, (_, at) => items.slice(at * across, (at + 1) * across));

function byGroup(items: readonly ItemView[], groups: readonly Standing[]): [group: string | null, items: ItemView[]][] {
  const known = groups.map(({ group }): [string | null, ItemView[]] => [group, items.filter((item) => item.group === group)]);
  const loose = items.filter((item) => !item.group);
  return [...known, [null, loose] as [string | null, ItemView[]]].filter(([, own]) => own.length > 0);
}

const placed = (rows: Loose[]): WallRow[] => {
  let top = 0;
  return rows.map((row) => {
    const here = { ...row, top } as WallRow;
    top += row.h;
    return here;
  });
};

/** Bare rails for as far as the eye can see, and a course or two of brick to end on. */
function filled(rows: Loose[], m: Metrics, deep: number): Loose[] {
  let left = deep - rows.reduce((sum, { h }) => sum + h, 0);
  const more: Loose[] = [];
  for (; left > 60; left -= m.scarf.row) more.push({ key: `bare-${more.length}`, kind: 'rail', h: Math.min(left, m.scarf.row) });
  return more.length > 0 ? [...rows, ...more] : [...rows, { key: 'end', kind: 'end', h: 40 }];
}

/** A sign on the brick. Large, a long line under it goes on two on a narrow phone. */
const signHeight = ({ grown, width }: Metrics, note = '') => Math.round((note.length < 24 ? 42 : 50) * grown) + (grown > 1 && width < 350 && note.length > 36 ? Math.round(17 * grown) : 0);
/** How a thing is ticked off, painted on the brick: as many lines as it takes. */
const howHeight = ({ grown, list }: Metrics, text: string) => Math.ceil((text.length * 15 * grown * 0.415) / (list.w - 28)) * Math.round(18 * grown) + 7;
export const TABLE_ROW = 44;
/** The words over the table. */
export const tableHead = (grown: number) => Math.round(74 * grown);
export const tableHeight = (groups: number, grown = 1) => tableHead(grown) + groups * TABLE_ROW;

export interface WallWords {
  shortlist: string;
  rest: string;
  restNote: string;
  how: string;
  empty: string;
  noneDone: string;
  noneHere(group: string): string;
  bare(count: number): string;
  hung(count: number, of: number): string;
}

interface Given {
  m: Metrics;
  words: WallWords;
  groups: Standing[];
  /** Only this group, if one has been chosen. */
  only: string | null;
  /** How much of the wall shows at once: there is a rail along it all the way down, whatever is on it. */
  deep: number;
}

export function toGoRows({ m, words, groups, only, deep }: Given, given: { shortlist: ItemView[]; rest: ItemView[]; next: ItemView | null; total: number; keeps?: boolean }): WallRow[] {
  const ours = (item: ItemView) => !only || item.group === only;
  const [shortlist, rest] = [given.shortlist.filter(ours), given.rest.filter(ours)];
  const rows: Loose[] = [];
  if (given.total === 0) return placed(filled([{ key: 'empty', kind: 'say', text: words.empty, bare: true, h: m.scarf.row }], m, deep));
  const next = given.next && ours(given.next) ? given.next : null;
  if (next) {
    const chosen = given.shortlist.some(({ id }) => id === next.id);
    // Large, the ground under it may take two lines.
    const under = m.grown === 1 || m.wide || (m.width >= 350 && (next.subtitle ?? next.title).length < 15) ? 0 : Math.round(26 * m.grown);
    rows.push({ key: `held-${next.id}`, kind: 'held', item: next, chosen, h: m.held.row + under });
  }
  else if ((!only && !given.next) || shortlist.length + rest.length === 0) {
    const total = only ? (groups.find(({ group }) => group === only)?.total ?? 0) : given.total;
    rows.push({ key: 'full', kind: 'full', total, h: m.held.row + 64 });
  }
  if (shortlist.length + rest.length > 0) rows.push({ key: 'how', kind: 'how', text: words.how, h: howHeight(m, words.how) });

  const wanted = shortlist.filter(({ id }) => id !== next?.id);
  const unlisted = Boolean(given.keeps) && given.shortlist.length === 0 && given.rest.length > 0;
  const others = rest.filter(({ id }) => id !== next?.id);
  const hang = (items: ItemView[], big: boolean, name: string) =>
    inRows(items, (big ? m.big : m.small).across).forEach((own, at) =>
      rows.push({ key: `${name}-${at}`, kind: 'tags', items: own, big, h: (big ? m.big : m.small).row }));
  if (wanted.length > 0) {
    rows.push({ key: 'shortlist', kind: 'sign', title: words.shortlist, note: '', h: signHeight(m) });
    hang(wanted, true, 'short');
  }
  if (unlisted && !only) {
    rows.push({ key: 'shortlist', kind: 'sign', title: words.shortlist, note: '', h: signHeight(m) });
    rows.push({ key: 'invite', kind: 'invite', item: next, h: m.big.row + (m.grown > 1 && !m.wide ? 56 : 0) });
  }
  if (others.length > 0) {
    if (given.shortlist.length > 0 || (unlisted && !only)) rows.push({ key: 'rest', kind: 'sign', big: true, title: words.rest, note: words.restNote, h: signHeight(m, words.restNote) + 14 });
    byGroup(others, groups).forEach(([group, own]) => {
      if (group || groups.length > 0) rows.push({ key: `sign-${group}`, kind: 'sign', title: group ?? 'And the rest', note: words.bare(own.length), h: signHeight(m) });
      hang(own, false, `rest-${group}`);
    });
  }
  return placed(filled(rows, m, deep));
}

export function beenRows({ m, words, groups, only, deep }: Given, done: readonly ItemView[]): WallRow[] {
  const rows: Loose[] = [];
  const ours = only ? done.filter((item) => item.group === only) : done;
  if (ours.length === 0) {
    rows.push({ key: 'none', kind: 'say', text: only && done.length > 0 ? words.noneHere(only) : words.noneDone, bare: true, h: m.scarf.row });
  }
  byGroup(ours, groups).forEach(([group, own]) => {
    if (group || groups.length > 0) {
      const total = groups.find((one) => one.group === group)?.total ?? own.length;
      rows.push({ key: `sign-${group}`, kind: 'sign', title: group ?? 'And the rest', note: words.hung(own.length, total), h: signHeight(m) });
    }
    inRows(own, m.scarf.across).forEach((items, at) => rows.push({ key: `rail-${group}-${at}`, kind: 'scarves', items, h: m.scarf.row }));
  });
  if (!m.side && groups.length > 1 && !only && done.length > 0) rows.push({ key: 'table', kind: 'table', h: tableHeight(groups.length, m.grown) + 40 });
  return placed(filled(rows, m, deep));
}

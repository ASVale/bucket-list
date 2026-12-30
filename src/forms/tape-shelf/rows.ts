import type { ItemView } from '@/core';

export type PileRow =
  | { key: string; kind: 'tapes'; items: ItemView[]; quiet: boolean }
  | { key: string; kind: 'board'; text: string };

/** The pile as rows, `columns` tapes to each. */
export function rowsOf(first: readonly ItemView[], rest: readonly ItemView[], columns: number, between: string): PileRow[] {
  const inRows = (items: readonly ItemView[], quiet: boolean): PileRow[] =>
    Array.from({ length: Math.ceil(items.length / columns) }, (_, at) => {
      const row = items.slice(at * columns, (at + 1) * columns);
      return { key: row[0].id, kind: 'tapes', items: row, quiet };
    });
  return [...inRows(first, false), ...(rest.length > 0 ? [{ key: 'between', kind: 'board' as const, text: between }] : []), ...inRows(rest, true)];
}

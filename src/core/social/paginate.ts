/** Cursor pagination that stays correct while rows are added and removed. */

export interface Page<T> {
  items: T[];
  /** Pass back to get the next page; null when this is the last. */
  nextCursor: string | null;
}

export const PAGE_SIZE = { default: 20, max: 50 } as const;

export interface PageRequest {
  cursor?: string | null;
  limit?: number;
}

/**
 * Rows ordered by a number, highest first, then by id. The cursor names the
 * last row seen by value, so a row deleted or added meanwhile causes no gap or
 * repeat. Returns null for a cursor this function did not make.
 */
export function paginate<T>(
  rows: readonly T[],
  keyOf: (row: T) => { value: number; id: string },
  { cursor, limit = PAGE_SIZE.default }: PageRequest = {},
): Page<T> | null {
  const size = Math.min(Math.max(1, Math.floor(limit) || 1), PAGE_SIZE.max);
  const sorted = rows
    .map((row) => ({ row, key: keyOf(row) }))
    .sort((a, b) => b.key.value - a.key.value || (a.key.id < b.key.id ? -1 : 1));

  let rest = sorted;
  if (cursor) {
    const match = /^(-?\d+(?:\.\d+)?)~(.+)$/.exec(cursor);
    if (!match) return null;
    const value = Number(match[1]);
    const id = match[2]!;
    rest = sorted.filter(({ key }) => key.value < value || (key.value === value && key.id > id));
  }
  const page = rest.slice(0, size);
  const last = page[page.length - 1];
  return {
    items: page.map(({ row }) => row),
    nextCursor: last && rest.length > size ? `${last.key.value}~${last.key.id}` : null,
  };
}

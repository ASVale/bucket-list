export type Span = 'wide' | 'half';

/**
 * Lay objects out in rows: a wide one takes a row, halves pair up. A half
 * holds its place in the order and the next half joins it there, so wide
 * objects never leave a hole. An odd half at the end sits alone.
 */
export function arrange<T>(objects: readonly T[], spanOf: (object: T) => Span): T[][] {
  const rows: T[][] = [];
  let open: T[] | null = null;
  for (const object of objects) {
    if (spanOf(object) === 'wide') {
      rows.push([object]);
    } else if (open) {
      open.push(object);
      open = null;
    } else {
      open = [object];
      rows.push(open);
    }
  }
  return rows;
}

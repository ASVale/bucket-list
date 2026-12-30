import type { ItemId } from './types';

/** Move the id at index `from` to index `to`. Out-of-range moves do nothing. */
export function move(queue: readonly ItemId[], from: number, to: number): ItemId[] {
  const next = [...queue];
  if (
    from === to ||
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= next.length ||
    to >= next.length
  ) {
    return next;
  }
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Put `itemId` at the top of the queue ("do next"). Unknown ids do nothing. */
export function makeNext(queue: readonly ItemId[], itemId: ItemId): ItemId[] {
  if (!queue.includes(itemId)) return [...queue];
  return [itemId, ...queue.filter((id) => id !== itemId)];
}

/**
 * Apply an order chosen by dragging. `order` may cover only some of the queue
 * (a filtered view): those ids take the given order in the slots they already
 * occupied, and every other id stays exactly where it was. Ids not in the
 * queue are ignored.
 */
export function reorder(queue: readonly ItemId[], order: readonly ItemId[]): ItemId[] {
  const inQueue = new Set(queue);
  const wanted = order.filter((id, index) => inQueue.has(id) && order.indexOf(id) === index);
  const moving = new Set(wanted);
  let cursor = 0;
  return queue.map((id) => (moving.has(id) ? wanted[cursor++] : id));
}

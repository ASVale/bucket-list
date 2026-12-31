import type { ItemId, ItemView } from '@/core';

/** Things whose comments are looked at for the last one said. Each is a question to the service, and a group has many lists. */
const LOOK_AT = 4;

/** What is to do, in the order it had: anything new on top, and what was ticked just now where it was. */
export function inHeldOrder(items: readonly ItemView[], first: readonly ItemId[], held: readonly ItemId[]): ItemView[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const known = new Set(first);
  const added = items.filter((item) => item.status === 'todo' && !known.has(item.id));
  const still = first.flatMap((id) => {
    const item = byId.get(id);
    return item && (item.status === 'todo' || held.includes(id)) ? [item] : [];
  });
  return [...added, ...still];
}

/** Which things to look at: the last one ticked, and then those most is said about. */
export function worthALook(counts: Readonly<Record<ItemId, number>>, lastTicked: ItemId | undefined, most = LOOK_AT): ItemId[] {
  const said = Object.keys(counts).filter((id) => counts[id] > 0);
  return said.sort((a, b) => Number(b === lastTicked) - Number(a === lastTicked) || counts[b] - counts[a]).slice(0, most);
}

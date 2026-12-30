import type { ItemView } from '../types';

export interface Part {
  name: string;
  done: number;
  total: number;
}

function count(items: readonly ItemView[], namesOf: (item: ItemView) => readonly string[]): Part[] {
  const parts = new Map<string, Part>();
  for (const item of items) {
    for (const name of new Set(namesOf(item))) {
      const part = parts.get(name) ?? { name, done: 0, total: 0 };
      part.total += 1;
      if (item.status === 'done') part.done += 1;
      parts.set(name, part);
    }
  }
  return [...parts.values()];
}

/** Largest first; equals by name, so the order does not move as things are ticked. */
const bySize = (a: Part, b: Part) => b.total - a.total || a.name.localeCompare(b.name, 'en');

/** Progress in each section. Empty unless the list has at least two. */
export function byGroup(items: readonly ItemView[]): Part[] {
  const parts = count(items, (item) => (item.group ? [item.group] : [])).sort(bySize);
  return parts.length >= 2 ? parts : [];
}

/** Progress under each tag that at least two items carry. Empty unless two such tags exist. */
export function byTag(items: readonly ItemView[]): Part[] {
  const parts = count(items, (item) => item.tags ?? [])
    .filter((part) => part.total >= 2)
    .sort(bySize);
  return parts.length >= 2 ? parts : [];
}

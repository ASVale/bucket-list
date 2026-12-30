import type { ItemId, ItemView } from '@/core';
import { goesWith } from '@/ui/sheets/words';

export type EditRow =
  | { kind: 'section'; key: string; name: string; ids: ItemId[] }
  | { kind: 'item'; key: string; item: ItemView };

const NO_SECTION = '';

/** The sections on a list, in the order they first turn up. */
export function sectionsOf(items: readonly ItemView[]): string[] {
  return [...new Set(items.flatMap((item) => (item.group ? [item.group] : [])))];
}

/** Every tag in use, most used first. */
export function tagsOf(items: readonly ItemView[]): string[] {
  const counts = new Map<string, number>();
  for (const item of items) for (const tag of item.tags ?? []) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag);
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Items whose name, detail, section or a tag has the words looked for. */
export function finds(items: readonly ItemView[], query: string): ItemView[] {
  const wanted = plain(query).split(/\s+/).filter(Boolean);
  if (wanted.length === 0) return [...items];
  return items.filter((item) => {
    const text = plain([item.title, item.subtitle, item.group, ...(item.tags ?? [])].filter(Boolean).join(' '));
    return wanted.every((word) => text.includes(word));
  });
}

/**
 * The rows of the page: a heading for each section, what has none at the end.
 * Without any sections there are no headings.
 */
export function editRows(items: readonly ItemView[]): EditRow[] {
  const sections = new Map<string, ItemView[]>(sectionsOf(items).map((name) => [name, []]));
  if (sections.size === 0) return items.map((item) => ({ kind: 'item', key: item.id, item }));
  sections.set(NO_SECTION, []);
  for (const item of items) sections.get(item.group ?? NO_SECTION)?.push(item);
  return [...sections].flatMap(([name, rows]): EditRow[] =>
    rows.length === 0
      ? []
      : [
          { kind: 'section', key: `section:${name}`, name, ids: rows.map(({ id }) => id) },
          ...rows.map((item): EditRow => ({ kind: 'item', key: item.id, item })),
        ],
  );
}

export type Spread = 'all' | 'some' | 'none';

/** How much of what is chosen has a tag. */
export function tagSpread(chosen: readonly ItemView[], tag: string): Spread {
  const having = chosen.filter((item) => item.tags?.includes(tag)).length;
  return having === 0 ? 'none' : having === chosen.length ? 'all' : 'some';
}

/** Tapping a tag puts it on everything chosen, or takes it off if all have it. */
export function withTag(item: ItemView, tag: string, on: boolean): string[] {
  const others = (item.tags ?? []).filter((one) => one !== tag);
  return on ? [...others, tag] : others;
}

/** Add or drop several ids at once: drops them only if every one was chosen. */
export function toggleAll(chosen: ReadonlySet<ItemId>, ids: readonly ItemId[]): Set<ItemId> {
  const next = new Set(chosen);
  const dropping = ids.length > 0 && ids.every((id) => chosen.has(id));
  for (const id of ids) {
    if (dropping) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** What deleting would throw away besides the lines themselves. */
export function lossOf(chosen: readonly ItemView[], done: string): string {
  if (chosen.length === 1) return goesWith(chosen[0]) ?? 'It cannot be undone.';
  const ticked = chosen.filter((item) => item.status === 'done').length;
  const notes = chosen.filter((item) => item.note).length;
  const parts = [
    ticked > 0 ? `${ticked === chosen.length ? (ticked === 1 ? 'it is' : 'all are') : `${ticked} of them ${ticked === 1 ? 'is' : 'are'}`} ${done}, and the dates and ratings go too` : null,
    notes > 0 ? `${notes === 1 ? 'one note' : `${notes} notes`} will be lost` : null,
  ].filter((part) => part !== null);
  const upper = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  return [...parts, 'it cannot be undone'].map((part) => `${upper(part)}.`).join(' ');
}

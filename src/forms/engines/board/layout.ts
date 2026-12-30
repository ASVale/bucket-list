import type { Collection, ItemId, ItemView } from '@/core';

/**
 * The Board engine's arithmetic: which slots exist, in what order, and how
 * they fall into sections and pages. Pure functions, no React, so the rules
 * can be tested without rendering anything.
 */

/** One place on the board. It exists whether or not it has been filled. */
export interface BoardSlot {
  id: ItemId;
  item: ItemView;
  /** 0-based place in the whole board. Never changes when items are ticked. */
  index: number;
  /** 1-based place in the whole board, for printing on the slot. */
  position: number;
  /** True when the item is done: the slot is filled. */
  got: boolean;
  /** True for the one slot that is top of the queue. */
  isNext: boolean;
  /** True for items the user added themselves (they sit after the set). */
  isExtra: boolean;
  /** Which entry of `sections` the slot belongs to. */
  sectionIndex: number;
}

/** The slots that share an `item.group`. */
export interface BoardSection {
  index: number;
  /** The group's name, or null for the section of items that have none. */
  title: string | null;
  slots: BoardSlot[];
  got: number;
  total: number;
  /** True when every slot is filled. */
  complete: boolean;
}

/** A screenful of slots. A page never mixes two sections. */
export interface BoardPage {
  /** 0-based place in `pages`. */
  index: number;
  /** 1-based page number, for "Page 1 of 6". */
  number: number;
  /** Number of pages on the board, for "Page 1 of 6". */
  of: number;
  /** The section this page belongs to: its title and got/total counts. */
  section: BoardSection;
  /** 1-based place of this page within its section, and how many it has. */
  part: number;
  parts: number;
  slots: BoardSlot[];
  got: number;
}

export interface PaginateOptions {
  /** Most slots on a page. */
  pageSize: number;
  /** Slots per row. Rebalancing only ever moves whole rows. Default 1. */
  columns?: number;
  /**
   * Fewest slots to leave on a section's last page. When fewer would be left,
   * whole rows are moved over from the page before. Default 1 (no moving).
   */
  minOnPage?: number;
}

/**
 * Slots in the order the set is printed: `collection.items` first, then
 * anything the user added, oldest first as far as can be told. Never queue
 * order: a gap must stay where it is.
 */
export function buildSlots(
  collection: Pick<Collection, 'items'>,
  items: readonly ItemView[],
  nextId: ItemId | null,
): { slots: BoardSlot[]; sections: BoardSection[] } {
  const views = new Map(items.map((view) => [view.id, view]));
  const inSet = new Set(collection.items.map((item) => item.id));
  // An item missing from `items` has been withdrawn by the host: no slot.
  const ordered = collection.items.flatMap((item) => views.get(item.id) ?? []);
  // `items` puts to-do before done, so its order shifts when an added item is
  // ticked. Ids do not change, so sort on them (the store's ids start with a
  // fixed-length timestamp, so this is also oldest first).
  const extras = items
    .filter((view) => !inSet.has(view.id))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const sections: BoardSection[] = [];
  const byTitle = new Map<string | null, BoardSection>();
  const slots = [...ordered, ...extras].map((item, index): BoardSlot => {
    const title = item.group?.trim() || null;
    let section = byTitle.get(title);
    if (!section) {
      section = { index: sections.length, title, slots: [], got: 0, total: 0, complete: false };
      byTitle.set(title, section);
      sections.push(section);
    }
    const slot: BoardSlot = {
      id: item.id,
      item,
      index,
      position: index + 1,
      got: item.status === 'done',
      isNext: item.id === nextId,
      isExtra: !inSet.has(item.id),
      sectionIndex: section.index,
    };
    section.slots.push(slot);
    section.total += 1;
    if (slot.got) section.got += 1;
    section.complete = section.got === section.total;
    return slot;
  });
  return { slots, sections };
}

/** How many slots go on each page of a section of `total` slots. */
export function pageSizes(total: number, options: PaginateOptions): number[] {
  const size = Math.max(1, Math.floor(options.pageSize));
  const columns = Math.max(1, Math.floor(options.columns ?? 1));
  const minimum = Math.min(options.minOnPage ?? 1, size);
  const sizes: number[] = [];
  for (let left = total; left > 0; left -= size) sizes.push(Math.min(left, size));

  if (sizes.length > 1) {
    const last = sizes.length - 1;
    while (sizes[last] < minimum && sizes[last - 1] - columns >= sizes[last] + columns) {
      sizes[last - 1] -= columns;
      sizes[last] += columns;
    }
  }
  return sizes;
}

/** Sections cut into pages, in order. */
export function paginate(
  sections: readonly BoardSection[],
  options: PaginateOptions,
): BoardPage[] {
  const pages: Omit<BoardPage, 'of'>[] = [];
  for (const section of sections) {
    const sizes = pageSizes(section.total, options);
    let from = 0;
    sizes.forEach((size, part) => {
      const slots = section.slots.slice(from, from + size);
      from += size;
      pages.push({
        index: pages.length,
        number: pages.length + 1,
        section,
        part: part + 1,
        parts: sizes.length,
        slots,
        got: slots.filter((slot) => slot.got).length,
      });
    });
  }
  return pages.map((page) => ({ ...page, of: pages.length }));
}

/**
 * How full the pages would be at a given page size, 0–1. A dress that can fit
 * several numbers of rows can use this to choose the one that wastes least.
 */
export function pageFill(sectionTotals: readonly number[], pageSize: number): number {
  const slots = sectionTotals.reduce((sum, total) => sum + total, 0);
  const pages = sectionTotals.reduce((sum, total) => sum + Math.ceil(total / pageSize), 0);
  return pages === 0 ? 0 : slots / (pages * pageSize);
}

/**
 * The slots a randomiser flashes through before it stops on `final`: up to
 * `steps` different slots, never two the same in a row, ending with `final`.
 * With only one candidate there is nothing to shuffle, so it is just `final`.
 */
export function shuffleSequence(
  candidates: readonly BoardSlot[],
  final: BoardSlot,
  steps: number,
  rng: () => number = Math.random,
): BoardSlot[] {
  const others = candidates.filter((slot) => slot.id !== final.id);
  const sequence: BoardSlot[] = [];
  let bag: BoardSlot[] = [];
  while (sequence.length < steps - 1 && others.length > 0) {
    if (bag.length === 0) bag = [...others];
    const at = Math.min(bag.length - 1, Math.floor(rng() * bag.length));
    const [slot] = bag.splice(at, 1);
    if (slot.id === sequence[sequence.length - 1]?.id) {
      if (others.length === 1) break;
      continue;
    }
    sequence.push(slot);
  }
  return [...sequence, final];
}

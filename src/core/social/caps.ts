/**
 * The most a list or an account may hold. Far more than anybody needs: they are
 * there so that one account cannot fill the shared database for everyone. The
 * database has the same numbers (`private.cap`, supabase/migrations/0012), and a
 * test there fails if the two part company. Lengths of single fields: `LIMITS`.
 */
import type { Collection, Item, TopicDetails, Tracker } from '../types';

export const CAPS = {
  /** What is written under one item: a recipe. */
  details_bytes: 32_000,
  /** The facts of one item. */
  facts_bytes: 4000,
  items_on_a_list: 2000,
  /** All the text on one list: its items, with one person's own notes and visits. */
  list_bytes: 1_000_000,
  /** A person's own lists, with those they have published. */
  lists_each: 200,
  /** Lists one person has put into groups, whoever runs those now. */
  group_lists_each: 100,
} as const;

/** A visit may be a day and nothing more, so each counts for this much and its words. */
const VISIT_BYTES = 100;

/** How long somebody who was turned down as a friend waits before asking the same person again. */
export const ASK_AGAIN_MS = 30 * 86_400_000;

/** The same for somebody who took their request back. Shorter, because it may have been a slip. */
export const ASK_AGAIN_AFTER_TAKING_BACK_MS = 7 * 86_400_000;

/** Size as the database counts it: letters outside plain English take two to four bytes. */
export function bytesOf(text: string): number {
  let bytes = 0;
  for (let at = 0; at < text.length; at++) {
    const code = text.charCodeAt(at);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    // Each half of a pair, which is four bytes between them.
    else if (code >= 0xd800 && code < 0xe000) bytes += 2;
    else bytes += 3;
  }
  return bytes;
}

/** As Postgres writes out what it keeps as jsonb: with a space after every comma and colon. */
function asStored(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(asStored).join(', ')}]`;
  if (typeof value === 'object' && value !== null) {
    const pairs = Object.entries(value).filter(([, one]) => one !== undefined);
    return `{${pairs.map(([key, one]) => `${JSON.stringify(key)}: ${asStored(one)}`).join(', ')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

export const detailsBytes = (details: TopicDetails | undefined): number => (details ? bytesOf(asStored(details)) : 0);

const itemBytes = ({ title, subtitle = '', group = '', tags = [], facts = {}, details }: Item): number =>
  bytesOf(title) + bytesOf(subtitle) + bytesOf(group) + bytesOf(tags.join('')) + bytesOf(asStored(facts)) + detailsBytes(details);

export interface OneList {
  collection: Pick<Collection, 'items'>;
  tracker: Pick<Tracker, 'customItems' | 'entries'>;
}
const itemsOf = ({ collection, tracker }: OneList): Item[] => [...collection.items, ...tracker.customItems];

/** All the text on a list, as `private.list_text_bytes` adds it up. */
export function listBytes(list: OneList): number {
  let bytes = 0;
  for (const item of itemsOf(list)) bytes += itemBytes(item);
  for (const { note, visits = [] } of Object.values(list.tracker.entries)) {
    if (note) bytes += bytesOf(note);
    for (const visit of visits) bytes += VISIT_BYTES + bytesOf(visit.note ?? '');
  }
  return bytes;
}

/** Something on the list has too much written about it. What was already on it before (`was`) is let be, and may be made shorter. */
export function overfullItem(list: OneList, was?: OneList): Item | null {
  const before = new Map(was && itemsOf(was).map((item) => [item.id, item]));
  const over = (size: (item: Item) => number, item: Item, most: number) => {
    const old = before.get(item.id);
    return size(item) > most && (!old || size(item) > size(old));
  };
  return itemsOf(list).find((item) =>
    before.get(item.id) !== item &&
    (over(({ details }) => detailsBytes(details), item, CAPS.details_bytes) ||
      over(({ facts = {} }) => bytesOf(asStored(facts)), item, CAPS.facts_bytes))) ?? null;
}

/** The list as a whole is more than the shared database takes, and this change (from `was`) would add to it. */
export function overfullList(now: OneList, was?: OneList): 'items' | 'text' | null {
  const count = itemsOf(now).length;
  if (count > CAPS.items_on_a_list && (!was || count > itemsOf(was).length)) return 'items';
  const bytes = listBytes(now);
  return bytes > CAPS.list_bytes && (!was || bytes > listBytes(was)) ? 'text' : null;
}

import { countOf, foldForSearch, hasShortlist, type Collection, type ItemView } from '@/core';
import { readLines } from '@/ui/newlist/paste';

/** The most found things shown at once: about what fits over a keyboard, and a little more. */
export const MOST_FOUND = 6;

/** The same name, whatever its capitals, accents and spaces. */
const keyOf = (title: string) => foldForSearch(title).replace(/\s+/g, ' ').trim();

/** Of a ready-made set, still to do and not chosen yet: what putting it on the shortlist is for. */
export const canShortlist = (collection: Pick<Collection, 'kind'>, item: ItemView): boolean =>
  hasShortlist(collection) && item.status === 'todo' && !item.shortlisted;

/** What is on the list by exactly this name. */
export function sameAs(text: string, items: readonly ItemView[]): ItemView | null {
  const key = keyOf(text);
  return key ? (items.find(({ title }) => keyOf(title) === key) ?? null) : null;
}

/**
 * What on the list matches what has been typed so far, best first: the very
 * name, then names that begin with it, then a word that does, then anywhere in
 * the name, its small print or its section.
 */
export function findOn(text: string, items: readonly ItemView[]): ItemView[] {
  const key = keyOf(text);
  if (!key) return [];
  const rank = (item: ItemView) => {
    const title = keyOf(item.title);
    if (title === key) return 0;
    if (title.startsWith(key)) return 1;
    if (title.includes(` ${key}`)) return 2;
    if (key.length < 2) return -1;
    if (title.includes(key)) return 3;
    return foldForSearch(`${item.subtitle ?? ''} ${item.group ?? ''}`).includes(key) ? 4 : -1;
  };
  return items
    .map((item, at) => ({ item, at, rank: rank(item) }))
    .filter((one) => one.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.at - b.at)
    .map(({ item }) => item);
}

/** What several pasted lines come to, before anything is done with them. */
export interface PastePlan {
  /** New to the list. */
  add: string[];
  /** On the ready-made set already, and not chosen yet. */
  choose: ItemView[];
  /** What it leaves alone, in words, and what it had to cut. Null when there is nothing to say. */
  left: string | null;
}

export function planPaste(text: string, collection: Pick<Collection, 'kind'>, items: readonly ItemView[], longest: number): PastePlan {
  const read = readLines(text, [], longest);
  const known = new Map(items.map((item) => [keyOf(item.title), item]));
  const plan: PastePlan = { add: [], choose: [], left: null };
  let already = read.duplicates;
  for (const title of read.add) {
    const item = known.get(keyOf(title));
    if (!item) plan.add.push(title);
    else if (canShortlist(collection, item)) plan.choose.push(item);
    else already++;
  }
  const said = [
    already > 0 ? `${already} already on the list or there twice` : null,
    read.over > 0 ? `${read.over} more than fit in one go` : null,
  ].filter(Boolean);
  plan.left = [
    said.length > 0 ? `Leaving out ${said.join(', and ')}.` : null,
    read.shortened > 0 ? `${read.shortened} too long, so cut to ${longest} letters.` : null,
  ].filter(Boolean).join(' ') || null;
  return plan;
}

/** "12 films to add, and 3 to put on the shortlist". */
export function tellPlan({ add, choose }: PastePlan, noun: string): string {
  const parts = [
    add.length > 0 ? `${countOf(add.length, noun)} to add` : null,
    choose.length > 0 ? `${add.length > 0 ? choose.length : countOf(choose.length, noun)} to put on the shortlist` : null,
  ].filter(Boolean);
  const told = parts.join(', and ') || 'Nothing new in that';
  return told.charAt(0).toUpperCase() + told.slice(1);
}

/** Room for this much of a list's name in "Add to …". */
const LONGEST_NAME = 38;

/** "Add to Lake District peaks", with a very long name cut between two words. */
export function addToTitle(title: string): string {
  if (title.length <= LONGEST_NAME) return `Add to ${title}`;
  const cut = title.slice(0, LONGEST_NAME);
  const space = cut.lastIndexOf(' ');
  return `Add to ${(space > 20 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** What Discover says that depends on data, and small sums. Pure, and tested. */
import { INTERESTS, pluralOf, type InvalidReason, type Wording } from '@/core';
import type { CommunityListSummary } from '@/services/backend/types';

/** "30 films" */
export const countLine = (count: number, wording: Wording) =>
  count === 1 ? `1 ${wording.noun}` : `${count} ${pluralOf(wording.noun)}`;

export const makerLine = (list: Pick<CommunityListSummary, 'official' | 'author'>) =>
  list.official ? 'Bucket List’s own' : list.author ? `by ${list.author.displayName}` : 'by someone';

/** What a list on a shelf is, spoken. */
export function spokenList(list: CommunityListSummary, onDesk: boolean, note?: string): string {
  return [list.title, countLine(list.itemCount, list.wording), makerLine(list), note, onDesk ? 'already on your desk' : null]
    .filter(Boolean)
    .join(', ');
}

/**
 * A bit of everything: one list from each topic in turn, keeping the order
 * within a topic. For people who have not said what they like.
 */
export function mixed(lists: readonly CommunityListSummary[], count: number): CommunityListSummary[] {
  const piles = new Map<string, CommunityListSummary[]>();
  for (const list of lists) {
    const topic = list.interests[0] ?? '';
    piles.set(topic, [...(piles.get(topic) ?? []), list]);
  }
  const order = [...INTERESTS.map(({ id }) => id), ''].filter((id) => piles.has(id));
  const out: CommunityListSummary[] = [];
  for (let round = 0; out.length < count; round++) {
    const layer = order.flatMap((id) => piles.get(id)![round] ?? []);
    if (layer.length === 0) break;
    out.push(...layer);
  }
  return out.slice(0, count);
}

/** The ones not on the desk yet first; otherwise as they were. */
export function freshFirst(lists: readonly CommunityListSummary[]): CommunityListSummary[] {
  return [...lists.filter((list) => !list.savedByYou), ...lists.filter((list) => list.savedByYou)];
}

export function inRows<T>(all: readonly T[], across: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < all.length; i += across) rows.push(all.slice(i, i + across));
  return rows;
}

/** Topics with yours at the front, each group in the catalogue's order. */
export function topicsFor(mine: readonly string[]) {
  return [...INTERESTS.filter(({ id }) => mine.includes(id)), ...INTERESTS.filter(({ id }) => !mine.includes(id))];
}

/** Why a field cannot be published as it is. */
export function fieldProblem(what: string, reason: InvalidReason, most?: number): string {
  switch (reason) {
    case 'empty': return `${what} is blank.`;
    case 'too-long': return most ? `${what} is too long: ${most} characters is the most.` : `${what} is too long.`;
    case 'too-many-links': return most === 0 ? `${what} has a web address in it. Take it out first.` : `${what} has more than one web address in it. One is the most.`;
    case 'bad-characters': return `${what} has hidden characters in it that turn writing back to front. Type it out afresh.`;
    case 'blocked-term': return `${what} has a word in it that can’t go on a public list.`;
    default: return `${what} isn’t right. Have another look.`;
  }
}

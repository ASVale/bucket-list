import type { ItemId, ItemView } from '../types';
import type { Ballot } from './ballot';

export interface Tally {
  itemId: ItemId;
  /** How many said yes, "really want this" included. */
  yes: number;
  /** How many of those really want it. */
  loves: number;
  /** One for a yes and two for a "really want this". */
  score: number;
}

export interface VoteOutcome {
  /** What everyone said yes to, the most wanted first. */
  matches: Tally[];
  /**
   * Only when nothing matched: what came closest, best first, three at most.
   * All of them have the same number of yeses, the most that anything got.
   */
  nearMisses: Tally[];
}

const NEAR_MISSES = 3;

/**
 * Count the ballots for a hand. Ties are broken by how many said yes, then by
 * the order dealt, which was random, so nobody's favourite is favoured.
 */
export function tallyVotes(hand: readonly ItemId[], ballots: readonly Ballot[]): Tally[] {
  const counted = hand.map((itemId): Tally => {
    const votes = ballots.map((ballot) => ballot.find((cast) => cast.itemId === itemId)?.vote);
    const loves = votes.filter((vote) => vote === 'love').length;
    const yes = votes.filter((vote) => vote === 'yes').length + loves;
    return { itemId, yes, loves, score: yes + loves };
  });
  // Array sort is stable, so equals stay in the order dealt.
  return counted.sort((a, b) => b.score - a.score || b.yes - a.yes);
}

export function outcomeOf(hand: readonly ItemId[], ballots: readonly Ballot[]): VoteOutcome {
  const tallies = tallyVotes(hand, ballots);
  const matches = ballots.length === 0 ? [] : tallies.filter(({ yes }) => yes === ballots.length);
  if (matches.length > 0) return { matches, nearMisses: [] };
  const most = Math.max(0, ...tallies.map(({ yes }) => yes));
  return {
    matches: [],
    nearMisses: most === 0 ? [] : tallies.filter(({ yes }) => yes === most).slice(0, NEAR_MISSES),
  };
}

/**
 * The slips that go into the hat for the last draw: one for each match, and one
 * more for each person who really wants it. Hand the result to `pick`, which
 * draws a slip at random, so a thing wanted twice as much comes up twice as often.
 */
export function slipsFor(matches: readonly Tally[], items: readonly ItemView[]): ItemView[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return matches.flatMap(({ itemId, loves }) => {
    const item = byId.get(itemId);
    return item ? Array.from({ length: 1 + loves }, () => item) : [];
  });
}

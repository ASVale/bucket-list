import type { ItemId } from '../types';

/** 'love' is "really want this": each person has one to give in each hand. */
export type Vote = 'no' | 'yes' | 'love';

export interface CastVote {
  itemId: ItemId;
  vote: Vote;
}

/** One person's answers, in the order they were given. */
export type Ballot = readonly CastVote[];

/** Whether this person still has their one "really want this". */
export function hasLove(ballot: Ballot): boolean {
  return ballot.every(({ vote }) => vote !== 'love');
}

/**
 * Answer for one item. An item can only be answered once, and a second "really
 * want this" is refused; both leave the ballot as it was.
 */
export function castVote(ballot: Ballot, itemId: ItemId, vote: Vote): Ballot {
  if (ballot.some((cast) => cast.itemId === itemId)) return ballot;
  if (vote === 'love' && !hasLove(ballot)) return ballot;
  return [...ballot, { itemId, vote }];
}

/** Take back the last answer. A "really want this" taken back can be given again. */
export function undoVote(ballot: Ballot): Ballot {
  return ballot.length === 0 ? ballot : ballot.slice(0, -1);
}

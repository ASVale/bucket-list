import {
  CHOOSER_NAME_MAX,
  castVote,
  dealHand,
  hasLove,
  outcomeOf,
  slipsFor,
  tallyVotes,
  tidyChoosers,
  undoVote,
  type Ballot,
  type Vote,
} from '..';
import { pick } from '../../randomiser';
import type { ItemView } from '../../types';

/** A repeatable source of "random" numbers. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const ids = (count: number) => Array.from({ length: count }, (_, i) => `i${i}`);
const ballot = (votes: Record<string, Vote>): Ballot =>
  Object.entries(votes).map(([itemId, vote]) => ({ itemId, vote }));

describe('dealHand', () => {
  it('deals as many different items as asked', () => {
    const { ids: hand, reshuffled } = dealHand(ids(20), { count: 8, rng: seeded(3) });
    expect(new Set(hand).size).toBe(8);
    expect(reshuffled).toBe(false);
  });

  it('deals the lot for "all", and no more than there are', () => {
    expect(dealHand(ids(6), { count: 'all' }).ids.sort()).toEqual(ids(6));
    expect(dealHand(ids(3), { count: 8 }).ids).toHaveLength(3);
    expect(dealHand([], { count: 5 })).toEqual({ ids: [], seen: [], reshuffled: false });
  });

  it('never repeats until everything has been out, then starts again', () => {
    const rng = seeded(11);
    const first = dealHand(ids(12), { count: 5, rng });
    const second = dealHand(ids(12), { count: 5, seen: first.seen, rng });
    expect(second.ids.filter((id) => first.ids.includes(id))).toEqual([]);

    const third = dealHand(ids(12), { count: 5, seen: second.seen, rng });
    const neverOut = ids(12).filter((id) => !second.seen.includes(id));
    expect(neverOut).toHaveLength(2);
    // The two that were left lead, and the rest are from the reshuffled pile.
    expect(third.ids.slice(0, 2).sort()).toEqual(neverOut.sort());
    expect(new Set(third.ids).size).toBe(5);
    expect(third.reshuffled).toBe(true);
    // A new cycle: what is in this hand is what has been seen.
    expect(third.seen).toEqual(third.ids);
  });

  it('does not call an exact fit a reshuffle', () => {
    const first = dealHand(ids(10), { count: 5, rng: seeded(5) });
    const second = dealHand(ids(10), { count: 5, seen: first.seen, rng: seeded(6) });
    expect(second.reshuffled).toBe(false);
    expect([...first.ids, ...second.ids].sort()).toEqual(ids(10).sort());
  });

  it('forgets items that have left the list', () => {
    const { seen } = dealHand(['a', 'b', 'c'], { count: 2, seen: ['gone', 'a'] });
    expect(seen.sort()).toEqual(['a', 'b', 'c']);
  });

  it('copes with a random source that returns 1', () => {
    expect(dealHand(ids(4), { count: 4, rng: () => 1 }).ids.sort()).toEqual(ids(4));
  });
});

describe('a ballot', () => {
  it('takes one answer an item and one "really want this" a person', () => {
    let cast: Ballot = castVote([], 'a', 'love');
    expect(hasLove(cast)).toBe(false);
    expect(castVote(cast, 'b', 'love')).toBe(cast);
    expect(castVote(cast, 'a', 'no')).toBe(cast);
    cast = castVote(cast, 'b', 'yes');
    expect(cast).toHaveLength(2);
  });

  it('gives the "really want this" back when it is undone', () => {
    const cast = castVote(castVote([], 'a', 'yes'), 'b', 'love');
    const undone = undoVote(cast);
    expect(undone).toEqual([{ itemId: 'a', vote: 'yes' }]);
    expect(hasLove(undone)).toBe(true);
    expect(undoVote([])).toEqual([]);
  });
});

describe('the outcome', () => {
  const hand = ['a', 'b', 'c', 'd'];

  it('counts "really want this" double', () => {
    const [first, second] = tallyVotes(hand, [
      ballot({ a: 'yes', b: 'love', c: 'no', d: 'no' }),
      ballot({ a: 'yes', b: 'yes', c: 'yes', d: 'no' }),
    ]);
    expect(first).toEqual({ itemId: 'b', yes: 2, loves: 1, score: 3 });
    expect(second).toEqual({ itemId: 'a', yes: 2, loves: 0, score: 2 });
  });

  it('matches only what everyone said yes to', () => {
    const { matches, nearMisses } = outcomeOf(hand, [
      ballot({ a: 'love', b: 'yes', c: 'no', d: 'yes' }),
      ballot({ a: 'no', b: 'yes', c: 'yes', d: 'yes' }),
    ]);
    // "a" scored as much as "b", but somebody said no to it.
    expect(matches.map(({ itemId }) => itemId)).toEqual(['b', 'd']);
    expect(nearMisses).toEqual([]);
  });

  it('breaks ties by the number of yeses, then by the order dealt', () => {
    const three = [ballot({ a: 'love', c: 'yes', b: 'yes' }), ballot({ b: 'yes', c: 'yes' }), ballot({})];
    expect(tallyVotes(hand, three).map(({ itemId }) => itemId)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('offers the nearest misses when nothing matches', () => {
    const { matches, nearMisses } = outcomeOf(hand, [
      ballot({ a: 'yes', b: 'no', c: 'yes', d: 'no' }),
      ballot({ a: 'yes', b: 'love', c: 'no', d: 'no' }),
      ballot({ a: 'no', b: 'no', c: 'love', d: 'no' }),
    ]);
    expect(matches).toEqual([]);
    // Two of three each; "c" is really wanted by one of them. "b" got only one.
    expect(nearMisses.map(({ itemId }) => itemId)).toEqual(['c', 'a']);
  });

  it('is empty when everybody said no to everything, and with no voters', () => {
    const no = ballot({ a: 'no', b: 'no', c: 'no', d: 'no' });
    expect(outcomeOf(hand, [no, no])).toEqual({ matches: [], nearMisses: [] });
    expect(outcomeOf(hand, [])).toEqual({ matches: [], nearMisses: [] });
  });

  it('counts an item left unanswered as a no', () => {
    expect(outcomeOf(hand, [ballot({ a: 'yes' }), ballot({ a: 'yes', b: 'yes' })]).matches).toHaveLength(1);
  });
});

describe('slipsFor', () => {
  const view = (id: string): ItemView => ({ id, title: id, status: 'todo' });
  const slips = slipsFor(
    [
      { itemId: 'a', yes: 2, loves: 2, score: 4 },
      { itemId: 'b', yes: 2, loves: 0, score: 2 },
      { itemId: 'gone', yes: 2, loves: 0, score: 2 },
    ],
    [view('a'), view('b')],
  );

  it('puts in another slip for each person who really wants it', () => {
    expect(slips.map(({ id }) => id)).toEqual(['a', 'a', 'a', 'b']);
  });

  it('works with the randomiser: likelier, and still no repeats', () => {
    expect(pick(slips, { pool: 'both', rng: () => 0.74 }).item?.id).toBe('a');
    const first = pick(slips, { pool: 'both', rng: () => 0.76 });
    expect(first.item?.id).toBe('b');
    expect(pick(slips, { pool: 'both', seen: first.seen, rng: () => 0.99 }).item?.id).toBe('a');
  });
});

describe('tidyChoosers', () => {
  it('fills blanks, trims and tells namesakes apart', () => {
    expect(tidyChoosers(['  Alex ', ''])).toEqual(['Alex', 'Them']);
    expect(tidyChoosers(['Sam', 'sam', 'Sam'])).toEqual(['Sam', 'sam 2', 'Sam 3']);
    expect(tidyChoosers(['', '', '', '', 'fifth'])).toHaveLength(4);
  });

  it('cuts a long name without splitting a character', () => {
    const [name] = tidyChoosers(['é'.repeat(40)]);
    expect([...name]).toHaveLength(CHOOSER_NAME_MAX);
  });
});

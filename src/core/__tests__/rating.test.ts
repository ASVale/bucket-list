import {
  answer,
  BANDS,
  beginRating,
  clearRating,
  commitRating,
  isSettled,
  maxComparisons,
  opponent,
  scoreOf,
  SENTIMENTS,
  sentimentOf,
  type Ratings,
} from '../rating';
import type { ItemId, Sentiment } from '../types';

const empty = (): Ratings => ({ loved: [], liked: [], meh: [] });

function freeze(ratings: Ratings): Ratings {
  SENTIMENTS.forEach((s) => Object.freeze(ratings[s]));
  return Object.freeze(ratings);
}

/** Rate `itemId`, answering each question from a hidden best-first ranking. */
function place(ratings: Ratings, itemId: ItemId, sentiment: Sentiment, truth: ItemId[]) {
  let comparison = beginRating(ratings, itemId, sentiment);
  const others = comparison.others.length;
  let questions = 0;
  while (!isSettled(comparison)) {
    const other = opponent(comparison)!;
    comparison = answer(comparison, truth.indexOf(itemId) < truth.indexOf(other) ? 'better' : 'worse');
    questions++;
    if (questions > 100) throw new Error('comparison never settled');
  }
  return { ratings: commitRating(ratings, comparison), questions, others };
}

const names = (n: number) => Array.from({ length: n }, (_, i) => `i${i}`);

/** Deterministic permutations so the insertion order varies. */
function shuffled(list: ItemId[], seed: number): ItemId[] {
  const out = [...list];
  let state = seed;
  for (let i = out.length - 1; i > 0; i--) {
    state = (state * 48271) % 2147483647;
    const j = state % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

describe('head-to-head placement', () => {
  it.each(Array.from({ length: 20 }, (_, i) => i + 1))(
    'reproduces the true order of %i items within the question limit',
    (n) => {
      const truth = names(n);
      for (const order of [truth, [...truth].reverse(), shuffled(truth, 3), shuffled(truth, 11)]) {
        let ratings = freeze(empty());
        for (const id of order) {
          const result = place(ratings, id, 'liked', truth);
          expect(result.questions).toBeLessThanOrEqual(maxComparisons(result.others));
          ratings = freeze(result.ratings);
        }
        expect(ratings.liked).toEqual(truth);
      }
    },
  );

  it('asks no questions for the first item in a band', () => {
    const comparison = beginRating(empty(), 'a', 'loved');
    expect(opponent(comparison)).toBeNull();
    expect(isSettled(comparison)).toBe(true);
  });

  it('ignores further answers once settled', () => {
    const comparison = beginRating(empty(), 'a', 'loved');
    expect(answer(comparison, 'better')).toBe(comparison);
  });

  it('does not mutate the comparison when answering', () => {
    const comparison = Object.freeze(beginRating({ ...empty(), loved: ['b', 'c'] }, 'a', 'loved'));
    const next = answer(comparison, 'worse');
    expect(next).not.toBe(comparison);
    expect(comparison.lo).toBe(0);
    expect(comparison.hi).toBe(2);
  });
});

describe('maxComparisons', () => {
  it.each([
    [-1, 0],
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 2],
    [4, 3],
    [7, 3],
    [8, 4],
  ])('with %i other items asks at most %i questions', (others, expected) => {
    expect(maxComparisons(others)).toBe(expected);
  });
});

describe('commitRating', () => {
  const base = () => freeze({ loved: ['a', 'b', 'c'], liked: ['d'], meh: [] });

  it('inserts an unsettled comparison exactly once, at the best position still open', () => {
    const comparison = beginRating(base(), 'x', 'loved');
    expect(isSettled(comparison)).toBe(false);
    const result = commitRating(base(), comparison);
    expect(result.loved).toEqual(['x', 'a', 'b', 'c']);
  });

  it('keeps a skipped item below everything it already lost to', () => {
    const comparison = answer(beginRating(base(), 'x', 'loved'), 'worse');
    expect(commitRating(base(), comparison).loved).toEqual(['a', 'b', 'x', 'c']);
  });

  it('removes the item from its old band when it moves', () => {
    const result = commitRating(base(), beginRating(base(), 'a', 'meh'));
    expect(result).toEqual({ loved: ['b', 'c'], liked: ['d'], meh: ['a'] });
  });

  it('does not duplicate an item re-rated within its own band', () => {
    const comparison = beginRating(base(), 'b', 'loved');
    expect(comparison.others).toEqual(['a', 'c']);
    expect(commitRating(base(), comparison).loved.filter((id) => id === 'b')).toHaveLength(1);
  });

  it('keeps items added to the band after the rating began', () => {
    const comparison = beginRating(base(), 'x', 'liked');
    const result = commitRating({ ...base(), liked: ['d', 'new'] }, comparison);
    expect([...result.liked].sort()).toEqual(['d', 'new', 'x']);
  });

  it('keeps the item between the same neighbours when a higher one was removed since', () => {
    // x is settled below b and above c.
    let comparison = beginRating(base(), 'x', 'loved');
    comparison = answer(comparison, 'worse');
    comparison = answer(comparison, 'better');
    expect(isSettled(comparison)).toBe(true);
    const result = commitRating(clearRating(base(), 'a'), comparison);
    expect(result.loved).toEqual(['b', 'x', 'c']);
  });

  it('does not mutate the ratings it is given', () => {
    const ratings = base();
    expect(() => commitRating(ratings, beginRating(ratings, 'a', 'liked'))).not.toThrow();
    expect(ratings).toEqual({ loved: ['a', 'b', 'c'], liked: ['d'], meh: [] });
  });
});

describe('clearRating and sentimentOf', () => {
  const ratings = freeze({ loved: ['a'], liked: ['b'], meh: ['c'] });

  it('removes the item rating without touching the others or the input', () => {
    expect(clearRating(ratings, 'b')).toEqual({ loved: ['a'], liked: [], meh: ['c'] });
    expect(ratings.liked).toEqual(['b']);
  });

  it('reports the band an item is in, or undefined', () => {
    expect(sentimentOf(ratings, 'c')).toBe('meh');
    expect(sentimentOf(ratings, 'zzz')).toBeUndefined();
  });
});

describe('scoreOf', () => {
  it('is undefined for an unrated item', () => {
    expect(scoreOf(empty(), 'a')).toBeUndefined();
  });

  it.each<[Sentiment, number]>([
    ['loved', 10],
    ['liked', 7],
    ['meh', 4],
  ])('gives the best %s item the top of the band (%i)', (sentiment, top) => {
    expect(scoreOf({ ...empty(), [sentiment]: ['a', 'b', 'c'] }, 'a')).toBe(top);
  });

  it('spaces three loved items evenly below the top', () => {
    const ratings = { ...empty(), loved: ['a', 'b', 'c'] };
    expect(ratings.loved.map((id) => scoreOf(ratings, id))).toEqual([10, 9, 8]);
  });

  // One decimal place across a 3-point band allows at most 30 distinct scores.
  it.each(SENTIMENTS)('is strictly decreasing, in range and 1dp for up to 30 %s items', (sentiment) => {
    const [low, high] = BANDS[sentiment];
    for (let n = 1; n <= 30; n++) {
      const ratings = { ...empty(), [sentiment]: names(n) };
      const scores = names(n).map((id) => scoreOf(ratings, id)!);
      scores.forEach((score, i) => {
        expect(score).toBeGreaterThan(low);
        expect(score).toBeLessThanOrEqual(high);
        expect(Number(score.toFixed(1))).toBe(score);
        if (i > 0) expect(score).toBeLessThan(scores[i - 1]);
      });
    }
  });

  it.each(SENTIMENTS)('keeps the last of 61 %s items above the bottom of the band', (sentiment) => {
    const ratings = { ...empty(), [sentiment]: names(61) };
    expect(scoreOf(ratings, 'i60')).toBeGreaterThan(BANDS[sentiment][0]);
  });
});

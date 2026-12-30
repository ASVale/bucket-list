import { outcomeOf, pathToWinner, slipsFor, type Ballot, type Vote } from '..';
import { pick } from '../../randomiser';
import type { ItemView } from '../../types';

/**
 * Repeatable "random" numbers, but only so many. A loop that never ends cannot
 * be timed out from outside; running out of numbers is what stops it.
 */
function seeded(seed: number, most: number): () => number {
  let state = seed;
  let asked = 0;
  return () => {
    if (++asked > most) throw new Error(`Asked for more than ${most} random numbers`);
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const TITLES = ['Portrait of a Lady on Fire', 'Everything Everywhere All at Once', 'Alien', 'Heat', 'Up', 'Jaws', 'Ran', 'Tár'];
const items = (count: number) =>
  TITLES.slice(0, count).map((title, i) => ({ id: `i${i}`, title, status: 'todo' }) as unknown as ItemView);

describe('pathToWinner', () => {
  const STEPS = 10;

  it('ends on the winner, never rests twice running, and takes one number a step at most', () => {
    for (let count = 2; count <= 12; count++) {
      for (let winner = 0; winner < count; winner++) {
        for (let seed = 1; seed <= 200; seed++) {
          const path = pathToWinner(count, winner, STEPS, seeded(seed, STEPS - 1));
          expect(path).toHaveLength(STEPS);
          expect(path[STEPS - 1]).toBe(winner);
          expect(path.every((at, step) => at >= 0 && at < count && at !== path[step - 1])).toBe(true);
        }
      }
    }
  });

  it.each([0, 0.5, 0.999999, 1])('copes with a source that only ever says %d', (always) => {
    for (let count = 1; count <= 8; count++) {
      const path = pathToWinner(count, 0, STEPS, () => always);
      expect(path[STEPS - 1]).toBe(0);
      expect(path.every((at) => at >= 0 && at < count)).toBe(true);
    }
  });

  it('goes to and fro between two, with nothing left to chance', () => {
    const never = () => {
      throw new Error('No choice to make');
    };
    expect(pathToWinner(2, 0, 5, never)).toEqual([0, 1, 0, 1, 0]);
    expect(pathToWinner(2, 1, 5, never)).toEqual([1, 0, 1, 0, 1]);
  });

  it('stays put when there is only one', () => {
    expect(pathToWinner(1, 0, 3)).toEqual([0, 0, 0]);
  });
});

describe('drawing from the hat until it is empty, and beyond', () => {
  // Each person's one gold star goes nowhere, all on the first, or round the hand.
  const starrings: Record<string, (person: number, count: number) => number> = {
    'no stars': () => -1,
    'every star on one': () => 0,
    'stars spread about': (person, count) => person % count,
  };

  describe.each(Object.keys(starrings))('%s', (starring) => {
    it.each([1, 2, 3, 4, 5, 6])('%i choosing', (people) => {
      for (let count = 1; count <= TITLES.length; count++) {
        const hand = items(count);
        const ids = hand.map(({ id }) => id);
        const ballots = Array.from({ length: people }, (_, person): Ballot =>
          ids.map((itemId, at) => ({ itemId, vote: (starrings[starring](person, count) === at ? 'love' : 'yes') as Vote })),
        );
        const { matches } = outcomeOf(ids, ballots);
        expect(matches).toHaveLength(count);
        const slips = slipsFor(matches, hand);
        for (let seed = 1; seed <= 20; seed++) {
          let seen: string[] = [];
          const drawn: string[] = [];
          for (let draw = 0; draw < count * 3; draw++) {
            // One number for each draw: nothing is ever drawn again.
            const result = pick(slips, { pool: 'both', seen, rng: seeded(seed + draw, 1) });
            seen = result.seen;
            drawn.push(result.item!.id);
          }
          // Everything once before anything twice, however many slips it has.
          expect(new Set(drawn.slice(0, count)).size).toBe(count);
          if (count > 1) expect(drawn.every((id, at) => id !== drawn[at - 1])).toBe(true);
        }
      }
    });
  });
});

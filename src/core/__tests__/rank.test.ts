import { makeNext, move, reorder } from '../rank';

const queue = Object.freeze(['a', 'b', 'c', 'd', 'e']);

describe('move', () => {
  it('moves an id down to a later index', () => {
    expect(move(queue, 0, 2)).toEqual(['b', 'c', 'a', 'd', 'e']);
  });

  it('moves an id up to an earlier index', () => {
    expect(move(queue, 4, 1)).toEqual(['a', 'e', 'b', 'c', 'd']);
  });

  it('returns an unchanged copy when from equals to', () => {
    const result = move(queue, 2, 2);
    expect(result).toEqual(queue);
    expect(result).not.toBe(queue);
  });

  it.each([
    [-1, 0],
    [0, -1],
    [5, 0],
    [0, 5],
    [1.5, 0],
    [0, 1.5],
    [NaN, 0],
    [0, Infinity],
  ])('does nothing for the invalid move %p -> %p', (from, to) => {
    expect(move(queue, from, to)).toEqual(queue);
  });

  it('keeps length and membership for every valid pair of indices', () => {
    for (let from = 0; from < queue.length; from++) {
      for (let to = 0; to < queue.length; to++) {
        const result = move(queue, from, to);
        expect(result).toHaveLength(queue.length);
        expect([...result].sort()).toEqual([...queue]);
        expect(result[to]).toBe(queue[from]);
      }
    }
  });
});

describe('makeNext', () => {
  it('puts the id at index 0 and keeps the others in order', () => {
    expect(makeNext(queue, 'c')).toEqual(['c', 'a', 'b', 'd', 'e']);
  });

  it('leaves the order alone for an unknown id', () => {
    expect(makeNext(queue, 'zzz')).toEqual(queue);
  });

  it('returns a new array even when nothing changes', () => {
    expect(makeNext(queue, 'zzz')).not.toBe(queue);
    expect(makeNext(queue, 'a')).not.toBe(queue);
  });
});

describe('reorder', () => {
  it('applies a full new order', () => {
    expect(reorder(queue, ['e', 'd', 'c', 'b', 'a'])).toEqual(['e', 'd', 'c', 'b', 'a']);
  });

  it('reorders a filtered subset within its own slots and leaves other ids exactly in place', () => {
    expect(reorder(queue, ['e', 'a', 'c'])).toEqual(['e', 'b', 'a', 'd', 'c']);
  });

  it('ignores ids that are not in the queue', () => {
    expect(reorder(queue, ['x', 'd', 'y', 'b'])).toEqual(['a', 'd', 'c', 'b', 'e']);
  });

  it('ignores repeated ids in the order', () => {
    const result = reorder(queue, ['c', 'c', 'a', 'c']);
    expect(result).toEqual(['c', 'b', 'a', 'd', 'e']);
  });

  it('changes nothing for an empty order', () => {
    const result = reorder(queue, []);
    expect(result).toEqual(queue);
    expect(result).not.toBe(queue);
  });

  it('preserves length and membership with a messy order', () => {
    const result = reorder(queue, ['d', 'nope', 'd', 'a']);
    expect(result).toHaveLength(queue.length);
    expect([...result].sort()).toEqual([...queue]);
  });
});

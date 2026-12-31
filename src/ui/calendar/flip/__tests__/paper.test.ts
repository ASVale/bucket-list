import { felt, heldAt, letGoAt, liftOf, pullOf, speedOf, type Touch } from '../paper';

describe('a page held by a finger', () => {
  it('goes up with it and comes back down with it, and never jumps', () => {
    for (const from of [5, 5.3, 5.9]) {
      let was = heldAt(from, 0, 0, 9);
      expect(was).toBeCloseTo(from, 5);
      for (let pull = 0; pull <= 1; pull += 0.01) {
        const now = heldAt(from, pull, 0, 9);
        expect(now).toBeGreaterThanOrEqual(was - 1e-9);
        expect(now - was).toBeLessThan(0.05);
        was = now;
      }
      was = heldAt(from, 0, 0, 9);
      for (let pull = 0; pull >= -1; pull -= 0.01) {
        const now = heldAt(from, pull, 0, 9);
        expect(now).toBeLessThanOrEqual(was + 1e-9);
        expect(was - now).toBeLessThan(0.05);
        was = now;
      }
    }
    expect(liftOf(pullOf(0.4))).toBeCloseTo(0.4, 6);
  });

  it('gives a little at the last page and falls back, and stays put at the first', () => {
    expect(heldAt(9, 1, 0, 9)).toBeLessThan(9.1);
    expect(heldAt(0, -1, 0, 9)).toBe(0);
  });
});

/** A page on a phone. */
const PAGE = 690;
/** What a finger did, as [ms, points up so far], and let go at the last of them: where the page goes from 5. */
function letGo(path: readonly (readonly [number, number])[], { from = 5, goal = from }: { from?: number; goal?: number } = {}): number {
  let touches: Touch[] = [];
  for (const [at, up] of path) touches = felt(touches, { at: 7_000 + at, x: 200, y: 600 - up });
  const gone = path.at(-1)![1];
  return letGoAt({ from, goal, gone, pull: (gone - Math.sign(gone) * 10) / PAGE, speed: -speedOf(touches, 7_000 + path.at(-1)![0]).y, first: 0, last: 9 });
}
/** Told of every 16 ms, at an even speed. */
const steady = (up: number, ms: number) => Array.from({ length: Math.ceil(ms / 16) + 1 }, (_, i) => [Math.min(ms, i * 16), (up * Math.min(ms, i * 16)) / ms] as const);
const down = (path: readonly (readonly [number, number])[]) => path.map(([at, up]) => [at, -up] as const);

describe('letting go', () => {
  it('turns one page for a quick flick, either way, however it was told of', () => {
    const flicks: Record<string, readonly (readonly [number, number])[]> = {
      'short and quick': steady(52, 90),
      'longer and slower': steady(120, 250),
      'half a second, not far': steady(120, 500),
      'long and quick': steady(400, 200),
      'slowing down as a thumb does': [[0, 0], [16, 14], [33, 40], [50, 66], [66, 84], [83, 94], [100, 98]],
      'let go a moment after the last movement': [...steady(80, 80), [104, 80]],
      'let go late, by a busy phone': [...steady(55, 60), [130, 55]],
      'the last movement none at all': [...steady(80, 80), [96, 80], [97, 80]],
      'a busy phone: one movement, late': [[0, 0], [140, 120], [146, 120]],
      'a busy phone: far apart': [[0, 0], [61, 38], [125, 90], [180, 120]],
      'all at the same moment': [[0, 0], [90, 60], [90, 80], [90, 80]],
    };
    for (const [how, path] of Object.entries(flicks)) {
      expect([how, letGo(path)]).toEqual([how, 6]);
      expect([how, letGo(down(path))]).toEqual([how, 4]);
    }
  });

  it('falls back from a little way, and from a pull that was held still', () => {
    for (const path of [steady(60, 700), steady(100, 900), [...steady(90, 100), [400, 90]] as const, steady(14, 30)]) {
      expect([letGo(path), letGo(down(path))]).toEqual([5, 5]);
    }
  });

  it('goes on from well over, however gently, unless it is thrown back', () => {
    const [far, back] = [steady(260, 1500), [...steady(260, 400), [430, 220], [460, 170], [490, 130]] as const];
    expect([letGo(far), letGo(down(far))]).toEqual([6, 4]);
    expect([letGo(back), letGo(down(back))]).toEqual([5, 5]);
  });

  it('counts each of several flicks, from where the last was going', () => {
    const flick = steady(80, 80);
    // Caught part-way to the next, and just after it set off.
    for (const from of [5.6, 5.0004]) expect([letGo(flick, { from, goal: 6 }), letGo(down(flick), { from, goal: 6 })]).toEqual([7, 5]);
    expect([letGo(down(flick), { from: 4.4, goal: 4 }), letGo(flick, { from: 4.4, goal: 4 })]).toEqual([3, 5]);
    // Only touched on its way: on it goes.
    expect(letGo(steady(12, 300), { from: 5.2, goal: 6 })).toBe(6);
    // Caught and pulled gently the other way.
    expect(letGo(down(steady(200, 1200)), { from: 5.6, goal: 6 })).toBe(5);
  });

  it('stops at both ends', () => {
    expect([letGo(steady(300, 100), { from: 9 }), letGo(down(steady(300, 100)), { from: 0 })]).toEqual([9, 0]);
  });

  it('keeps only the last moments of a long pull', () => {
    let touches: Touch[] = [];
    for (let at = 0; at < 5_000; at += 8) touches = felt(touches, { at, x: 0, y: at });
    expect(touches.length).toBeLessThan(16);
    expect(speedOf(touches, 5_000).y).toBeCloseTo(1000, 0);
    expect(speedOf([], 0)).toEqual({ x: 0, y: 0 });
  });
});

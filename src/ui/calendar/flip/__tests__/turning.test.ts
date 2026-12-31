import { hung, leftAt, MOST, pageOn, passed, turnedBy, turnedTo, type Turning } from '../turning';

/** Everything it goes past until it is still, one sheet at a time. */
function landed(turning: Turning): Turning {
  let now = turning;
  while (now.seen !== now.at) now = passed(now, now.seen + Math.sign(now.at - now.seen));
  return now;
}

describe('turning the pages', () => {
  it('goes one month at a time, and stops at both ends', () => {
    const start = hung(24, 23);
    expect(pageOn(turnedBy(start, 1))).toBe(23);
    const back = turnedBy(start, -1);
    expect([pageOn(back), back.at]).toEqual([22, -1]);
    expect(pageOn(turnedBy(hung(24, 0), -1))).toBe(0);
  });

  it('riffles a few sheets for a long way, ending on the months before the one asked for', () => {
    const turning = turnedTo(hung(120, 119), 10);
    expect(turning.at).toBe(-MOST);
    expect([-1, -2, -3, -4].map((place) => turning.sheets.get(place))).toEqual([13, 12, 11, 10]);
    expect(landed(turning).sheets).toEqual(new Map([[-5, 9], [-4, 10], [-3, 11]]));
  });

  it('can be caught and let go either way', () => {
    const lifted = turnedBy(hung(12, 5), 1);
    expect(pageOn(leftAt(lifted, 0))).toBe(5);
    expect(pageOn(leftAt(hung(12, 5), -1))).toBe(4);
    // There is nothing before the first page to be left at.
    expect(pageOn(leftAt(hung(12, 0), -1))).toBe(0);
  });

  it('always lands on the month asked for, however fast it is pressed', () => {
    let random = 7;
    const next = (n: number) => (random = (random * 48271) % 2147483647) % n;
    for (let round = 0; round < 400; round++) {
      const count = 1 + next(80);
      let wanted = next(count);
      let turning = hung(count, wanted);
      for (let press = 0; press < 30; press++) {
        const what = next(5);
        if (what < 3) {
          const by = what === 0 ? -1 : 1;
          wanted = Math.max(0, Math.min(count - 1, wanted + by));
          turning = turnedBy(turning, by);
        } else if (what === 3) {
          wanted = next(count);
          turning = turnedTo(turning, wanted);
        } else if (turning.seen !== turning.at) {
          // It gets on with it: what is on top, and what shows under it, stay the months they were.
          turning = passed(turning, turning.seen + Math.sign(turning.at - turning.seen));
        }
        expect(pageOn(turning)).toBe(wanted);
        expect(turning.sheets.size).toBeLessThanOrEqual(MOST + 5);
      }
      expect(pageOn(landed(turning))).toBe(wanted);
    }
  });

  it('never changes a sheet that is in sight', () => {
    let turning = turnedBy(hung(60, 30), 1);
    for (const by of [1, 1, 1, 1, 1, 1, -1, -1, -1, 1]) {
      const [top, under] = [turning.sheets.get(turning.seen), turning.sheets.get(turning.seen + 1)];
      turning = turnedBy(turning, by);
      expect([turning.sheets.get(turning.seen), turning.sheets.get(turning.seen + 1)]).toEqual([top, under]);
    }
  });
});

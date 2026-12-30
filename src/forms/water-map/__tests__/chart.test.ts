import { rounded, stonesOf } from '../chart/lay';
import { placeNames, reachOf, type NameMark, type NameWant } from '../chart/names';

const want = (over: Partial<NameWant>): NameWant => ({
  id: 'a', title: 'North Sea', kind: 'sea', x: 100, y: 100, box: { x0: 60, y0: 60, x1: 140, y1: 140 }, inland: false, speck: false, state: 'dry', area: 500000, selected: false, ...over,
});
const measure = (text: string) => text.length * 6;

describe('lettering the chart', () => {
  it('never sets one name across another, and letters the swum one first', () => {
    const names = placeNames(
      [want({}), want({ id: 'b', title: 'German Bight', state: 'swum', date: '5 SEP 2026', area: 1000 }), want({ id: 'c', title: 'Skagerrak', x: 300, y: 300, box: { x0: 260, y0: 260, x1: 340, y1: 340 } })],
      1, measure, measure, null,
    );
    expect(names[0].id).toBe('b');
    expect(names.map((name) => name.id)).not.toContain('a');
    expect(names.map((name) => name.id)).toContain('c');
  });

  it('leaves out what is off the part of the sheet being looked at', () => {
    const names = placeNames([want({}), want({ id: 'far', x: 900, y: 900, box: { x0: 880, y0: 880, x1: 920, y1: 920 } })], 1, measure, measure, { x0: 0, y0: 0, x1: 400, y1: 400 });
    expect(names.map((name) => name.id)).toEqual(['a']);
  });

  it('letters no more than it is told to', () => {
    const many = Array.from({ length: 40 }, (_, at) => want({ id: `w${at}`, x: (at % 8) * 400, y: Math.floor(at / 8) * 400, box: { x0: (at % 8) * 400 - 150, y0: Math.floor(at / 8) * 400 - 150, x1: (at % 8) * 400 + 150, y1: Math.floor(at / 8) * 400 + 150 } }));
    expect(placeNames(many, 1, measure, measure, null, [], 12)).toHaveLength(12);
  });
});

describe('lettering round the markers', () => {
  const pond = (over: Partial<NameWant>): NameWant =>
    want({ id: 'pond', title: 'Hampstead Ponds', kind: 'pond', x: 200, y: 200, box: { x0: 200, y0: 200, x1: 200, y1: 200 }, inland: true, speck: true, state: 'swum', date: '21 JUN 2026', area: 0, ...over });
  const mark = (over: Partial<NameMark>): NameMark => ({ id: 'pond', x: 200, y: 200, state: 'swum', selected: false, ...over });
  // What a placed name takes up on the screen at zoom 1, as the chart draws it.
  const held = (name: ReturnType<typeof placeNames>[number]) => {
    const half = Math.max(...name.widths, name.dateWidth) / 2;
    return { x0: name.x - half, x1: name.x + half, y0: name.y + 4 - 10.5, y1: name.y + 4 + (name.lines.length - 1) * 14 + (name.date ? 13.5 : 3.5) };
  };
  const apart = (a: ReturnType<typeof held>, b: ReturnType<typeof held>) => a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;

  it('letters a marked water under its marker and clear of it', () => {
    const [name] = placeNames([pond({})], 1, measure, measure, null, [mark({})]);
    const reach = reachOf(mark({}));
    expect(name.x).toBe(200);
    expect(held(name).y0).toBeGreaterThanOrEqual(200 + reach);
  });

  it('moves a name over, or leaves it out, sooner than set it on a neighbour or its marker', () => {
    const near = pond({ id: 'meadow', title: 'Port Meadow', x: 206, y: 222, box: { x0: 206, y0: 222, x1: 206, y1: 222 }, state: 'short', date: undefined });
    const marks = [mark({}), mark({ id: 'meadow', x: 206, y: 222, state: 'short' })];
    const names = placeNames([pond({}), near], 1, measure, measure, null, marks);
    const boxes = names.map(held);
    for (const box of boxes) {
      for (const one of marks) {
        const reach = reachOf(one);
        expect(apart(box, { x0: one.x - reach, x1: one.x + reach, y0: one.y - reach, y1: one.y + reach })).toBe(true);
      }
    }
    if (boxes.length === 2) expect(apart(boxes[0], boxes[1])).toBe(true);
    // Hemmed in on every side, the lesser name waits; its marker is still there to be pressed.
    const crowd = [mark({}), ...[-60, 60].flatMap((dx) => [-24, 0, 24].map((dy) => mark({ id: `m${dx}${dy}`, x: 200 + dx, y: 200 + dy }))), mark({ id: 'up', y: 176 }), mark({ id: 'down', y: 224 })];
    expect(placeNames([pond({})], 1, measure, measure, null, crowd)).toHaveLength(0);
  });

  it('keeps a name that stands on the land from running off it', () => {
    // The sea begins just east of it: under the marker the name would run out over the water, so it goes to the west.
    const shore = (x: number) => x < 215;
    const [west] = placeNames([pond({})], 1, measure, measure, null, [mark({})], 90, shore);
    expect(held(west).x1).toBeLessThan(200 - reachOf(mark({})));
    // On a rock with the sea all round there is nowhere to set it down.
    const rock = (x: number, y: number) => Math.hypot(x - 200, y - 200) < 20;
    expect(placeNames([pond({})], 1, measure, measure, null, [mark({})], 90, rock)).toHaveLength(0);
    expect(placeNames([pond({})], 1, measure, measure, null, [mark({})], 90, () => true)).toHaveLength(1);
    // The one that is chosen is named whatever it stands on: it is what the card is about.
    expect(placeNames([pond({ selected: true })], 1, measure, measure, null, [mark({ selected: true })], 90, rock)).toHaveLength(1);
  });

  it('puts the day under the name with room between them, and only where a sea has room for both', () => {
    const [roomy] = placeNames([want({ state: 'swum', date: '1 JAN 2024' })], 1, measure, measure, null);
    expect(roomy.date).toBe('1 JAN 2024');
    const [tight] = placeNames([want({ state: 'swum', date: '1 JAN 2024', box: { x0: 70, y0: 90, x1: 130, y1: 110 } })], 1, measure, measure, null);
    expect(tight.date).toBeUndefined();
  });

  it('letters a swum sea in slate when its name would lie on the land', () => {
    const [onWater] = placeNames([want({ state: 'swum' })], 1, measure, measure, null, [], 90, () => false);
    expect(onWater.beside).toBe(false);
    const [onShore] = placeNames([want({ state: 'swum' })], 1, measure, measure, null, [], 90, () => true);
    expect(onShore.beside).toBe(true);
  });
});

describe('the stones the dry floors are cut from', () => {
  const box = (x0: number, x1: number) => ({ x0, y0: 0, x1, y1: 10 });
  it('gives two waters of one step that lie together different stones', () => {
    const stones = stonesOf([{ id: 'north', step: 1, box: box(0, 10) }, { id: 'baltic', step: 1, box: box(9, 16) }, { id: 'far', step: 1, box: box(100, 104) }]);
    expect(stones.get('north')).not.toBe(stones.get('baltic'));
    expect([0, 1]).toContain(stones.get('far'));
  });
  it('lets a bay share a stone with the sea it opens off: the step between them tells them apart', () => {
    const stones = stonesOf([{ id: 'sea', step: 1, box: box(0, 10) }, { id: 'bay', step: 2, box: box(2, 6) }]);
    expect(stones.get('sea')).toBe(0);
    expect(stones.get('bay')).toBe(0);
  });
});

describe('a lake with its corners turned', () => {
  const square = 'M0,0L10,0L10,10L0,10Z';
  it('bends every corner and still passes along the middle of each side', () => {
    const d = rounded(square);
    expect(d.match(/Q/g)).toHaveLength(4);
    expect(d.endsWith('Z')).toBe(true);
    expect(d).toContain('Q10,0 10,3.6');
    expect(d).not.toMatch(/NaN/);
  });
  it('treats each island as its own ring, and leaves alone what is not a ring', () => {
    expect(rounded(`${square}M20,20L30,20L30,30L20,30L20,20Z`).match(/M/g)).toHaveLength(2);
    expect(rounded('M0,0L5,5')).toBe('M0,0L5,5');
    expect(rounded('M0,0L5,5L0,5Z')).toBe('M0,0L5,5L0,5Z');
    expect(rounded('')).toBe('');
  });
});

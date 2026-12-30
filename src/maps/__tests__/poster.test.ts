/**
 * The pieces the scratch poster added to the map: where a name goes on a
 * shape, the box of a shape, the strokes of the coin, and the photographs.
 */
import type { ItemPicture } from '@/core';

import { rubStrokes } from '../canvas/ground';
import { boxesOfPath, labelSpot } from '../geo/label';
import { gatherPrints, printsOf, printSize, PILE_SHOWS, type PrintPlace } from '../prints/gather';

const picture = (id: string): ItemPicture => ({ id, width: 800, height: 600, crop: { x: 0, y: 0, side: 1 }, addedAt: '2026-01-01T00:00:00.000Z' }) as ItemPicture;

describe('labelSpot', () => {
  it('finds the middle of a plain square', () => {
    const spot = labelSpot('M0,0L100,0L100,100L0,100Z');
    expect(spot).not.toBeNull();
    expect(spot!.x).toBeCloseTo(50, -1);
    expect(spot!.y).toBeCloseTo(50, -1);
    expect(spot!.room).toBeGreaterThan(90);
    expect(spot!.reach).toBeGreaterThan(40);
  });

  it('stays inside an L, whose box has its middle outside the shape', () => {
    // A tall arm on the left and a long foot along the bottom: the middle of the box (60, 60) is empty.
    const spot = labelSpot('M0,0L20,0L20,100L120,100L120,120L0,120Z')!;
    const inside = (spot.x <= 20 && spot.y <= 120) || spot.y >= 100;
    expect(inside).toBe(true);
    expect(spot.reach).toBeGreaterThan(5);
  });

  it('letters the mainland, not an island', () => {
    const spot = labelSpot('M200,200L204,200L204,204L200,204ZM0,0L80,0L80,60L0,60Z')!;
    expect(spot.x).toBeLessThan(80);
    expect(spot.y).toBeLessThan(60);
  });

  it('has nothing to say about an outline with no area', () => {
    expect(labelSpot('')).toBeNull();
    expect(labelSpot('M0,0L10,0Z')).toBeNull();
  });
});

describe('boxesOfPath', () => {
  it('gives the box of the whole and of the largest piece', () => {
    const found = boxesOfPath('M0,0L80,0L80,60L0,60ZM200,200L204,200L204,204L200,204Z')!;
    expect(found.box).toEqual({ x0: 0, y0: 0, x1: 204, y1: 204 });
    expect(found.main).toEqual({ x0: 0, y0: 0, x1: 80, y1: 60 });
  });

  it('reads negative and decimal numbers', () => {
    expect(boxesOfPath('M-1.5,2L3.25,-4Z')!.box).toEqual({ x0: -1.5, y0: -4, x1: 3.25, y1: 2 });
  });

  it('is null for nothing', () => {
    expect(boxesOfPath('')).toBeNull();
  });
});

describe('rubStrokes', () => {
  const box = { x0: 10, y0: 20, x1: 110, y1: 80 };

  it('goes over the whole box, edge to edge and top to bottom', () => {
    const strokes = rubStrokes(box, 'peru');
    expect(Math.min(...strokes.xs)).toBeLessThan(box.x0);
    expect(Math.max(...strokes.xs)).toBeGreaterThan(box.x1);
    expect(Math.min(...strokes.ys)).toBeLessThan(box.y0 + 12);
    expect(Math.max(...strokes.ys)).toBeGreaterThan(box.y1 - 12);
    // Wide enough that one row of strokes meets the next.
    const rows = strokes.xs.length / 2;
    expect(strokes.width).toBeGreaterThan((box.y1 - box.y0) / rows);
  });

  it('measures how far along each corner is, from 0 to 1', () => {
    const { along } = rubStrokes(box, 'peru');
    expect(along[0]).toBe(0);
    expect(along[along.length - 1]).toBeCloseTo(1);
    along.forEach((value, index) => index > 0 && expect(value).toBeGreaterThan(along[index - 1]));
  });

  it('is the same every time for one place and differs between places', () => {
    expect(rubStrokes(box, 'peru').d).toBe(rubStrokes(box, 'peru').d);
    expect(rubStrokes(box, 'peru').d).not.toBe(rubStrokes(box, 'chile').d);
  });
});

describe('photographs on the map', () => {
  it('takes a picture from each time somebody went back, the newest first, then the first', () => {
    const prints = printsOf({
      picture: picture('first'),
      visits: [{ at: '2025-01-01T00:00:00.000Z', picture: picture('second') }, { at: '2025-06-01T00:00:00.000Z' }, { at: '2026-01-01T00:00:00.000Z', picture: picture('fourth') }],
    });
    expect(prints.map((print) => print.id)).toEqual(['fourth', 'second', 'first']);
    expect(printsOf({})).toEqual([]);
  });

  const places: PrintPlace[] = [
    { id: 'france', x: 100, y: 100, pictures: [picture('f2'), picture('f1')] },
    { id: 'belgium', x: 104, y: 97, pictures: [picture('b1')] },
    { id: 'italy', x: 118, y: 110, pictures: [picture('i1')] },
    { id: 'japan', x: 400, y: 90, pictures: [picture('j1')] },
  ];

  it('gathers neighbours into one pile when the map is far away, and keeps count of every picture', () => {
    const piles = gatherPrints(places, 1, 50);
    expect(piles).toHaveLength(2);
    const europe = piles.find((pile) => pile.ids.includes('france'))!;
    expect(europe.ids.sort()).toEqual(['belgium', 'france', 'italy']);
    expect(europe.count).toBe(4);
    expect(europe.shown).toHaveLength(PILE_SHOWS);
    // One from each place before a second from any.
    expect(new Set(europe.shown.map((print) => print.id[0])).size).toBe(3);
  });

  it('lets them go their own ways as the map comes closer', () => {
    expect(gatherPrints(places, 12, 50)).toHaveLength(4);
  });

  it('hangs a pile where its top print was taken, and puts the chosen place on top', () => {
    const pile = gatherPrints(places, 1, 50, 'italy').find((one) => one.ids.includes('italy'))!;
    expect(pile.ids[0]).toBe('italy');
    expect({ x: pile.x, y: pile.y }).toEqual({ x: 118, y: 110 });
    expect(pile.shown[0].id).toBe('i1');
  });

  it('prints a little larger the closer the map is, within limits', () => {
    expect(printSize(0)).toBe(38);
    expect(printSize(6)).toBeGreaterThan(printSize(2));
    expect(printSize(99)).toBe(60);
  });
});

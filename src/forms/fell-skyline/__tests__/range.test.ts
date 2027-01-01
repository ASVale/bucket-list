import type { ItemView } from '@/core';
import { loadOutlines, loadView, OUTLINE_SAMPLES, type Direction } from '@/data/terrain/lakes';
import { collection as fells } from '@/data/sample/fells';

import { layoutFor } from '../metrics';
import { shapeOf } from '../Outline';
import { FRONT, project, type Eye } from '../range/eye';
import { namesInView, topUnder, viewOf, viewOfGroup } from '../range/find';
import { invented } from '../range/invented';
import { acrossOf, depthOf, heightAt, joined, sortOut, surveyed, type Range } from '../range/model';
import { boundsOf, focalFor } from '../lens';
import { feet, wording } from '../wording';

const insets = { top: 47, bottom: 34, left: 0, right: 0 };
const phone = layoutFor(393, 852, insets);
const item = (id: string, more: Partial<ItemView> = {}): ItemView => ({ id, title: id, status: 'todo', ...more }) as ItemView;

const footOf = (stage: typeof phone.reading) => (stage === phone.reading ? phone.book.top - 26 : 700);
const eyeOn = (range: Range, id: string, stage = phone.reading): Eye => ({
  ...viewOf(range, id, 1.5, { ...phone.lens, ...stage, foot: footOf(stage) })!,
  ...stage,
});

describe('the surveyed range', () => {
  const sides: Partial<Record<Direction, Range>> = {};
  beforeAll(async () => {
    for (const direction of ['north', 'east', 'south', 'west'] as const) sides[direction] = surveyed(await loadView(direction));
  });

  test.each(['north', 'east', 'south', 'west'] as const)('has all 214 fells standing on it, looking %s', (direction) => {
    const range = sides[direction]!;
    const { placed, adrift } = sortOut(fells.items as ItemView[], range.places);
    expect(placed).toHaveLength(214);
    expect(adrift).toEqual([]);
    for (const { id } of fells.items) {
      const place = range.places[id];
      // What stands on a top stands on the line as it is drawn.
      expect(heightAt(range, place.band, place.column)).toBe(place.heightM);
    }
  });

  test('runs down to the plain at both ends, so that the survey has no cliff for an edge', () => {
    const range = sides.north!;
    for (const ridge of range.ridges) {
      expect(ridge[0]).toBeLessThanOrEqual(8);
      expect(ridge[range.columns - 1]).toBeLessThanOrEqual(8);
    }
  });

  test.each(['north', 'east', 'south', 'west'] as const)('every one of the 214 can be flown to and pressed, looking %s', (direction) => {
    const range = sides[direction]!;
    const missed: string[] = [];
    for (const stage of [phone.reading, phone.flying]) {
      for (const { id } of fells.items) {
        const eye = eyeOn(range, id, stage);
        const place = range.places[id];
        const spot = project(eye, phone.lens.focal, phone.lens.width, acrossOf(place.column), depthOf(place.band), place.heightM);
        // In front of the eye, on the page above the book, and what a finger on it finds.
        const onPage = Math.abs(spot.x - phone.lens.width / 2) < 1 && spot.y > phone.header.top + 60 && spot.y <= footOf(stage) + 12;
        // One press finds it, or a second does when another top stands right behind it.
        const once = topUnder(range, eye, phone.lens, spot.x, spot.y);
        const found = once === id || topUnder(range, eye, phone.lens, spot.x, spot.y, 40, once) === id;
        if (!onPage || !found) missed.push(`${id} at ${Math.round(spot.y)}, got ${once}`);
      }
    }
    expect(missed).toEqual([]);
  });

  test('names the nearest great tops without one name over another', () => {
    const range = sides.north!;
    const eye: Eye = { x: 21000, z: -9000, zoom: 1, horizon: phone.flying.horizon, drop: phone.flying.drop };
    const widthOf = () => 120;
    const named = namesInView(range, eye, phone.lens, { widthOf, top: 100, bottom: 700, most: 7 });
    expect(named.length).toBeGreaterThan(2);
    expect(named.length).toBeLessThanOrEqual(7);
    const boxes = named.map((one) => {
      const spot = project(eye, phone.lens.focal, phone.lens.width, one.across, one.depth, one.heightM);
      return { x0: spot.x - 60, x1: spot.x + 60, y0: spot.y - one.lift - 30, y1: spot.y - one.lift };
    });
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b) => expect(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0).toBe(false)));
    // The one whose card is up is named whatever else is.
    const must = namesInView(range, eyeOn(range, 'castle-crag'), phone.lens, { widthOf, must: 'castle-crag', top: 100, bottom: 700, most: 3 });
    expect(must.map((one) => one.id)).toContain('castle-crag');
  });

  test('a book of the guide can be flown to, and the eye stays inside the range', () => {
    const range = sides.north!;
    const southern = fells.items.filter((one) => one.group === 'Southern Fells').map((one) => one.id);
    const to = viewOfGroup(range, southern)!;
    const bounds = boundsOf(range);
    expect(to.x).toBeGreaterThan(bounds.x[0]);
    expect(to.x).toBeLessThan(bounds.x[1]);
    expect(to.z).toBeLessThanOrEqual(bounds.z[1]);
  });

  test('has a close-up outline for every fell, its top in the middle', async () => {
    const outlines = await loadOutlines('north');
    for (const { id } of fells.items) {
      const outline = outlines[id];
      expect(outline).toHaveLength(OUTLINE_SAMPLES);
      const shape = shapeOf(outline, 300, 130)!;
      expect(shape.top.x).toBeCloseTo(150, 0);
      expect(shape.top.y).toBeGreaterThan(0);
      expect(shape.top.y).toBeLessThan(130);
    }
  });

  test('things the survey does not know stand on hills of their own, further along', () => {
    const range = sides.north!;
    const strangers = [item('the-moon'), item('a-pub')];
    const whole = joined(range, invented(strangers, 'afield'));
    expect(whole.inventedFrom).toBe(range.columns + 26);
    expect(whole.places['the-moon'].column).toBeGreaterThan(range.columns);
    expect(whole.places.helvellyn).toEqual(range.places.helvellyn);
    expect(whole.ridges).toHaveLength(Math.max(range.bands, 14));
  });
});

describe('hills that are made up', () => {
  const things = Array.from({ length: 200 }, (_, at) => item(`thing-${at}`, { group: at % 3 ? 'North' : 'South', facts: at % 7 ? { heightM: 300 + at } : undefined }));

  test('are the same every time, and there is one for everything', () => {
    const once = invented(things, 'all');
    const twice = invented(things, 'all');
    expect(Object.keys(once.places)).toHaveLength(200);
    expect(once.places).toEqual(twice.places);
    expect(once.ridges.map((ridge) => Array.from(ridge))).toEqual(twice.ridges.map((ridge) => Array.from(ridge)));
    // As high as it says, where it says.
    expect(Math.abs(once.places['thing-1'].heightM - 301)).toBeLessThan(10);
  });

  test('every one of 200 can be flown to and pressed', () => {
    const range = invented(things, 'all');
    const missed = things.filter(({ id }) => {
      const eye = eyeOn(range, id);
      const place = range.places[id];
      const spot = project(eye, phone.lens.focal, phone.lens.width, acrossOf(place.column), depthOf(place.band), place.heightM);
      return topUnder(range, eye, phone.lens, spot.x, spot.y) !== id;
    });
    expect(missed.map(({ id }) => id)).toEqual([]);
  });

  test('higher than these hills can be drawn, all are drawn smaller; an elevation does for a height', () => {
    const { places } = invented([item('everest', { facts: { elevation: 8848 } }), item('vinson', { facts: { heightM: 4892 } })], 'all');
    expect(places.everest.heightM).toBeLessThanOrEqual(1010);
    expect(places.vinson.heightM / places.everest.heightM).toBeCloseTo(4892 / 8848, 1);
  });

  test('a short list is spread along the ridges', () => {
    const { places } = invented(Array.from({ length: 7 }, (_, at) => item(`top-${at}`)), 'all');
    const columns = Object.values(places).map(({ column }) => column);
    expect(Math.max(...columns) - Math.min(...columns)).toBeGreaterThan(40);
  });

  test('nothing at all makes no ground, and one thing makes one hill', () => {
    expect(Object.keys(invented([item('only')], 'all').places)).toEqual(['only']);
  });
});

describe('the page', () => {
  test('a phone has the book under the picture, and it sinks to its tabs', () => {
    expect(phone.beside).toBe(false);
    expect(phone.book.top + phone.book.height).toBe(852);
    expect(phone.book.top).toBeGreaterThan(phone.reading.horizon + phone.reading.drop);
    expect(phone.book.top + phone.sunk).toBeLessThan(852 - 34);
    expect(focalFor(393, 852)).toBeLessThanOrEqual(900);
  });

  test('an iPad lying down has the book beside the picture, with room for a card', () => {
    const pad = layoutFor(1180, 820, { top: 24, bottom: 20, left: 0, right: 0 }, { left: 0, width: 1180 });
    expect(pad.beside).toBe(true);
    expect(pad.book.left + pad.book.width).toBeLessThanOrEqual(1180);
    expect(pad.card.left + pad.card.width).toBeLessThan(pad.book.left);
  });

  test('an iPad standing up has it under, like a phone, and keeps inside its column', () => {
    const pad = layoutFor(820, 1180, { top: 24, bottom: 20, left: 0, right: 0 }, { left: 30, width: 760 });
    expect(pad.beside).toBe(false);
    expect(pad.book.left).toBeGreaterThanOrEqual(30);
    expect(pad.book.left + pad.book.width).toBeLessThanOrEqual(790);
  });

  test('a small phone still has a picture to look at', () => {
    const small = layoutFor(320, 568, { top: 20, bottom: 0, left: 0, right: 0 });
    expect(small.book.top - small.header.top).toBeGreaterThan(150);
    expect(small.book.height).toBeGreaterThan(250);
  });
});

describe('the words', () => {
  const TRADE = /\b(fells?|peaks?|summits?|climb(ed|ing)?|walk(ed|ing)?|wainwrights?|mountains?|hills?)\b/i;
  const everything = (value: unknown, out: string[] = []): string[] => {
    if (typeof value === 'string') out.push(value);
    else if (typeof value === 'function') {
      for (const args of [[3, 9, 'north'], ['north'], [item('x', { visits: [{ at: '2026-01-01' }] })], ['Some group'], ['12 May 2026'], [9]]) {
        try {
          everything((value as (...given: unknown[]) => unknown)(...args), out);
        } catch {
          // Not a thing it takes.
        }
      }
    } else if (value && typeof value === 'object') Object.values(value).forEach((one) => everything(one, out));
    return out;
  };

  test('on somebody else’s list it says nothing of its own trade', () => {
    const w = wording({ id: 'c', title: 'Around town', wording: { done: 'visited', todo: 'to visit', noun: 'pub' } } as never);
    expect(w.home).toBe(false);
    expect(everything(w).filter((one) => TRADE.test(one))).toEqual([]);
  });

  test('at home it talks like a walker, and numbers the books', () => {
    const w = wording(fells);
    expect(w.home).toBe(true);
    expect(w.guide('Southern Fells')).toEqual({ number: 4, name: 'The Southern Fells', short: 'Southern' });
    expect(w.tally(12, 214)).toBe('12 of 214 climbed');
    expect(w.picture(12, 214, 'north')).toContain('from the south, looking north');
    expect(feet(978)).toBe('3,209');
  });

  test('the front is where it says it is', () => {
    expect(FRONT).toBe(7400);
  });
});

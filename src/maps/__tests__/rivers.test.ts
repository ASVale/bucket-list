import { createTracker, toViews } from '@/core';
import { collection as films } from '@/data/sample/films';
import { collection as grounds } from '@/data/sample/grounds';
import { collection as countries } from '@/data/sample/countries';
import { collection as parks } from '@/data/sample/parks';
import { collection as pubs } from '@/data/sample/pubs';
import { collection as swims } from '@/data/sample/swims';

import { GROUND_COORDS } from '../data/groundCoords';
import { boundsOf, padBounds } from '../geo/bounds';
import { haversineM, type LngLat } from '../geo/math';
import { RIVERS, bankOf, riversWithin } from '../geo/rivers';
import { buildModel } from '../model';
import { buildScene } from '../scene';
import { hasMap, mapKindOf, placeOf, regionOf } from '../kind';

// Only drawn coastlines need it, and Jest cannot read it.
jest.mock('d3-geo', () => ({ geoGraticule: () => ({ step: () => ({ extentMinor: () => () => null }) }) }));

const thames = RIVERS[0];
const pub = (id: string): LngLat => placeOf(pubs.items.find((item) => item.id === id)!)!;

describe('the Thames', () => {
  it('runs downstream from Teddington to Woolwich in short steps', () => {
    expect(thames.line[0][0]).toBeCloseTo(-0.3217, 4);
    expect(thames.line[thames.line.length - 1][0]).toBeCloseTo(0.0619, 4);
    expect(thames.widths).toHaveLength(thames.line.length);
    for (let i = 1; i < thames.line.length; i++) {
      const step = haversineM(thames.line[i - 1], thames.line[i]);
      expect(step).toBeGreaterThan(40);
      expect(step).toBeLessThan(1800);
      expect(thames.widths[i]).toBeGreaterThanOrEqual(70);
      expect(thames.widths[i]).toBeLessThanOrEqual(500);
    }
  });

  // Looking downstream (east), the north bank is on the left.
  const riverside: [id: string, bank: 'left' | 'right'][] = [
    ['the-white-cross', 'right'],
    ['the-bulls-head', 'right'],
    ['the-dove', 'left'],
    ['the-red-lion', 'left'],
    ['the-blackfriar', 'left'],
    ['the-anchor', 'right'],
    ['the-angel', 'right'],
    ['town-of-ramsgate', 'left'],
    ['the-mayflower', 'right'],
    ['the-prospect-of-whitby', 'left'],
    ['the-grapes', 'left'],
    ['trafalgar-tavern', 'right'],
  ];

  it.each(riverside)('puts %s on the %s bank, clear of the water', (id, bank) => {
    const fix = bankOf(pub(id), thames);
    expect(fix.bank).toBe(bank);
    // On dry land: further from mid-stream than half the channel.
    expect(fix.distance).toBeGreaterThan(fix.width / 2);
    // And still a riverside pub, not streets away.
    expect(fix.distance).toBeLessThan(fix.width / 2 + 260);
  });

  it('puts every pub of the sample on its side of the river', () => {
    const south = pubs.items.filter((item) => item.group === 'South').map((item) => item.id);
    expect(south).toHaveLength(7);
    for (const id of south) expect(bankOf(pub(id), thames).bank).toBe('right');
    for (const item of pubs.items.filter((p) => p.group === 'North' || p.group === 'Central' || p.group === 'East')) {
      expect(bankOf(placeOf(item)!, thames).bank).toBe('left');
    }
    // Fulham's ground is on the left bank too, beside the water.
    const craven = GROUND_COORDS.fulham;
    expect(bankOf([craven[1], craven[0]], thames)).toMatchObject({ bank: 'left' });
  });

  it('is offered only to maps it runs through', () => {
    const london = padBounds(boundsOf(pubs.items.map((item) => placeOf(item)!))!, 2);
    expect(riversWithin(london).map((r) => r.id)).toEqual(['thames']);
    const lakes = padBounds(boundsOf([[-2.94, 54.362]])!, 10);
    expect(riversWithin(lakes)).toEqual([]);
  });
});

it('draws the river only a little way past the survey', () => {
  const model = buildModel(pubs, toViews(pubs, createTracker(pubs)));
  const scene = buildScene(model, null, { width: 393, height: 800 }, { top: 66, right: 0, bottom: 150, left: 0 })!;
  const [river] = scene.rivers;
  expect(river.ends).toHaveLength(2);
  for (const { from, to } of river.ends) expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(60);
  // Nothing is drawn as a straight run except the two banks closing the shape.
  expect(river.band.match(/L/g)).toHaveLength(1);
});

describe('which lists have a map', () => {
  it('decides from the items', () => {
    expect(mapKindOf(countries)).toBe('regions');
    expect(mapKindOf(pubs)).toBe('pins');
    expect(mapKindOf(swims)).toBe('pins');
    expect(mapKindOf(parks)).toBe('pins');
    expect(mapKindOf(grounds)).toBe('pins');
    expect(mapKindOf(films)).toBe('none');
    expect(hasMap(films)).toBe(false);
    expect(hasMap(pubs)).toBe(true);
    expect(mapKindOf({ id: 'empty', items: [] })).toBe('none');
  });

  it('is not turned into a world map by one stray country code', () => {
    const items = [
      { id: 'a', title: 'A', lat: 51, lng: 0 },
      { id: 'b', title: 'B', lat: 52, lng: 1 },
      { id: 'c', title: 'C', lat: 53, lng: 2, facts: { iso2: 'GB' } },
    ];
    expect(mapKindOf({ id: 'mine', items })).toBe('pins');
  });

  it('counts items the user added', () => {
    expect(mapKindOf({ id: 'mine', items: [] }, [{ id: 'x', title: 'X', lat: 1, lng: 2 }])).toBe('pins');
  });

  it('reads places and regions defensively', () => {
    expect(placeOf({ id: 'x', title: 'X', lat: 51.5, lng: -0.1 })).toEqual([-0.1, 51.5]);
    expect(placeOf({ id: 'x', title: 'X', lat: 91, lng: 0 })).toBeNull();
    expect(placeOf({ id: 'x', title: 'X', lat: Number.NaN, lng: 0 })).toBeNull();
    expect(placeOf({ id: 'x', title: 'X' })).toBeNull();
    expect(regionOf({ id: 'x', title: 'X', facts: { iso2: 'gb' } })).toBe('GB');
    expect(regionOf({ id: 'x', title: 'X', facts: { iso2: 'GBR' } })).toBeNull();
    expect(regionOf({ id: 'x', title: 'X', facts: { iso2: 44 } })).toBeNull();
  });

  it('knows where all 92 grounds are, but only for that list', () => {
    expect(Object.keys(GROUND_COORDS).sort()).toEqual(grounds.items.map((item) => item.id).sort());
    for (const item of grounds.items) {
      const place = placeOf(item, grounds)!;
      // England and Wales.
      expect(place[1]).toBeGreaterThan(50.3);
      expect(place[1]).toBeLessThan(55.1);
      expect(place[0]).toBeGreaterThan(-4.3);
      expect(place[0]).toBeLessThan(1.4);
    }
    expect(placeOf(grounds.items[0])).toBeNull();
    expect(placeOf({ id: 'arsenal', title: 'Arsenal' }, { id: 'something-else' })).toBeNull();
  });
});

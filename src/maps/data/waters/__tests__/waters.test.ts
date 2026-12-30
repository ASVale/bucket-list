import { geoArea, geoContains } from 'd3-geo';

import { containsPoint } from '../../../geo/bounds';
import { WATERS, type WaterKind } from '..';
import { readWaters } from '../loadWaters';

// d3-geo comes as an ES module, which Jest cannot load. It also comes as a
// plain script, so the real thing is run from that.
jest.mock('d3-geo', () => {
  const { readFileSync } = jest.requireActual('fs');
  const { join } = jest.requireActual('path');
  const run = (name: string, needs?: unknown) => {
    const made = {};
    const text = readFileSync(join(process.cwd(), 'node_modules', name, 'dist', `${name}.js`), 'utf8');
    new Function('exports', 'module', 'require', text)(made, {}, () => needs);
    return made;
  };
  return run('d3-geo', run('d3-array'));
});

const idsGiven = Object.values(jest.requireActual<Record<string, string>>('../../../../../scripts/waters/water-ids.json'));

/** Typed by hand. A change means the data changed: find out why first. */
const COUNTS: Record<WaterKind, number> = {
  ocean: 7, sea: 70, 'gulf-or-bay': 120, strait: 45, 'sound-or-fjord': 28, lagoon: 13, reef: 1, lake: 222, reservoir: 15,
};

/**
 * Waters anyone would look for, and a place known to be in each: Natural Earth
 * has at least two lakes under another lake's name, so a name is not enough.
 */
const WELL_KNOWN: [name: string, lng: number, lat: number][] = [
  ['North Atlantic Ocean', -40, 30], ['South Atlantic Ocean', -15, -25], ['North Pacific Ocean', -150, 30],
  ['South Pacific Ocean', -120, -30], ['Indian Ocean', 80, -20], ['Arctic Ocean', 0, 88], ['Southern Ocean', 30, -63],
  ['North Sea', 3, 56], ['Irish Sea', -5, 53.7], ['English Channel', -0.14, 50.7], ['Bristol Channel', -4.5, 51.35],
  ['Sea of the Hebrides', -7, 57], ['Norwegian Sea', 2, 67], ['Bay of Biscay', -4, 45],
  ['Mediterranean Sea', 18, 34], ['Adriatic Sea', 15, 43], ['Aegean Sea', 25, 39], ['Ionian Sea', 19, 38],
  ['Tyrrhenian Sea', 12, 40], ['Ligurian Sea', 9, 43.7], ['Balearic Sea', 2, 40], ['Alboran Sea', -3, 36], ['Sea of Crete', 25, 36],
  ['Baltic Sea', 19, 56], ['Black Sea', 34, 43], ['Red Sea', 38, 20], ['Caspian Sea', 51, 40], ['Caribbean Sea', -75, 15],
  ['Dead Sea', 35.5, 31.6], ['Lake Superior', -88, 47.5], ['Lake Michigan', -87, 43.5], ['Lake Huron', -82.5, 44.8],
  ['Lake Erie', -81, 42.2], ['Lake Ontario', -78, 43.6], ['Lake Victoria', 33, -1], ['Lake Tanganyika', 29.6, -6],
  ['Lake Baikal', 108, 53.4], ['Lake Titicaca', -69.4, -15.8], ['Lake Geneva', 6.5, 46.42], ['Lake Constance', 9.4, 47.6],
  ['Lake Garda', 10.67, 45.57], ['Lake Como', 9.27, 46.03], ['Lake Maggiore', 8.63, 45.95], ['Lake Bracciano', 12.23, 42.12],
  ['Lake Ohrid', 20.73, 41.03], ['Loch Ness', -4.45, 57.31], ['Lough Neagh', -6.4, 54.6],
];

const world = readWaters([jest.requireActual('../seas.topo.json'), jest.requireActual('../lakes.topo.json')]);

it('has the waters it should', () => {
  const counts: Record<string, number> = {};
  for (const { kind } of WATERS) counts[kind] = (counts[kind] ?? 0) + 1;
  expect(counts).toEqual(COUNTS);
  expect(WATERS).toHaveLength(521);
});

it('has unique names, and ids that were given for ever', () => {
  const ids = WATERS.map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(new Set(WATERS.map(({ name }) => name)).size).toBe(ids.length);
  expect(new Set(idsGiven).size).toBe(idsGiven.length);
  expect(ids.filter((id) => !idsGiven.includes(id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))).toEqual([]);
});

it('has a shape for every water', () => {
  expect(world.shapes.map(({ id }) => id)).toEqual(WATERS.map(({ id }) => id));
});

it.each(WELL_KNOWN)('has the %s, in its place', (name, lng, lat) => {
  const shape = world.shapes.find((water) => water.name === name);
  expect(shape && geoContains(shape.feature, [lng, lat])).toBe(true);
});

it('puts every label in its own water, inside its bounds', () => {
  const astray = world.shapes.filter(({ feature, label, bounds }) =>
    !geoContains(feature, [label[0], label[1]]) || !containsPoint(bounds, label));
  expect(astray.map(({ id }) => id)).toEqual([]);
});

it('winds every polygon the right way: none fills the world', () => {
  // A whole sphere is 4 pi; a small shape wound backwards measures nearly that.
  const wrong = world.shapes.filter(({ feature }) => {
    const { geometry } = feature;
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    return polygons.some((coordinates) => geoArea({ type: 'Polygon', coordinates }) > 2 * Math.PI) || geoArea(feature) > 2 * Math.PI;
  });
  expect(wrong.map(({ id }) => id)).toEqual([]);
  // Together the seas are the 361 million square kilometres of the ocean, near enough.
  const seas = world.shapes.filter(({ kind }) => !['lake', 'reservoir', 'reef'].includes(kind));
  const km2 = seas.reduce((sum, { feature }) => sum + geoArea(feature), 0) * 6371 ** 2;
  expect(km2 / 361e6).toBeGreaterThan(0.95);
  expect(km2 / 361e6).toBeLessThan(1.05);
});

it('leaves land out of the water', () => {
  for (const land of [[-1.5, 52.5], [2.5, 47], [10, 25], [-100, 40], [134, -25], [0, -85], [100, 60]] as [number, number][]) {
    expect(world.shapes.filter(({ feature }) => geoContains(feature, land)).map(({ id }) => id)).toEqual([]);
  }
});

it('crosses the antimeridian without a seam', () => {
  for (const id of ['north-pacific-ocean', 'south-pacific-ocean', 'bering-sea', 'chukchi-sea']) {
    const { feature, bounds } = world.byId.get(id)!;
    const lat = { 'north-pacific-ocean': 30, 'south-pacific-ocean': -25, 'bering-sea': 57, 'chukchi-sea': 70 }[id]!;
    expect(geoContains(feature, [179.99, lat]) && geoContains(feature, [-179.99, lat])).toBe(true);
    expect(bounds.west).toBeGreaterThan(bounds.east);
    // No seam runs along it: only the step, a degree at most, where two waters' own border jumps there.
    const rings = (feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates).flat();
    const along = rings.flatMap((ring) => ring.map(([lng, y], i) =>
      (i > 0 && Math.abs(lng) === 180 && Math.abs(ring[i - 1][0]) === 180 ? Math.abs(y - ring[i - 1][1]) : 0)));
    expect(along.reduce((sum, degrees) => sum + degrees, 0)).toBeLessThan(1.1);
  }
});

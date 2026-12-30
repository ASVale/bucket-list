import { collection as parks } from '@/data/sample/parks';
import { collection as pubs } from '@/data/sample/pubs';
import { collection as swims } from '@/data/sample/swims';

import {
  boundsOf,
  boundsOverlap,
  centreOf,
  containsPoint,
  diagonalKm,
  isCityScale,
  isWorldScale,
  lngSpan,
  padBounds,
} from '../geo/bounds';
import { MAX_TILT, globeToScreen, nearestTurn, screenToGlobe } from '../geo/globe';
import { RAD, haversineM, wrapLng, type LngLat } from '../geo/math';
import {
  NATURAL_EARTH_HALF,
  fitPlaces,
  fitWorld,
  metresPerPoint,
  project,
  sheetExtent,
  unproject,
} from '../geo/projections';
import { scaleBar } from '../geo/scaleBar';
import { placeOf } from '../kind';

const places = (items: { lat?: number; lng?: number; id: string; title: string }[]) =>
  items.map((item) => placeOf(item)!).filter(Boolean);

const LONDON: LngLat = [-0.1276, 51.5072];
const EDINBURGH: LngLat = [-3.1883, 55.9533];

describe('bounds', () => {
  it('finds the box and the centre of a set of places', () => {
    const bounds = boundsOf([LONDON, EDINBURGH])!;
    expect(bounds.west).toBeCloseTo(-3.1883, 4);
    expect(bounds.east).toBeCloseTo(-0.1276, 4);
    expect(bounds.south).toBeCloseTo(51.5072, 4);
    expect(bounds.north).toBeCloseTo(55.9533, 4);
    const centre = centreOf([LONDON, EDINBURGH])!;
    expect(centre[0]).toBeGreaterThan(-3.19);
    expect(centre[0]).toBeLessThan(-0.12);
    expect(centre[1]).toBeCloseTo(53.74, 1);
  });

  it('returns null for no places', () => {
    expect(boundsOf([])).toBeNull();
    expect(centreOf([])).toBeNull();
    expect(isCityScale([])).toBe(false);
  });

  it('goes the short way round the antimeridian', () => {
    const fiji: LngLat = [178.4, -18.1];
    const samoa: LngLat = [-171.8, -13.8];
    const bounds = boundsOf([fiji, samoa])!;
    expect(bounds.west).toBeCloseTo(178.4, 4);
    expect(bounds.east).toBeCloseTo(-171.8, 4);
    expect(lngSpan(bounds)).toBeCloseTo(9.8, 4);
    expect(containsPoint(bounds, [-179, -15])).toBe(true);
    expect(containsPoint(bounds, [0, -15])).toBe(false);
    expect(Math.abs(centreOf([fiji, samoa])![0])).toBeGreaterThan(170);
  });

  it('measures and pads', () => {
    const bounds = boundsOf([LONDON, EDINBURGH])!;
    // London to Edinburgh is about 534 km as the crow flies.
    expect(diagonalKm(bounds)).toBeGreaterThan(520);
    expect(diagonalKm(bounds)).toBeLessThan(550);
    const padded = padBounds(bounds, 10);
    expect(padded.south).toBeCloseTo(bounds.south - 10 / 111.2, 4);
    expect(padded.west).toBeLessThan(bounds.west);
    expect(containsPoint(padded, [-3.3, 56])).toBe(true);
  });

  it('tells overlapping boxes from separate ones', () => {
    const london = padBounds(boundsOf([LONDON])!, 20);
    const thames = boundsOf([[-0.32, 51.43], [0.06, 51.51]])!;
    const paris = padBounds(boundsOf([[2.35, 48.86]])!, 20);
    expect(boundsOverlap(london, thames)).toBe(true);
    expect(boundsOverlap(thames, london)).toBe(true);
    expect(boundsOverlap(paris, thames)).toBe(false);
  });
});

describe('town-scale detection', () => {
  it('treats the London pubs as one town', () => {
    const points = places(pubs.items);
    expect(points).toHaveLength(40);
    expect(diagonalKm(boundsOf(points)!)).toBeLessThan(30);
    expect(isCityScale(points)).toBe(true);
  });

  it('does not treat national lists as a town', () => {
    expect(isCityScale(places(parks.items))).toBe(false);
    expect(isCityScale(places(swims.items))).toBe(false);
    expect(isCityScale([LONDON, EDINBURGH])).toBe(false);
  });

  it('treats a single place, or two a street apart, as a town', () => {
    expect(isCityScale([LONDON])).toBe(true);
    expect(isCityScale([LONDON, [-0.1281, 51.5079]])).toBe(true);
  });

  it('knows a list that spans the globe', () => {
    expect(isWorldScale([[-122.4, 37.8], [139.7, 35.7], [18.4, -33.9]])).toBe(true);
    expect(isWorldScale(places(swims.items))).toBe(true);
  });
});

describe('azimuthal projection', () => {
  const size = { width: 375, height: 600 };
  const padding = { top: 80, right: 24, bottom: 140, left: 24 };

  it('fits every place inside the padded sheet, touching it on one axis', () => {
    for (const list of [parks, swims, pubs]) {
      const points = places(list.items);
      const projection = fitPlaces(points, size, { padding });
      let x0 = Infinity;
      let x1 = -Infinity;
      let y0 = Infinity;
      let y1 = -Infinity;
      for (const [lng, lat] of points) {
        const p = project(projection, lng, lat)!;
        x0 = Math.min(x0, p.x);
        x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y);
        y1 = Math.max(y1, p.y);
      }
      expect(x0).toBeGreaterThanOrEqual(padding.left - 0.01);
      expect(x1).toBeLessThanOrEqual(size.width - padding.right + 0.01);
      expect(y0).toBeGreaterThanOrEqual(padding.top - 0.01);
      expect(y1).toBeLessThanOrEqual(size.height - padding.bottom + 0.01);
      const fillsWidth = Math.abs(x1 - x0 - (size.width - padding.left - padding.right)) < 0.5;
      const fillsHeight = Math.abs(y1 - y0 - (size.height - padding.top - padding.bottom)) < 0.5;
      expect(fillsWidth || fillsHeight).toBe(true);
      // And the places sit in the middle of the room they were given.
      expect((x0 + x1) / 2).toBeCloseTo(padding.left + (size.width - padding.left - padding.right) / 2, 1);
      expect((y0 + y1) / 2).toBeCloseTo(padding.top + (size.height - padding.top - padding.bottom) / 2, 1);
    }
  });

  it('puts north up and east right', () => {
    const projection = fitPlaces([LONDON, EDINBURGH], size);
    const london = project(projection, ...LONDON)!;
    const edinburgh = project(projection, ...EDINBURGH)!;
    expect(edinburgh.y).toBeLessThan(london.y);
    expect(edinburgh.x).toBeLessThan(london.x);
  });

  it('round-trips through unproject', () => {
    const projection = fitPlaces(places(swims.items), size, { padding });
    for (const [lng, lat] of [LONDON, EDINBURGH, [35.588, 31.714], [14.095, 46.364]] as LngLat[]) {
      const p = project(projection, lng, lat)!;
      const back = unproject(projection, p.x, p.y)!;
      expect(back[0]).toBeCloseTo(lng, 6);
      expect(back[1]).toBeCloseTo(lat, 6);
    }
  });

  it('keeps true distances near the centre, so the scale bar can be trusted', () => {
    const projection = fitPlaces(places(pubs.items), size, { padding });
    const a: LngLat = [-0.1259, 51.5096];
    const b: LngLat = [-0.09, 51.5043];
    const pa = project(projection, ...a)!;
    const pb = project(projection, ...b)!;
    const onSheet = Math.hypot(pa.x - pb.x, pa.y - pb.y) * metresPerPoint(projection);
    expect(onSheet / haversineM(a, b)).toBeCloseTo(1, 3);
  });

  it('does not blow a single place up to nothing', () => {
    const projection = fitPlaces([LONDON], size, { minSpanKm: 3 });
    const p = project(projection, ...LONDON)!;
    expect(p.x).toBeCloseTo(size.width / 2, 3);
    expect(p.y).toBeCloseTo(size.height / 2, 3);
    // 3 km across the narrower side.
    expect(metresPerPoint(projection) * size.width).toBeCloseTo(3000, 0);
  });

  it('shows Britain when there is nothing to frame', () => {
    const projection = fitPlaces([], size);
    const london = project(projection, ...LONDON)!;
    expect(london.x).toBeGreaterThan(0);
    expect(london.x).toBeLessThan(size.width);
    expect(london.y).toBeGreaterThan(0);
    expect(london.y).toBeLessThan(size.height);
  });

  it('cannot show the point opposite the centre', () => {
    const projection = fitPlaces([LONDON], size);
    expect(project(projection, wrapLng(LONDON[0] + 180), -LONDON[1])).toBeNull();
  });
});

describe('world projection', () => {
  const size = { width: 800, height: 600 };

  it('fits the whole sheet in the width and centres it', () => {
    const projection = fitWorld(size);
    const extent = sheetExtent(projection);
    expect(extent.x0).toBeCloseTo(0, 4);
    expect(extent.x1).toBeCloseTo(800, 4);
    expect((extent.y0 + extent.y1) / 2).toBeCloseTo(300, 4);
    // Natural Earth is a little under twice as wide as it is tall.
    expect(NATURAL_EARTH_HALF.x / NATURAL_EARTH_HALF.y).toBeCloseTo(1.92, 1);
  });

  it('matches known values of the Natural Earth projection', () => {
    // geoNaturalEarth1Raw(1, 0.5) = [0.837…, 0.5049…] from the published polynomial.
    const projection = { kind: 'naturalEarth', lng0: 0, scale: 1, tx: 0, ty: 0 } as const;
    const p = project(projection, 1 / RAD, 0.5 / RAD)!;
    expect(p.x).toBeCloseTo(0.8707 - 0.131979 * 0.25 + 0.0625 * (-0.013791 + 0.0625 * (0.003971 * 0.25 - 0.001529 * 0.0625)), 9);
    expect(-p.y).toBeCloseTo(0.5 * (1.007226 + 0.25 * (0.015085 + 0.0625 * (-0.044475 + 0.028874 * 0.25 - 0.005916 * 0.0625))), 9);
  });

  it('round-trips, including across the edge of the sheet', () => {
    const projection = fitWorld(size, undefined, 10);
    for (const [lng, lat] of [LONDON, [174.8, -41.3], [-157.8, 21.3], [-179.5, 65], [0, 89]] as LngLat[]) {
      const p = project(projection, lng, lat)!;
      const back = unproject(projection, p.x, p.y)!;
      expect(back[0]).toBeCloseTo(lng, 4);
      expect(back[1]).toBeCloseTo(lat, 4);
    }
    expect(unproject(projection, 2, 2)).toBeNull();
  });
});

describe('globe', () => {
  const view = [200, 300, 150] as const;

  it('puts the centre of the view in the middle and hides the far side', () => {
    const centre = globeToScreen(-0.1276, 51.5072, -0.1276 * RAD, 51.5072 * RAD, ...view);
    expect(centre.x).toBeCloseTo(200, 6);
    expect(centre.y).toBeCloseTo(300, 6);
    expect(centre.facing).toBeCloseTo(1, 6);
    const far = globeToScreen(179.8724, -51.5072, -0.1276 * RAD, 51.5072 * RAD, ...view);
    expect(far.facing).toBeCloseTo(-1, 6);
  });

  it('puts north up and east right', () => {
    const north = globeToScreen(0, 30, 0, 0, ...view);
    const east = globeToScreen(30, 0, 0, 0, ...view);
    expect(north.y).toBeLessThan(300);
    expect(north.x).toBeCloseTo(200, 6);
    expect(east.x).toBeGreaterThan(200);
    expect(east.x - 200).toBeCloseTo(150 * Math.sin(30 * RAD), 6);
  });

  it('round-trips a tap back to the place', () => {
    const lam0 = 0.4;
    const phi0 = 0.7;
    for (const [lng, lat] of [LONDON, EDINBURGH, [35.5, 31.7], [60, 70], [10, 5]] as LngLat[]) {
      const p = globeToScreen(lng, lat, lam0, phi0, ...view);
      expect(p.facing).toBeGreaterThan(0);
      const back = screenToGlobe(p.x, p.y, lam0, phi0, ...view)!;
      expect(back[0]).toBeCloseTo(lng, 6);
      expect(back[1]).toBeCloseTo(lat, 6);
    }
    expect(screenToGlobe(0, 0, lam0, phi0, ...view)).toBeNull();
  });

  it('turns the short way round and never jumps', () => {
    expect(nearestTurn(0, 90)).toBeCloseTo(Math.PI / 2, 9);
    expect(nearestTurn(0, -170)).toBeCloseTo(-170 * RAD, 9);
    // From 170°E, 170°W is 20° further east, not 340° back.
    expect(nearestTurn(170 * RAD, -170)).toBeCloseTo(190 * RAD, 9);
    // After three and a bit turns the target is near where the globe already is.
    expect(nearestTurn(20, 0)).toBeCloseTo(6 * Math.PI, 9);
    expect(MAX_TILT).toBeLessThan(Math.PI / 2);
  });
});

describe('scale bar', () => {
  it('picks round lengths that fit', () => {
    // London pubs on a phone: about 60 m a point.
    const { metric, imperial } = scaleBar(60, 100);
    expect(metric).toEqual({ metres: 5000, length: 5000 / 60, label: '5 km' });
    expect(imperial.label).toBe('2 miles');
    expect(imperial.length).toBeLessThanOrEqual(100);
  });

  it('goes down to metres and fractions of a mile, and up to thousands', () => {
    expect(scaleBar(2, 100).metric.label).toBe('200 m');
    expect(scaleBar(2, 100).imperial.label).toBe('⅛ mile');
    expect(scaleBar(10, 100).imperial.label).toBe('½ mile');
    expect(scaleBar(30000, 100).metric.label).toBe('2,000 km');
    expect(scaleBar(30000, 100).imperial.label).toBe('1,000 miles');
    expect(scaleBar(17, 100).imperial.label).toBe('1 mile');
  });

  it('never returns a bar longer than the room', () => {
    for (const mpp of [0.7, 3, 14, 77, 450, 9000, 60000]) {
      const { metric, imperial } = scaleBar(mpp, 96);
      expect(metric.length).toBeLessThanOrEqual(96);
      expect(metric.length).toBeGreaterThan(96 / 2.6);
      if (mpp * 96 >= 201.2) expect(imperial.length).toBeLessThanOrEqual(96);
    }
  });
});

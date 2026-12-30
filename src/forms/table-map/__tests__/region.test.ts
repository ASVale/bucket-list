import { cameraOf, regionAt, regionOf, seen, zoomOf } from '../apple/region';
import { seenCentre, toScreen } from '../geo';

const PHONE = { width: 393, height: 852 };
const DRAWER = { top: 110, bottom: 320, left: 0, right: 0 };
const SOHO = { lat: 51.5136, lng: -0.1365 };

describe('a region for a camera', () => {
  test('at zoom 10 a view 256 points wide shows a 1024th of the way round the world', () => {
    const region = regionAt(SOHO, 10, { width: 256, height: 256 });
    expect(region.longitudeDelta).toBeCloseTo(360 / 1024, 10);
    expect(region.latitude).toBe(SOHO.lat);
    expect(region.longitude).toBe(SOHO.lng);
    // Mercator stretches north and south: at London's latitude the same view is fewer degrees tall than wide.
    expect(region.latitudeDelta).toBeCloseTo((360 / 1024) * Math.cos((SOHO.lat * Math.PI) / 180), 3);
  });

  test('each step of zoom halves what is in view', () => {
    const wide = regionAt(SOHO, 11, PHONE);
    const close = regionAt(SOHO, 12, PHONE);
    expect(close.longitudeDelta).toBeCloseTo(wide.longitudeDelta / 2, 12);
    expect(close.latitudeDelta).toBeCloseTo(wide.latitudeDelta / 2, 4);
  });

  test('only what can be seen counts: a drawer over the map means fewer degrees tall', () => {
    const open = regionAt(SOHO, 12, PHONE);
    const under = regionAt(SOHO, 12, PHONE, DRAWER);
    expect(under.longitudeDelta).toBe(open.longitudeDelta);
    expect(under.latitudeDelta / open.latitudeDelta).toBeCloseTo(seen(PHONE, DRAWER).height / PHONE.height, 3);
  });

  test('never has nothing in view, however much is covered', () => {
    const region = regionAt(SOHO, 12, PHONE, { top: 500, bottom: 500, left: 300, right: 300 });
    expect(region.latitudeDelta).toBeGreaterThan(0);
    expect(region.longitudeDelta).toBeGreaterThan(0);
  });
});

describe('a camera for a region', () => {
  test.each([9.5, 11, 13.25, 16])('the zoom comes back as it went in (%f)', (zoom) => {
    expect(zoomOf(regionAt(SOHO, zoom, PHONE), PHONE)).toBeCloseTo(zoom, 9);
    expect(zoomOf(regionAt(SOHO, zoom, PHONE, DRAWER), PHONE, DRAWER)).toBeCloseTo(zoom, 9);
  });

  test('a region wider than the world, or of no width, is still a zoom', () => {
    expect(zoomOf({ longitudeDelta: 720 }, PHONE)).toBeGreaterThanOrEqual(0);
    expect(zoomOf({ longitudeDelta: 0 }, PHONE)).toBeLessThanOrEqual(22);
    expect(Number.isFinite(zoomOf({ longitudeDelta: Number.NaN }, PHONE))).toBe(false);
  });

  test('with nothing covering the map, the camera looks at the middle of the region', () => {
    const camera = cameraOf(regionAt(SOHO, 13, PHONE), PHONE);
    expect(camera.lat).toBeCloseTo(SOHO.lat, 9);
    expect(camera.lng).toBeCloseTo(SOHO.lng, 9);
    expect(camera.zoom).toBeCloseTo(13, 9);
  });

  test('with a drawer over the map, the region’s middle is the middle of what can be seen', () => {
    const camera = cameraOf(regionAt(SOHO, 13, PHONE, DRAWER), PHONE, DRAWER);
    const at = toScreen(SOHO, camera, PHONE);
    expect(at.x).toBeCloseTo(PHONE.width / 2, 6);
    expect(at.y).toBeCloseTo(DRAWER.top + (PHONE.height - DRAWER.top - DRAWER.bottom) / 2, 6);
    const middle = seenCentre(camera, PHONE, DRAWER);
    expect(middle.lat).toBeCloseTo(SOHO.lat, 9);
    expect(middle.lng).toBeCloseTo(SOHO.lng, 9);
  });

  test('there and back: a camera, its region, the same camera', () => {
    for (const covered of [undefined, DRAWER, { top: 0, bottom: 0, left: 320, right: 40 }]) {
      const camera = { lat: 51.4613, lng: -0.1156, zoom: 12.5 };
      const back = cameraOf(regionOf(camera, PHONE, covered), PHONE, covered);
      expect(back.lat).toBeCloseTo(camera.lat, 9);
      expect(back.lng).toBeCloseTo(camera.lng, 9);
      expect(back.zoom).toBeCloseTo(camera.zoom, 9);
    }
  });
});

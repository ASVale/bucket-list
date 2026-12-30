import { clusterLevel, clusterPoints, scaleOfLevel, type ClusterInput } from '../geo/cluster';
import { clampView, centreOn, flightAt, frameBox, toMap, toScreen, zoomAbout, type ViewLimits } from '../geo/view';

const pin = (id: string, x: number, y: number): ClusterInput => ({ id, x, y });

describe('clustering', () => {
  const points = [pin('a', 0, 0), pin('b', 10, 0), pin('c', 12, 3), pin('d', 200, 200), pin('e', 203, 200)];

  it('leaves pins that are far apart alone', () => {
    const clusters = clusterPoints([pin('a', 0, 0), pin('b', 100, 0), pin('c', 0, 100)], 1, 24);
    expect(clusters.map((c) => c.ids)).toEqual([['a'], ['b'], ['c']]);
    expect(clusters[1]).toMatchObject({ key: 'b', x: 100, y: 0 });
  });

  it('gathers pins that would overlap, at their centre', () => {
    const clusters = clusterPoints(points, 1, 24);
    expect(clusters.map((c) => c.ids)).toEqual([['a', 'b', 'c'], ['d', 'e']]);
    expect(clusters[0].x).toBeCloseTo(22 / 3, 6);
    expect(clusters[0].y).toBeCloseTo(1, 6);
    expect(clusters[1].x).toBeCloseTo(201.5, 6);
  });

  it('opens clusters out as the zoom grows', () => {
    const counts = [1, 2, 4, 8, 16].map((scale) => clusterPoints(points, scale, 24).length);
    expect(counts).toEqual([2, 3, 3, 4, 5]);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
  });

  it('never loses or repeats a pin', () => {
    const many: ClusterInput[] = [];
    for (let i = 0; i < 300; i++) many.push(pin(`p${i}`, (i * 37) % 211, (i * 91) % 173));
    for (const scale of [0.3, 1, 2.7, 9]) {
      const ids = clusterPoints(many, scale, 26).flatMap((c) => c.ids);
      expect(ids).toHaveLength(300);
      expect(new Set(ids).size).toBe(300);
    }
  });

  it('is the same every time, and keys a cluster by its members', () => {
    const first = clusterPoints(points, 1.5, 24);
    expect(clusterPoints(points, 1.5, 24)).toEqual(first);
    expect(new Set(first.map((c) => c.key)).size).toBe(first.length);
  });

  it('keeps the chosen pins on their own, even inside a crowd', () => {
    const clusters = clusterPoints(points, 1, 24, new Set(['b']));
    expect(clusters.map((c) => c.ids)).toEqual([['a', 'c'], ['b'], ['d', 'e']]);
  });

  it('gathers pins at the very same spot at any zoom', () => {
    const same = [pin('a', 5, 5), pin('b', 5, 5)];
    expect(clusterPoints(same, 4000, 24)).toHaveLength(1);
  });

  it('snaps zoom to thirds of a doubling', () => {
    expect(clusterLevel(1)).toBe(0);
    expect(clusterLevel(2)).toBe(3);
    expect(clusterLevel(1.1)).toBe(0);
    expect(clusterLevel(1.3)).toBe(1);
    expect(scaleOfLevel(3)).toBeCloseTo(2, 9);
    expect(scaleOfLevel(clusterLevel(5.2))).toBeCloseTo(5.04, 1);
  });
});

describe('view', () => {
  const limits: ViewLimits = {
    minK: 1,
    maxK: 16,
    content: { x0: 0, y0: 0, x1: 400, y1: 600 },
    width: 400,
    height: 600,
  };
  const home = { k: 1, tx: 0, ty: 0 };

  it('converts between screen and map', () => {
    const view = { k: 2, tx: 30, ty: -40 };
    expect(toScreen(view, 10, 20)).toEqual({ x: 50, y: 0 });
    expect(toMap(view, 50, 0)).toEqual({ x: 10, y: 20 });
  });

  it('keeps the zoom in range and the middle of the screen over the map', () => {
    expect(clampView({ k: 0.2, tx: 0, ty: 0 }, limits).k).toBe(1);
    expect(clampView({ k: 99, tx: 0, ty: 0 }, limits).k).toBe(16);
    // Dragged far off to the right: the map's left edge stops at the middle.
    expect(clampView({ k: 1, tx: 5000, ty: 0 }, limits).tx).toBe(200);
    expect(clampView({ k: 1, tx: -5000, ty: 0 }, limits).tx).toBe(-200);
    expect(clampView({ k: 2, tx: 0, ty: -5000 }, limits).ty).toBe(300 - 1200);
  });

  describe('a sheet with an edge', () => {
    const edge = { top: 60, right: 10, bottom: 140, left: 10 };
    // Fits the width exactly at its smallest, with 200 of the 400 between top and bottom.
    const sheet: ViewLimits = { ...limits, content: { x0: 10, y0: 160, x1: 390, y1: 360 }, edge };
    const sides = (view: { k: number; tx: number; ty: number }) => {
      const a = toScreen(view, 10, 160);
      const b = toScreen(view, 390, 360);
      return [a.x, a.y, b.x, b.y].map(Math.round);
    };

    it('shows all of its width at its smallest, and stays put when dragged', () => {
      for (const tx of [-5000, 0, 5000]) expect(sides(clampView({ k: 1, tx, ty: tx }, sheet))).toEqual([10, 160, 390, 360]);
    });

    it('sits below the buttons while it can, and never above the bottom margin', () => {
      expect(sides(clampView({ k: 1, tx: 0, ty: 0 }, { ...sheet, clearTop: 240 }))).toEqual([10, 250, 390, 450]);
      expect(sides(clampView({ k: 1, tx: 0, ty: 0 }, { ...sheet, clearTop: 300 }))).toEqual([10, 260, 390, 460]);
    });

    it('stops at its edges when it is bigger than the screen', () => {
      expect(sides(clampView({ k: 3, tx: 9999, ty: 9999 }, sheet)).slice(0, 2)).toEqual([10, 60]);
      expect(sides(clampView({ k: 3, tx: -9999, ty: -9999 }, sheet)).slice(2)).toEqual([390, 460]);
    });
  });

  it('zooms about a point without moving what is under it', () => {
    const before = toMap(home, 120, 450);
    const zoomed = zoomAbout(home, 3, 120, 450, limits);
    expect(zoomed.k).toBe(3);
    const after = toMap(zoomed, 120, 450);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
  });

  it('stops zooming at the limits', () => {
    expect(zoomAbout({ k: 12, tx: 0, ty: 0 }, 4, 200, 300, limits).k).toBe(16);
    expect(zoomAbout(home, 0.25, 200, 300, limits)).toEqual(home);
  });

  it('centres on a place', () => {
    const view = centreOn(100, 150, 4, limits);
    expect(toScreen(view, 100, 150)).toEqual({ x: 200, y: 300 });
  });

  it('frames a box inside the margins', () => {
    const margin = { top: 60, right: 20, bottom: 200, left: 20 };
    const view = frameBox({ x0: 100, y0: 100, x1: 160, y1: 130 }, limits, margin);
    const a = toScreen(view, 100, 100);
    const b = toScreen(view, 160, 130);
    expect(a.x).toBeGreaterThanOrEqual(20 - 1e-6);
    expect(b.x).toBeLessThanOrEqual(380 + 1e-6);
    expect(a.y).toBeGreaterThanOrEqual(60 - 1e-6);
    expect(b.y).toBeLessThanOrEqual(400 + 1e-6);
    expect(b.x - a.x).toBeCloseTo(360, 6);
    // A single point is framed at the most zoom allowed for it.
    expect(frameBox({ x0: 50, y0: 50, x1: 50, y1: 50 }, limits, margin, 6).k).toBe(6);
  });

  it('flies from one view to another, pulling back on the way', () => {
    const from = centreOn(40, 40, 8, limits);
    const to = centreOn(380, 560, 8, limits);
    const start = flightAt(from, to, 0, limits);
    const end = flightAt(from, to, 1, limits);
    expect(start.k).toBeCloseTo(from.k, 9);
    expect(start.tx).toBeCloseTo(from.tx, 6);
    expect(end.k).toBeCloseTo(to.k, 9);
    expect(end.ty).toBeCloseTo(to.ty, 6);
    const middle = flightAt(from, to, 0.5, limits);
    expect(middle.k).toBeLessThan(8);
    expect(middle.k).toBeGreaterThanOrEqual(limits.minK);
    // Half way there, the middle of the screen is over the half-way point.
    const over = toMap(middle, 200, 300);
    expect(over.x).toBeCloseTo(210, 6);
    expect(over.y).toBeCloseTo(300, 6);
  });

  it('barely dips for a short hop', () => {
    const from = centreOn(200, 300, 4, limits);
    const to = centreOn(203, 300, 4, limits);
    expect(flightAt(from, to, 0.5, limits).k).toBeGreaterThan(3.9);
  });
});

import type { ItemView } from '@/core';

import { EARTH_RADIUS_M } from './geo/math';
import { fitPlaces, fitWorld, metresPerPoint, project, sheetExtent, type Padding, type Projection, type Size } from './geo/projections';
import { riversWithin } from './geo/rivers';
import { scaleBar } from './geo/scaleBar';
import { clampView, frameBox, type Box, type View, type ViewLimits } from './geo/view';
import { boxesOfPath } from './geo/label';
import type { MapModel } from './model';
import type { World } from './world/loadWorld';
import { geoBoundsOfBox, localOutlines, worldOutlines, type WorldOutlines } from './world/shapes';

/** A pin's place on the sheet. */
export interface SceneNode {
  id: string;
  x: number;
  y: number;
  item: ItemView;
}

export interface SceneRegion {
  /** Outline of every piece of the country, as one path. */
  d: string;
  /** Where its label sits (its capital). */
  x: number;
  y: number;
  item: ItemView;
  /** Everything it covers on the sheet. */
  box: Box;
  /** Its largest single piece (the mainland), where its name is lettered. */
  main: Box;
}


/** Where the survey of a river stops: a short reach to fade out, `from` full `to` nothing. */
export interface SceneRiverEnd {
  water: string;
  banks: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

export interface SceneRiver {
  name: string;
  /** The water, between the two banks. */
  band: string;
  /** The banks alone, open at both ends. */
  banks: string;
  /** Mid-stream. */
  line: string;
  ends: SceneRiverEnd[];
}

/**
 * Everything about a flat map that depends only on the list, the shapes and
 * the size of the screen: worked out once, then only moved about.
 */
export interface Scene {
  kind: 'world' | 'local' | 'town';
  size: Size;
  projection: Projection;
  limits: ViewLimits;
  /** The view the map opens on. */
  home: View;
  /** The view that shows all of it. */
  whole: View;
  /** The edge of the sheet, where it has a square one. */
  frame: Box | null;
  outlines: WorldOutlines | null;
  nodes: SceneNode[];
  regions: Map<string, SceneRegion>;
  /** Land that belongs to nothing on the list. */
  unlisted: string;
  rivers: SceneRiver[];
  districts: { name: string; x: number; y: number }[];
  grid: { fine: string; bold: string } | null;
  metresPerPoint: number;
}

const r1 = (value: number) => Math.round(value * 10) / 10;

/** Curve commands through points (Catmull-Rom as cubics), without the opening move. */
function curveThrough(points: readonly { x: number; y: number }[]): string {
  let d = '';
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    d += `C${r1(p1.x + (p2.x - p0.x) / 6)} ${r1(p1.y + (p2.y - p0.y) / 6)} ${r1(p2.x - (p3.x - p1.x) / 6)} ${r1(p2.y - (p3.y - p1.y) / 6)} ${r1(p2.x)} ${r1(p2.y)}`;
  }
  return d;
}

/** A river as a band of its true width (never thinner than a pen line) and its centre line. */
function riverPaths(
  line: readonly (readonly [number, number])[],
  widths: readonly number[],
  projection: Projection,
): Omit<SceneRiver, 'name'> | null {
  const pointsPerMetre = projection.scale / EARTH_RADIUS_M;
  const centre: { x: number; y: number; half: number }[] = [];
  line.forEach(([lng, lat], index) => {
    const point = project(projection, lng, lat);
    if (point) centre.push({ ...point, half: Math.max(3.4, (widths[index] * pointsPerMetre) / 2) });
  });
  if (centre.length < 2) return null;

  // Each side of the channel, curved through the surveyed points.
  const left: { x: number; y: number }[] = [];
  const right: { x: number; y: number }[] = [];
  centre.forEach((point, index) => {
    const before = centre[Math.max(0, index - 1)];
    const after = centre[Math.min(centre.length - 1, index + 1)];
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const nx = -(after.y - before.y) / length;
    const ny = (after.x - before.x) / length;
    left.push({ x: point.x - nx * point.half, y: point.y - ny * point.half });
    right.push({ x: point.x + nx * point.half, y: point.y + ny * point.half });
  });
  // Beyond the survey the river fades out within a few of its own widths: a
  // sign that it goes on, not a claim of where.
  type At = { x: number; y: number };
  const at = (point: At) => `${r1(point.x)} ${r1(point.y)}`;
  const fadeOut = (before: At, end: At & { half: number }, a: At, b: At): SceneRiverEnd => {
    const length = Math.hypot(end.x - before.x, end.y - before.y) || 1;
    const dx = (end.x - before.x) / length;
    const dy = (end.y - before.y) / length;
    const on = (point: At, by: number) => ({ x: point.x + dx * by, y: point.y + dy * by });
    const reach = end.half * 9;
    // Begun just under the band, so that no seam shows between them.
    const [a0, b0] = [on(a, -0.5), on(b, -0.5)];
    const [a1, b1] = [on(a, reach), on(b, reach)];
    return {
      water: `M${at(a0)}L${at(a1)}L${at(b1)}L${at(b0)}Z`,
      banks: `M${at(a)}L${at(a1)}M${at(b)}L${at(b1)}`,
      from: { x: end.x, y: end.y },
      to: on(end, reach),
    };
  };
  const last = centre.length - 1;
  const back = [...right].reverse();
  return {
    band: `M${at(left[0])}${curveThrough(left)}L${at(back[0])}${curveThrough(back)}Z`,
    banks: `M${at(left[0])}${curveThrough(left)}M${at(back[0])}${curveThrough(back)}`,
    line: `M${at(centre[0])}${curveThrough(centre)}`,
    ends: [
      fadeOut(centre[1], centre[0], left[0], right[0]),
      fadeOut(centre[last - 1], centre[last], left[last], right[last]),
    ],
  };
}

function gridPaths(projection: Projection, box: Box) {
  // Squares a comfortable thumb-width across, in round metres, like a walker's map.
  const step = scaleBar(metresPerPoint(projection), 64).metric.length;
  let fine = '';
  let bold = '';
  const first = (from: number, origin: number) => Math.ceil((from - origin) / step);
  for (let n = first(box.x0, projection.tx); projection.tx + n * step <= box.x1; n++) {
    const line = `M${r1(projection.tx + n * step)} ${box.y0}V${box.y1}`;
    if (n % 5 === 0) bold += line;
    else fine += line;
  }
  for (let n = first(box.y0, projection.ty); projection.ty + n * step <= box.y1; n++) {
    const line = `M${box.x0} ${r1(projection.ty + n * step)}H${box.x1}`;
    if (n % 5 === 0) bold += line;
    else fine += line;
  }
  return { fine, bold };
}

function boxOfNodes(nodes: readonly SceneNode[], size: Size): Box {
  if (nodes.length === 0) return { x0: 0, y0: 0, x1: size.width, y1: size.height };
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const node of nodes) {
    x0 = Math.min(x0, node.x);
    x1 = Math.max(x1, node.x);
    y0 = Math.min(y0, node.y);
    y1 = Math.max(y1, node.y);
  }
  return { x0, y0, x1, y1 };
}

function placeNodes(model: MapModel, projection: Projection): SceneNode[] {
  const nodes: SceneNode[] = [];
  for (const { item, at } of model.places) {
    const point = project(projection, at[0], at[1]);
    if (point) nodes.push({ id: item.id, x: point.x, y: point.y, item });
  }
  return nodes;
}

/** Whether a list's flat map is the whole world (and so needs the small shapes). */
export function isWorldScene(model: MapModel): boolean {
  return model.kind === 'regions' || model.worldwide;
}

/**
 * Lay a list out on a sheet. `margin` is the part of the screen covered by
 * the title, the key and the buttons, which the places are kept clear of.
 * `world` may be null for a town, which draws its own ground.
 */
export function buildScene(
  model: MapModel,
  world: World | null,
  size: Size,
  margin: Padding,
  /** Where the buttons down the side end: a small world sheet sits below them if it can. */
  clearTop = 0,
): Scene | null {
  if (isWorldScene(model)) {
    if (!world) return null;
    const edge = { top: margin.top, bottom: margin.bottom, left: 10, right: 10 };
    const projection = fitWorld(size, edge);
    const content = sheetExtent(projection);
    const limits: ViewLimits = { minK: 1, maxK: 14, content, width: size.width, height: size.height, edge, clearTop };
    const outlines = worldOutlines(world, projection);

    const regions = new Map<string, SceneRegion>();
    let unlisted = '';
    for (const shape of world.shapes) {
      const d = outlines.shapes.get(shape.key);
      if (!d) continue;
      const item = shape.iso2 ? model.regions.get(shape.iso2) : undefined;
      if (!item || !shape.iso2) {
        unlisted += d;
        continue;
      }
      const known = regions.get(shape.iso2);
      if (known) known.d += d;
      else {
        const capital =
          typeof item.lng === 'number' && typeof item.lat === 'number' ? project(projection, item.lng, item.lat) : null;
        const empty = { x0: 0, y0: 0, x1: 0, y1: 0 };
        regions.set(shape.iso2, { d, x: capital?.x ?? projection.tx, y: capital?.y ?? projection.ty, item, box: empty, main: empty });
      }
    }
    for (const region of regions.values()) {
      const boxes = boxesOfPath(region.d);
      if (!boxes) continue;
      region.box = boxes.box;
      region.main = boxes.main;
      // A capital that is not given is put in the middle of the mainland.
      if (typeof region.item.lng !== 'number' || typeof region.item.lat !== 'number') {
        region.x = (boxes.main.x0 + boxes.main.x1) / 2;
        region.y = (boxes.main.y0 + boxes.main.y1) / 2;
      }
    }

    const whole = clampView({ k: 1, tx: 0, ty: 0 }, limits);
    // A portrait phone shows the whole world as a thin strip. Open closer, on
    // Europe and Africa, with the rest a drag away (unless it is hardly closer).
    const innerH = size.height - margin.top - margin.bottom;
    const sheetH = content.y1 - content.y0;
    const k = Math.min(2.6, Math.max(1, (innerH * 0.56) / sheetH));
    const middle = project(projection, 12, 24) ?? { x: projection.tx, y: projection.ty };
    const home = k > 1.2 ? frameBox({ x0: middle.x, y0: middle.y, x1: middle.x, y1: middle.y }, limits, margin, k) : whole;

    return {
      kind: 'world',
      size,
      projection,
      limits,
      home,
      whole,
      frame: null,
      outlines,
      nodes: placeNodes(model, projection),
      regions,
      unlisted,
      rivers: [],
      districts: [],
      grid: null,
      metresPerPoint: metresPerPoint(projection),
    };
  }

  if (!model.town && !world) return null;
  const pad = 38;
  const projection = fitPlaces(
    model.places.map((place) => place.at),
    size,
    {
      padding: { top: margin.top + pad + 8, bottom: margin.bottom + pad, left: margin.left + pad, right: margin.right + pad },
      minSpanKm: model.town ? 2.5 : 40,
    },
  );
  const frame: Box = {
    x0: Math.round(-0.8 * size.width),
    y0: Math.round(-0.8 * size.height),
    x1: Math.round(1.8 * size.width),
    y1: Math.round(1.8 * size.height),
  };
  const nodes = placeNodes(model, projection);
  const around = boxOfNodes(nodes, size);
  const limits: ViewLimits = {
    minK: 0.6,
    maxK: model.town ? 7 : 12,
    content: {
      x0: Math.max(frame.x0, around.x0 - 30),
      y0: Math.max(frame.y0, around.y0 - 30),
      x1: Math.min(frame.x1, around.x1 + 30),
      y1: Math.min(frame.y1, around.y1 + 30),
    },
    width: size.width,
    height: size.height,
  };
  const home: View = { k: 1, tx: 0, ty: 0 };

  const rivers: Scene['rivers'] = [];
  const districts: Scene['districts'] = [];
  if (model.town) {
    const covered = geoBoundsOfBox(projection, frame);
    for (const river of covered ? riversWithin(covered) : []) {
      const paths = riverPaths(river.line, river.widths, projection);
      if (paths) rivers.push({ name: river.name, ...paths });
    }
    // Quarters of the town, lettered where their places gather.
    const quarters = new Map<string, SceneNode[]>();
    for (const node of nodes) {
      const quarter = node.item.group?.trim();
      if (quarter) quarters.set(quarter, [...(quarters.get(quarter) ?? []), node]);
    }
    if (quarters.size > 1 && nodes.length > 0) {
      const midX = nodes.reduce((sum, node) => sum + node.x, 0) / nodes.length;
      const midY = nodes.reduce((sum, node) => sum + node.y, 0) / nodes.length;
      for (const [name, members] of quarters) {
        if (members.length < 2) continue;
        const x = members.reduce((sum, node) => sum + node.x, 0) / members.length;
        const y = members.reduce((sum, node) => sum + node.y, 0) / members.length;
        // Lettered beyond its places, on the side away from the middle of town,
        // so the name is not under the pins it names.
        const away = Math.hypot(x - midX, y - midY);
        const far = Math.max(...members.map((node) => Math.hypot(node.x - x, node.y - y))) + 34;
        districts.push(
          away < 24 ? { name, x, y: y - far } : { name, x: x + ((x - midX) / away) * far, y: y + ((y - midY) / away) * far },
        );
      }
    }
  }

  return {
    kind: model.town ? 'town' : 'local',
    size,
    projection,
    limits,
    home,
    whole: home,
    frame,
    outlines: model.town || !world ? null : localOutlines(world, projection, frame),
    nodes,
    regions: new Map(),
    unlisted: '',
    rivers,
    districts,
    grid: model.town ? gridPaths(projection, frame) : null,
    metresPerPoint: metresPerPoint(projection),
  };
}

export { boxesOfPath };

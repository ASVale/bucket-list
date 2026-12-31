import { geoPath } from 'd3-geo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { ItemView } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { useCamera } from '@/maps/canvas/useCamera';
import { loadWaters, type WaterShapes } from '@/maps/data/waters/loadWaters';
import { recentred } from '@/maps/fullMap';
import { fitWorld, project, sheetExtent, unproject, type Size } from '@/maps/geo/projections';
import { clampView, frameBox, toMap, type Box, type View, type ViewLimits } from '@/maps/geo/view';
import { d3Projection, shapeAt, warmWorldOutlines, worldOutlines } from '@/maps/world/shapes';
import { useWorld } from '@/maps/world/useWorld';

import { waterColour } from './chart/colour';
import { isInland, KNOWN, laidFor, layWaters, sheetKey, waterAt, type Floor, type Laid } from './chart/lay';
import type { NameState, NameWant } from './chart/names';
import type { Ground, Marker, Spot, WetGroup } from './chart/WaterChart';
import type { Edges, Layout } from './metrics';

/** How far apart, on the screen, two markers must be for each to stand alone. */
const ALONE = 34;
/** How much of the world stays across the room round a water with no outline, in kilometres at the equator. */
const NEAR_KM = 130;
/** A water narrower than this on the screen is given a marker to be seen and pressed by. */
const SPECK = 15;
/** Markers nearer each other than this on the screen are one mark until the chart is brought closer. */
const CROWD = 13;
/** The zoom from which the coarse coasts of the world will not do. */
const FINE_FROM = 2.4;
const UNIT: View = { k: 1, tx: 0, ty: 0 };
const NOWHERE: ViewLimits = { minK: 1, maxK: 1, content: { x0: 0, y0: 0, x1: 1, y1: 1 }, width: 1, height: 1 };
const NONE: string[] = [];
const NO_FLOORS: Floor[] = [];
const NO_MARGIN: Edges = { top: 0, right: 0, bottom: 0, left: 0 };

/** Where a thing is on the sheet. */
export interface Place {
  x: number;
  y: number;
  /** Its outline and the box it takes up, where it has one. */
  d?: string;
  box?: Box;
  inland: boolean;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const sizeOn = (box: Box | undefined, zoom: number) => (box ? Math.max(box.x1 - box.x0, box.y1 - box.y0) * zoom : 0);

/**
 * The chart behind the form: the waters fetched and laid out for this room,
 * each thing on the list given its place, and a camera over it all. `cover`
 * is how much of the foot of the room is under the drawer or a card just now.
 * The sheet is laid out for `layout` and stays as it is; `now` is what lies
 * over it, which is less on the full map.
 */
export function useChart(input: {
  items: ItemView[];
  nextId: string | null;
  selectedId: string | null;
  floodingId: string | null;
  layout: Layout;
  now: Layout;
  size: Size | null;
  cover: number;
  reduced: boolean;
  say(item: ItemView): string;
}) {
  const { items, nextId, selectedId, floodingId, layout, now, size, cover, reduced, say } = input;
  const { margin } = layout;
  const over = now.margin;
  const [attempt, setAttempt] = useState(0);

  // ── Fetching: nothing until there is a room to lay it out in ──────────────
  const [waters, setWaters] = useState<{ attempt: number; shapes: WaterShapes | null } | null>(null);
  const wanted = !!size;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    loadWaters().then(
      (shapes) => live && setWaters({ attempt, shapes }),
      () => live && setWaters({ attempt, shapes: null }),
    );
    return () => {
      live = false;
    };
  }, [wanted, attempt]);
  const shapes = waters?.attempt === attempt ? waters.shapes : null;
  const failed = waters?.attempt === attempt && waters.shapes === null;

  const [fine, setFine] = useState(false);
  const coarse = useWorld(size ? '110m' : null, attempt);
  const finer = useWorld(fine && size ? '50m' : null, attempt);

  // ── The sheet ─────────────────────────────────────────────────────────────
  const projection = useMemo(() => (size ? fitWorld(size, { ...NO_MARGIN, left: margin.left, right: margin.right }) : null), [size, margin.left, margin.right]);
  const key = projection ? sheetKey(projection) : '';
  const [fineReady, setFineReady] = useState<string | null>(null);
  const fineWorld = finer.world;
  useEffect(() => {
    if (!fineWorld || !projection || fineReady === key) return;
    let live = true;
    void warmWorldOutlines(fineWorld, projection, () => live).then(() => live && setFineReady(key));
    return () => {
      live = false;
    };
    // The sheet is named by its key: a new object for the same sheet is not a new sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fineWorld, key]);
  const world = fineWorld && fineReady === key ? fineWorld : coarse.world;
  const ground = useMemo<Ground | null>(() => {
    if (!world || !projection) return null;
    const { land, sphere, graticule } = worldOutlines(world, projection);
    return { land, sphere, graticule };
  }, [world, projection]);

  const [laidState, setLaid] = useState<Laid | null>(null);
  useEffect(() => {
    if (!shapes || !projection) return;
    let live = true;
    void layWaters(shapes, projection, () => live).then((made) => live && made && setLaid(made));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapes, key]);
  const laid = laidState?.key === key ? laidState : projection ? (laidFor(projection) ?? null) : null;

  // ── Where everything is ───────────────────────────────────────────────────
  const places = useMemo(() => {
    const found = new Map<string, Place>();
    if (!projection) return found;
    for (const item of items) {
      const shape = laid?.byId.get(item.id);
      if (shape && shape.d) {
        found.set(item.id, { x: shape.x, y: shape.y, d: shape.d, box: shape.box, inland: shape.inland });
        continue;
      }
      // A water of the world's map whose outline has not come yet stands at its name; one typed in, where it was put.
      const known = KNOWN.get(item.id);
      const at = known ? project(projection, known.label[0], known.label[1]) : item.lat !== undefined && item.lng !== undefined ? project(projection, item.lng, item.lat) : null;
      if (at) found.set(item.id, { x: at.x, y: at.y, inland: known ? isInland(known.kind) : true });
    }
    return found;
  }, [items, laid, projection]);
  const offMap = useMemo(() => items.filter((item) => !places.has(item.id)).length, [items, places]);

  // ── The camera ────────────────────────────────────────────────────────────
  const limits = useMemo<ViewLimits>(() => {
    if (!projection || !size) return NOWHERE;
    // As near as a few miles across the screen: two ponds in the same town can be told apart.
    const maxK = Math.max(60, Math.round((320 * 393) / Math.max(280, size.width - margin.left - margin.right)));
    return {
      minK: 1,
      maxK,
      content: sheetExtent(projection),
      width: size.width,
      height: size.height,
      edge: { top: over.top, right: over.right + 6, bottom: cover, left: over.left + 6 },
    };
  }, [projection, size, margin.left, margin.right, over, cover]);

  // Where it opens is settled once for a room, from the list as it was then.
  const room = projection && size ? `${key}:${size.width}x${size.height}` : null;
  const [opened, setOpened] = useState<{ room: string; home: View } | null>(null);
  let home = opened && opened.room === room ? opened.home : UNIT;
  if (projection && size && room && opened?.room !== room) {
    const content = sheetExtent(projection);
    const start: ViewLimits = { ...limits, edge: { top: margin.top, right: margin.right + 6, bottom: margin.bottom, left: margin.left + 6 } };
    const innerH = Math.max(1, size.height - margin.top - margin.bottom);
    // Tall enough to fill the room between the title and the water, and over wherever most of what is done is.
    const k = Math.min(3.2, Math.max(1, (innerH / (content.y1 - content.y0)) * 0.98));
    const xs: number[] = [];
    for (const item of items) {
      const place = item.status === 'done' ? places.get(item.id) : undefined;
      if (place) xs.push(place.x);
    }
    const x = xs.length > 0 ? median(xs) : (content.x0 + content.x1) / 2;
    const y = (content.y0 + content.y1) / 2;
    home = frameBox({ x0: x, y0: y, x1: x, y1: y }, start, { ...margin }, k);
    setOpened({ room, home });
  }
  const camera = useCamera(limits, home, reduced);
  // The list goes, or comes back: what was in the middle of the chart stays there. It grows to
  // fill the page, and is as it was again unless it was moved in or out meanwhile.
  const covered = useRef<Edges | null>(null);
  const grew = useRef<{ from: number; to: number } | null>(null);
  const turned = useRef(now);
  useEffect(() => {
    const clear: Edges = { ...over, bottom: cover };
    const before = covered.current;
    covered.current = clear;
    if (turned.current.full === now.full) return;
    turned.current = now;
    if (!before || !projection) return;
    const view = camera.current();
    let { k } = view;
    if (now.full) {
      const { y0, y1 } = limits.content;
      k = Math.max(k, Math.min(5, ((limits.height - clear.top - clear.bottom) / (y1 - y0)) * 0.98));
      grew.current = { from: view.k, to: k };
    } else if (grew.current && Math.abs(grew.current.to - k) < 0.02) k = grew.current.from;
    // After the camera has made up its own mind about its new limits.
    const frame = requestAnimationFrame(() => camera.flyTo(recentred(view, before, clear, limits, k), reduced ? 0 : 420));
    return () => cancelAnimationFrame(frame);
  }, [camera, cover, limits, now, over, projection, reduced]);
  if (!fine && projection && camera.settled.k >= Math.max(FINE_FROM, home.k * 1.5)) setFine(true);
  // Markers and names are settled for the zoom the chart last came to rest at: nothing is reckoned in mid-flight.
  const zoom = camera.settled.k;

  // ── What the chart draws ──────────────────────────────────────────────────
  const stateOf = useCallback(
    (item: ItemView): NameState => (item.status === 'done' ? 'swum' : item.id === nextId ? 'next' : item.shortlisted ? 'short' : 'dry'),
    [nextId],
  );

  const drawn = useMemo(() => {
    const byColour = new Map<string, WetGroup>();
    let wetLakes = '';
    let shortSeas = '';
    let shortLakes = '';
    for (const item of items) {
      const place = places.get(item.id);
      if (!place?.d || item.id === floodingId) continue;
      if (item.status === 'done') {
        const colour = waterColour(item);
        const name = `${colour}${place.inland ? 'i' : 's'}`;
        const group = byColour.get(name);
        if (group) group.d += place.d;
        else byColour.set(name, { colour, d: place.d, inland: place.inland });
        if (place.inland) wetLakes += place.d;
      } else if (item.shortlisted || item.id === nextId) {
        if (place.inland) shortLakes += place.d;
        else shortSeas += place.d;
      }
    }
    return { wet: [...byColour.values()], wetLakes, shortSeas, shortLakes };
  }, [items, places, floodingId, nextId]);

  // Where a swum sea stops at open water with a dry one beyond: the lines its tide runs out along.
  const swumSeas = useMemo(() => {
    const ids: string[] = [];
    for (const item of items) {
      if (item.status === 'done' && item.id !== floodingId && places.get(item.id)?.d && !places.get(item.id)?.inland) ids.push(item.id);
    }
    return ids.sort().join('|');
  }, [items, places, floodingId]);
  const tides = useMemo(() => {
    if (!shapes || !projection || !swumSeas) return '';
    return geoPath(d3Projection(projection)).digits(2)(shapes.between(new Set(swumSeas.split('|')))) ?? '';
    // The sheet is named by its key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shapes, key, swumSeas]);

  const onLand = useCallback(
    (x: number, y: number) => {
      if (!projection || !world) return true;
      const where = unproject(projection, x, y);
      return !!where && !!shapeAt(world, where);
    },
    [projection, world],
  );

  const markers = useMemo(() => {
    const out: Marker[] = [];
    for (const item of items) {
      const place = places.get(item.id);
      if (!place || item.id === floodingId) continue;
      const state = stateOf(item);
      const chosen = item.id === selectedId;
      // A swum sea shows as its own water down to a few points across; a lake that small is lost in the land.
      const small = sizeOn(place.box, zoom) < (state === 'swum' && !place.inland ? SPECK / 2 : SPECK);
      // A water with no outline always has its marker. One with an outline has one while that is a speck and
      // there is something to say of it; a water waiting to be swum flies its buoy whatever its size.
      const wanted = !place.d ? true : state === 'short' || state === 'next' ? true : small && (state === 'swum' || chosen);
      if (wanted) out.push({ id: item.id, x: place.x, y: place.y, state, colour: waterColour(item), selected: chosen });
    }
    // What is chosen first, then what is next, then what has been swum (the chart is about that), then the
    // shortlist, then bare hollows. From far off a town's worth of ponds is one mark: whichever of them says most.
    const rank = (marker: Marker) => (marker.selected ? 4 : marker.state === 'next' ? 3 : marker.state === 'swum' ? 2 : marker.state === 'short' ? 1 : 0);
    out.sort((a, b) => rank(b) - rank(a));
    const apart = CROWD / zoom;
    const kept: Marker[] = [];
    for (const marker of out) {
      if (marker.selected || !kept.some((other) => Math.abs(other.x - marker.x) < apart && Math.abs(other.y - marker.y) < apart)) kept.push(marker);
    }
    // Drawn the other way about: the one that matters most on top.
    return kept.reverse();
  }, [items, places, floodingId, stateOf, selectedId, zoom]);

  const names = useMemo(() => {
    const out: NameWant[] = [];
    for (const item of items) {
      const place = places.get(item.id);
      if (!place) continue;
      out.push({
        id: item.id,
        title: item.title,
        kind: String(item.facts?.kind ?? ''),
        x: place.x,
        y: place.y,
        box: place.box ?? { x0: place.x, y0: place.y, x1: place.x, y1: place.y },
        inland: place.inland,
        speck: !place.d,
        state: item.id === floodingId ? 'dry' : stateOf(item),
        date: item.status === 'done' ? dayMonthYear(item.doneAt).toUpperCase() : undefined,
        area: typeof item.facts?.areaKm2 === 'number' ? item.facts.areaKm2 : 0,
        selected: item.id === selectedId,
      });
    }
    return out;
  }, [items, places, floodingId, stateOf, selectedId]);

  const selectedPlace = selectedId ? places.get(selectedId) : undefined;
  const selectedItem = selectedId ? items.find((item) => item.id === selectedId) : undefined;
  const selected = useMemo(
    () => (selectedPlace?.d && selectedId !== floodingId ? { d: selectedPlace.d, inland: selectedPlace.inland, swum: selectedItem?.status === 'done' } : null),
    [selectedPlace, selectedId, floodingId, selectedItem?.status],
  );

  // What a screen reader finds: the marked things on the screen where the map last came to rest.
  const { settled } = camera;
  const spoken = useMemo(() => {
    const out: Spot[] = [];
    if (!size) return out;
    for (const item of items) {
      if (out.length >= 40) break;
      const place = places.get(item.id);
      if (!place) continue;
      const marked = item.status === 'done' || item.shortlisted || item.id === selectedId || !place.d || sizeOn(place.box, settled.k) > 60;
      if (!marked) continue;
      const x = place.x * settled.k + settled.tx;
      const y = place.y * settled.k + settled.ty;
      if (x > 0 && x < size.width && y > over.top && y < size.height - cover) out.push({ id: item.id, x, y, label: say(item) });
    }
    return out;
  }, [items, places, settled, size, selectedId, over.top, cover, say]);

  // ── Finding and showing ───────────────────────────────────────────────────
  const itemIds = useMemo(() => new Set(items.map((item) => item.id)), [items]);
  const current = camera.current;
  /** The thing under a point of the screen: a marker a fingertip away, or the water the point is in. */
  const hit = useCallback(
    (sx: number, sy: number): string | null => {
      if (!projection) return null;
      const view = current();
      const at = toMap(view, sx, sy);
      let near: string | null = null;
      let least = 24 / view.k;
      for (const [id, place] of places) {
        // Only what is a marker, or would be one: something too small to put a finger in.
        if (place.d && sizeOn(place.box, view.k) >= 26) continue;
        const distance = Math.hypot(place.x - at.x, place.y - at.y);
        if (distance < least) {
          least = distance;
          near = id;
        }
      }
      if (near) return near;
      const where = unproject(projection, at.x, at.y);
      if (!where || !shapes) return null;
      const lake = waterAt(shapes, where, true);
      if (lake) return itemIds.has(lake.id) ? lake.id : null;
      if (world && shapeAt(world, where)) return null;
      const sea = waterAt(shapes, where, false);
      return sea && itemIds.has(sea.id) ? sea.id : null;
    },
    [current, itemIds, places, projection, shapes, world],
  );
  /** Where on the sheet, and on the earth, a point of the screen is. */
  const locate = useCallback(
    (sx: number, sy: number, view?: View) => {
      if (!projection) return null;
      // While drawing, the view the chart last came to rest in is given; a press asks for where it is now.
      const at = toMap(view ?? current(), sx, sy);
      const where = unproject(projection, at.x, at.y);
      return where ? { x: at.x, y: at.y, lng: where[0], lat: where[1] } : null;
    },
    [current, projection],
  );

  const clearOf = useCallback(
    (bottom: number): Edges => ({ top: over.top + 18, right: over.right + 56, bottom: bottom + 26, left: over.left + 22 }),
    [over],
  );

  /** Bring a thing into the clear part of the room. False if it has nowhere to be shown. */
  const show = useCallback(
    (id: string, ms: number, bottom = cover): boolean => {
      const place = places.get(id);
      if (!place || !projection) return false;
      const clear = clearOf(bottom);
      const within: ViewLimits = limits.edge ? { ...limits, edge: { ...limits.edge, bottom } } : limits;
      const sheetWidth = limits.content.x1 - limits.content.x0;
      const { box } = place;
      const span = box ? Math.max(box.x1 - box.x0, box.y1 - box.y0) : 0;
      if (box && span >= 1.2) {
        // A water with room in it is framed whole; an ocean is only brought to the middle.
        if (box.x1 - box.x0 < sheetWidth * 0.34) camera.flyTo(frameBox(box, within, clear, limits.maxK), ms);
        else camera.flyTo(frameBox({ x0: place.x, y0: place.y, x1: place.x, y1: place.y }, within, clear, Math.max(within.minK, 2.2)), ms);
        return true;
      }
      // A speck is flown to until it stands on its own, clear of the nearest other one, so that it can be pressed.
      let nearest = Infinity;
      for (const [other, there] of places) {
        if (other === id || (there.box && Math.max(there.box.x1 - there.box.x0, there.box.y1 - there.box.y0) >= 1.2)) continue;
        nearest = Math.min(nearest, Math.hypot(there.x - place.x, there.y - place.y));
      }
      const alone = nearest > 0 && Number.isFinite(nearest) ? ALONE / nearest : 9;
      const filled = span > 0 ? 46 / span : 9;
      // One with no outline is only a marker: it is not gone in on so far that the coast is lost and
      // the marker floats on bare stone (about a hundred miles of the world stays across the room).
      const coast = box ? Infinity : ((limits.width - clear.left - clear.right) * 40075) / (NEAR_KM * sheetWidth);
      const k = Math.min(limits.maxK, coast, Math.max(9, alone, Math.min(filled, limits.maxK)));
      camera.flyTo(frameBox({ x0: place.x, y0: place.y, x1: place.x, y1: place.y }, within, clear, k), ms);
      return true;
    },
    [camera, clearOf, cover, limits, places, projection],
  );

  /** Frame several things at once: a part of the world. */
  const showAll = useCallback(
    (ids: readonly string[], ms: number) => {
      let box: Box | null = null;
      const xs: number[] = [];
      for (const id of ids) {
        const place = places.get(id);
        if (place) xs.push(place.x);
      }
      if (xs.length === 0) return;
      // Round the middle of them: one stray on the far side of the date line must not pull the frame across the world.
      const middle = median(xs);
      const reach = (limits.content.x1 - limits.content.x0) * 0.3;
      for (const id of ids) {
        const place = places.get(id);
        if (!place || Math.abs(place.x - middle) > reach) continue;
        box = box
          ? { x0: Math.min(box.x0, place.x), y0: Math.min(box.y0, place.y), x1: Math.max(box.x1, place.x), y1: Math.max(box.y1, place.y) }
          : { x0: place.x, y0: place.y, x1: place.x, y1: place.y };
      }
      if (box) camera.flyTo(frameBox(box, limits, clearOf(cover), 14), ms);
    },
    [camera, clearOf, cover, limits, places],
  );

  const fit = useCallback(() => {
    if (projection) camera.flyTo(clampView({ k: limits.minK, tx: 0, ty: 0 }, limits), 600);
  }, [camera, limits, projection]);

  return {
    status: failed || coarse.status === 'failed' ? ('failed' as const) : ground && size ? ('ready' as const) : ('loading' as const),
    /** The outlines of the waters are still on their way: the land is up, the list works, the names will follow. */
    filling: !laid,
    ground,
    limits: laid?.limits ?? NONE,
    lakes: laid?.lakes ?? NONE,
    floors: laid?.floors ?? NO_FLOORS,
    tides,
    onLand,
    camera,
    places,
    offMap,
    ...drawn,
    markers,
    names,
    selected,
    spoken,
    hit,
    locate,
    show,
    showAll,
    fit,
    /** The middle of what a card or the drawer leaves clear. */
    middle: useCallback(
      (bottom: number) => {
        const clear = clearOf(bottom);
        return { x: (clear.left + layout.width - clear.right) / 2, y: (clear.top + layout.height - clear.bottom) / 2 };
      },
      [clearOf, layout.width, layout.height],
    ),
    retry: useCallback(() => setAttempt((count) => count + 1), []),
  };
}

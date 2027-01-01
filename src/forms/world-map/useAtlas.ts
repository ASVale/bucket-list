import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Collection, ItemView } from '@/core';
import { useCamera } from '@/maps/canvas/useCamera';
import { recentred } from '@/maps/fullMap';
import { labelSpot } from '@/maps/geo/label';
import type { Size } from '@/maps/geo/projections';
import { clampView, frameBox, type Box, type View, type ViewLimits } from '@/maps/geo/view';
import { buildModel } from '@/maps/model';
import { buildScene, isWorldScene, type Scene } from '@/maps/scene';
import type { World } from '@/maps/world/loadWorld';
import { warmWorldOutlines, worldOutlines } from '@/maps/world/shapes';
import { useWorld } from '@/maps/world/useWorld';

import type { Edges, Layout } from './metrics';
import { mostOf } from './most';

/** How close the whole world may be brought. */
const CLOSEST = 40;
/** How far apart, on the screen, two markers must be for each to stand alone. */
const ALONE = 34;
/** The zoom from which the coarse shapes of the world will not do. */
const FINE_FROM = 2.6;
const UNIT: View = { k: 1, tx: 0, ty: 0 };
const NOWHERE: ViewLimits = { minK: 1, maxK: 1, content: { x0: 0, y0: 0, x1: 1, y1: 1 }, width: 1, height: 1 };

interface Spot {
  x: number;
  y: number;
  /** The mainland, for a country with a shape. */
  box?: Box;
}

/** The middle one of some numbers. */
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/**
 * The view a sheet of the whole world opens on: tall enough to fill the room
 * between the title and the drawer, and over wherever most of what is done is,
 * with the rest a drag away.
 */
export function openingView(scene: Scene, limits: ViewLimits, clear: Edges, focusX: number | null, most = 3): View {
  const { content } = limits;
  const innerH = Math.max(1, limits.height - clear.top - clear.bottom);
  const k = Math.min(most, Math.max(1, (innerH / (content.y1 - content.y0)) * 0.96));
  const x = focusX ?? (content.x0 + content.x1) / 2;
  const y = (content.y0 + content.y1) / 2;
  return frameBox({ x0: x, y0: y, x1: x, y1: y }, limits, clear, k);
}

/**
 * The poster's map: the list read as places, laid out on a sheet for this
 * room, and a camera over it. `cover` is how much of the bottom of the room is
 * under the drawer or a card just now. The sheet is laid out for `layout` and
 * stays as it is; `now` is what lies over it, which is less on the full map.
 */
export function useAtlas(input: { collection: Collection; items: ItemView[]; layout: Layout; now: Layout; size: Size | null; cover: number; reduced: boolean }) {
  const { collection, items, layout, now, size, cover, reduced } = input;
  const [attempt, setAttempt] = useState(0);
  const model = useMemo(() => {
    const read = buildModel(collection, items);
    // A list of nothing that has a place still hangs the poster: it is the room's furniture.
    return read.kind === 'none' ? { ...read, worldwide: true } : read;
  }, [collection, items]);
  const worldwide = isWorldScene(model);
  // Nothing is fetched until there is a room to lay it out in. The whole world
  // opens on its coarse shapes, which are a fifth of the weight; the fine ones
  // are sent for the first time the map comes to rest close in, where the
  // coarse coasts show their corners, and take over when they arrive.
  const [fine, setFine] = useState(false);
  const coarse = useWorld(!size || model.town ? null : worldwide ? '110m' : '50m', attempt);
  const finer = useWorld(fine && worldwide && size ? '50m' : null, attempt);
  // Which fine world has been laid out on which sheet, a little at a time, and is ready to show.
  const [ready, setReady] = useState<{ world: World; on: string } | null>(null);
  const world = finer.world && ready?.world === finer.world ? finer : coarse;

  const { margin, clearTop } = layout;
  const over = now.margin;
  const scene = useMemo(
    () => (size ? buildScene(model, world.world, size, margin, clearTop) : null),
    [size, model, world.world, margin, clearTop],
  );

  const limits = useMemo<ViewLimits>(() => {
    if (!scene) return NOWHERE;
    // A part of the world is kept between the title and the drawer too, and not in the middle of what they cover.
    if (!scene.limits.edge) return { ...scene.limits, edge: { top: over.top + 20, right: over.right + 8, bottom: cover + 20, left: over.left + 8 } };
    // Close enough, on the whole world, to tell two neighbouring islands of the Caribbean apart.
    const maxK = scene.kind === 'world' ? Math.max(scene.limits.maxK, CLOSEST) : scene.limits.maxK;
    return { ...scene.limits, maxK, edge: { top: over.top, right: over.right + 8, bottom: cover, left: over.left + 8 } };
  }, [scene, over, cover]);

  // Where it opens is settled once for a room, from the list as it was then:
  // ticking a country must not send the map back there.
  const room = scene && size ? `${scene.kind}:${size.width}x${size.height}:${layout.kind}` : null;
  const [opened, setOpened] = useState<{ room: string; home: View } | null>(null);
  let home = opened && opened.room === room ? opened.home : UNIT;
  if (scene && room && opened?.room !== room) {
    const aired = { top: margin.top + 24, right: margin.right + 60, bottom: margin.bottom + 30, left: margin.left + 24 };
    if (scene.kind === 'world') {
      const xs: number[] = [];
      for (const region of scene.regions.values()) if (region.item.status === 'done') xs.push(region.x);
      for (const node of scene.nodes) if (node.item.status === 'done') xs.push(node.x);
      const startLimits: ViewLimits = { ...scene.limits, edge: { top: margin.top, right: margin.right + 8, bottom: margin.bottom, left: margin.left + 8 } };
      // Nearly all of them in one country, and a few a whole ocean away: it opens on the country.
      const most = mostOf([...scene.regions.values(), ...scene.nodes], 4);
      home = most ? frameBox(most, limits, aired) : openingView(scene, startLimits, margin, xs.length > 0 ? median(xs) : null);
    } else {
      const most = mostOf([...scene.regions.values(), ...scene.nodes]);
      home = most ? frameBox(most, limits, aired) : scene.home;
    }
    setOpened({ room, home });
  }
  const camera = useCamera(limits, home, reduced);
  const projection = scene?.kind === 'world' ? scene.projection : null;
  const sheetKey = projection ? JSON.stringify(projection) : '';
  const fineWorld = finer.world;
  useEffect(() => {
    if (!fineWorld || !projection || (ready?.world === fineWorld && ready.on === sheetKey)) return;
    let live = true;
    void warmWorldOutlines(fineWorld, projection, () => live)
      .then(() => {
        // Where each name will go is worked out now too, a few at a time, and remembered by its outline.
        const outlines = [...worldOutlines(fineWorld, projection).shapes.values()];
        return new Promise<void>((resolve) => {
          const turn = () => {
            const until = Date.now() + 7;
            while (live && outlines.length > 0 && Date.now() < until) labelSpot(outlines.pop() as string);
            if (live && outlines.length > 0) setTimeout(turn, 0);
            else resolve();
          };
          turn();
        });
      })
      .then(() => live && setReady({ world: fineWorld, on: sheetKey }));
    return () => {
      live = false;
    };
    // The sheet is named by its key: a new object for the same sheet is not a new sheet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fineWorld, sheetKey]);
  if (worldwide && !fine && scene && (home.k >= FINE_FROM * 2 || camera.settled.k >= Math.max(FINE_FROM, home.k * 1.9))) setFine(true);

  // The list goes, or comes back: what was in the middle of the map stays there. The whole
  // world grows to fill the page, and is as it was again unless it was moved in or out meanwhile.
  const covered = useRef<Edges | null>(null);
  const grew = useRef<{ from: number; to: number } | null>(null);
  const turned = useRef(now);
  useEffect(() => {
    const clear: Edges = { ...over, bottom: cover };
    const before = covered.current;
    covered.current = clear;
    if (turned.current.full === now.full) return;
    turned.current = now;
    if (!before || !scene) return;
    const view = camera.current();
    let { k } = view;
    if (now.full) {
      if (scene.kind === 'world') k = Math.max(k, openingView(scene, limits, clear, 0, 5).k);
      grew.current = { from: view.k, to: k };
    } else if (grew.current && Math.abs(grew.current.to - k) < 0.02) k = grew.current.from;
    // After the camera has made up its own mind about its new limits.
    const frame = requestAnimationFrame(() => camera.flyTo(recentred(view, before, clear, limits, k), reduced ? 0 : 420));
    return () => cancelAnimationFrame(frame);
  }, [camera, cover, limits, now, over, reduced, scene]);

  const spots = useMemo(() => {
    const found = new Map<string, Spot>();
    if (!scene) return found;
    for (const region of scene.regions.values()) found.set(region.item.id, { x: region.x, y: region.y, box: region.main });
    for (const node of scene.nodes) found.set(node.id, { x: node.x, y: node.y });
    return found;
  }, [scene]);

  /** What a card or the drawer leaves clear, with a little air. */
  const clearOf = useCallback(
    (bottom: number): Edges => ({ top: over.top + 16, right: over.right + 52, bottom: bottom + 22, left: over.left + 22 }),
    [over],
  );

  /** Bring a thing into the clear part of the room. False if it has nowhere to be shown. */
  const show = useCallback(
    (id: string, ms: number, bottom = cover): boolean => {
      const spot = spots.get(id);
      if (!scene || !spot) return false;
      const clear = clearOf(bottom);
      const within: ViewLimits = limits.edge ? { ...limits, edge: { ...limits.edge, bottom } } : limits;
      const { k: kept } = camera.current();
      const { box } = spot;
      const sheetWidth = limits.content.x1 - limits.content.x0;
      // Something that is only a marker is flown to until it stands on its own,
      // clear of the nearest other marker, so that it can be pressed.
      const speck = (one: { box?: Box | null }) => !one.box || Math.max(one.box.x1 - one.box.x0, one.box.y1 - one.box.y0) < 1.4;
      let apart = 7;
      if (speck(spot)) {
        let nearest = Infinity;
        for (const [other, there] of spots) if (other !== id && speck(there)) nearest = Math.min(nearest, Math.hypot(there.x - spot.x, there.y - spot.y));
        if (nearest > 0 && Number.isFinite(nearest)) apart = Math.min(limits.maxK, Math.max(7, ALONE / nearest));
      }
      if (box && box.x1 - box.x0 < sheetWidth * 0.3 && box.x1 > box.x0) {
        camera.flyTo(frameBox(box, within, clear, apart), ms);
      } else if (scene.kind === 'world' && speck(spot)) {
        camera.flyTo(frameBox({ x0: spot.x, y0: spot.y, x1: spot.x, y1: spot.y }, within, clear, apart), ms);
      } else {
        const close = box ? 2.2 : scene.kind === 'town' ? 2.4 : scene.kind === 'world' ? 5 : 2.6;
        camera.flyTo(frameBox({ x0: spot.x, y0: spot.y, x1: spot.x, y1: spot.y }, within, clear, box ? close : Math.max(kept, close)), ms);
      }
      return true;
    },
    [camera, clearOf, cover, limits, scene, spots],
  );

  /** Frame several things at once (a continent). */
  const showAll = useCallback(
    (ids: readonly string[], ms: number) => {
      if (!scene) return;
      let box: Box | null = null;
      for (const id of ids) {
        const spot = spots.get(id);
        if (!spot) continue;
        box = box
          ? { x0: Math.min(box.x0, spot.x), y0: Math.min(box.y0, spot.y), x1: Math.max(box.x1, spot.x), y1: Math.max(box.y1, spot.y) }
          : { x0: spot.x, y0: spot.y, x1: spot.x, y1: spot.y };
      }
      if (box) camera.flyTo(frameBox(box, limits, clearOf(cover), 6), ms);
    },
    [camera, clearOf, cover, limits, scene, spots],
  );

  const fit = useCallback(() => {
    if (!scene) return;
    camera.flyTo(scene.kind === 'world' ? clampView({ k: limits.minK, tx: 0, ty: 0 }, limits) : scene.whole, 600);
  }, [camera, limits, scene]);

  return {
    model,
    world,
    scene,
    camera,
    spots,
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

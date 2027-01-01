import { Canvas, Circle, DashPathEffect, Fill, Group, LinearGradient, Path, Text as SkText, vec, type SkFont, type SkPath } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View as Box } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  useLongPressGesture,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { Easing, useDerivedValue, useSharedValue, withDecay, withDelay, withTiming, type DerivedValue, type SharedValue } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { useSharedFont } from '@/forms/shared/typeface';

import { SEAS } from '../data/seas';
import type { DressWords, MapDress } from '../dress';
import { clusterLevel, clusterPoints, scaleOfLevel, type Cluster } from '../geo/cluster';
import { labelSpot, type LabelSpot } from '../geo/label';
import { project, unproject } from '../geo/projections';
import { clampView, frameBox, panRange, toMap, zoomAbout, type View } from '../geo/view';
import { passes, type Filter } from '../model';
import { clusterArt, doneColour, PIN_REACH, PIN_TOUCH, pinArt } from '../pins/art';
import { SkiaArt, skPath } from '../pins/SkiaArt';
import type { Scene, SceneNode, SceneRegion, SceneRiver, SceneRiverEnd } from '../scene';
import type { World } from '../world/loadWorld';
import { shapeAt } from '../world/shapes';
import { patternPath, rubStrokes, spaced, stripesPath } from './ground';
import type { Camera } from './useCamera';

export interface FlatMapProps {
  scene: Scene;
  world: World | null;
  dress: MapDress;
  words: DressWords;
  camera: Camera;
  filter: Filter;
  selectedId: string | null;
  nextId: string | null;
  reduced: boolean;
  /** The part of the screen covered by the title, key and card. */
  margin: { top: number; right: number; bottom: number; left: number };
  /** Goes up by one each time the picker lands on the selected place. */
  flourish: number;
  /** How long the flight there takes, so the rings wait for the landing. */
  flourishDelay: number;
  onSelect(id: string | null): void;

  // What follows is optional: a map that gives none of it is drawn as before.

  /** Laid over the map and moved with it by whoever gives them (photographs). They take no touches. */
  children?: ReactNode;
  /** Asked first when the map is tapped: true if something lying over it took the tap. */
  intercept?(x: number, y: number): boolean;
  /** A region having its covering rubbed off: how far along, 0 to 1. */
  reveal?: { id: string; progress: SharedValue<number> } | null;
  /** A long press on a place. */
  onHold?(id: string): void;
  /**
   * A region narrower than this many points on screen is given a marker to be
   * pressed by, which stands in for its shape until the map is close enough.
   */
  smallUnder?: number;
}

const NO_NODES: SceneNode[] = [];

/** Rings going out from a place the picker has just landed on. */
function Ripple(props: { x: number; y: number; color: string; k: SharedValue<number>; burst: SharedValue<number> }) {
  const { x, y, color, k, burst } = props;
  const outer = useDerivedValue(() => (16 + 54 * burst.get()) / k.get());
  const inner = useDerivedValue(() => (16 + 30 * burst.get()) / k.get());
  const width = useDerivedValue(() => 2.4 / k.get());
  const fade = useDerivedValue(() => (burst.get() <= 0 || burst.get() >= 1 ? 0 : 1 - burst.get()));
  return (
    <Group opacity={fade}>
      <Circle cx={x} cy={y} r={outer} color={color} style="stroke" strokeWidth={width} />
      <Circle cx={x} cy={y} r={inner} color={color} style="stroke" strokeWidth={width} />
    </Group>
  );
}

/** Long enough for the canvas to have drawn once. */
const OPENING_MS = 120;
/** How near two small studs may come before they are gathered into one. */
const STUD_REACH = 24;
/** How many turns the sheet takes to be painted in full when it first goes up. */
const TURNS = 3;
/** Nothing yet: what a layer holds until its turn comes. */
const NONE: never[] = [];

/** The most of a name that is written on the map itself: the list and the card have all of it. */
const NAME_MOST = 28;
function pinName(title: string, upper = false): string {
  const [first] = title.split(':');
  const cut = first.length > NAME_MOST ? `${first.slice(0, first.lastIndexOf(' ', NAME_MOST) + 1 || NAME_MOST).replace(/([\s,–-]+(of|and|the|in|its|de|du|la))*[\s,–-]+$/i, '')}…` : first;
  return upper ? cut.toUpperCase() : cut;
}

type Transform = DerivedValue<{ scale: number }[]>;

/** A line that stays the same thickness on screen however far in the map is. */
const Stroke = memo(function Stroke(props: {
  path: SkPath | null;
  width: number;
  color: string;
  k: SharedValue<number>;
  dash?: [number, number];
  /** A longer run of marks and gaps, for an edge that should look torn and not ruled. */
  dashes?: number[];
  opacity?: number;
  crisp?: DerivedValue<boolean>;
}) {
  const { path, width, color, k, dash, dashes, opacity = 1, crisp } = props;
  const strokeWidth = useDerivedValue(() => width / k.get());
  if (!path) return null;
  return (
    <Path path={path} style="stroke" strokeWidth={strokeWidth} strokeJoin="round" strokeCap="round" color={color} opacity={opacity} antiAlias={crisp ?? true}>
      {dash || dashes ? <DashPathEffect intervals={dashes ?? dash!} /> : null}
    </Path>
  );
});

/**
 * A covering coming off a region under a coin: the colour beneath shows along
 * the strokes the coin has made so far, and the coin rides the end of them.
 */
function Reveal(props: { region: SceneRegion; path: SkPath | null; colour: string; progress: SharedValue<number>; k: SharedValue<number> }) {
  const { region, path, colour, progress, k } = props;
  const strokes = useMemo(() => rubStrokes(region.box, region.item.id), [region.box, region.item.id]);
  const line = useMemo(() => skPath(strokes.d), [strokes.d]);
  const { xs, ys, along } = strokes;
  const coin = useDerivedValue(() => {
    const t = Math.min(1, Math.max(0, progress.get()));
    let i = 1;
    while (i < along.length - 1 && along[i] < t) i++;
    const span = along[i] - along[i - 1] || 1;
    const f = (t - along[i - 1]) / span;
    return [
      { translateX: xs[i - 1] + (xs[i] - xs[i - 1]) * f },
      { translateY: ys[i - 1] + (ys[i] - ys[i - 1]) * f },
      { scale: 1 / k.get() },
      { rotate: -0.3 + Math.sin(t * 40) * 0.12 },
    ];
  });
  const shown = useDerivedValue(() => (progress.get() > 0 && progress.get() < 1 ? 1 : 0));
  const milled = useMemo(() => skPath('M-12 0a12 12 0 1 0 24 0a12 12 0 1 0 -24 0Z'), []);
  const star = useMemo(() => skPath('M0 -5.5L1.6 -1.7L5.5 -1.7L2.4 0.8L3.5 4.8L0 2.5L-3.5 4.8L-2.4 0.8L-5.5 -1.7L-1.6 -1.7Z'), []);
  if (!path || !line) return null;
  return (
    <>
      <Group clip={path}>
        <Path path={line} style="stroke" strokeWidth={strokes.width} strokeCap="round" strokeJoin="round" color={colour} start={0} end={progress} />
      </Group>
      <Group transform={coin} opacity={shown}>
        <Circle cx={1.5} cy={3} r={12} color="rgba(0,0,0,0.45)" />
        <Circle cx={0} cy={0} r={12} color="#C9CED2" />
        <Circle cx={-3} cy={-3.5} r={7} color="rgba(255,255,255,0.35)" />
        {milled ? (
          <Path path={milled} style="stroke" strokeWidth={1.6} color="#7C8388">
            <DashPathEffect intervals={[1, 1.5]} />
          </Path>
        ) : null}
        <Circle cx={0} cy={0} r={8.5} style="stroke" strokeWidth={0.8} color="#8F969B" />
        {star ? <Path path={star} color="#8F969B" /> : null}
      </Group>
    </>
  );
}

const Pin = memo(function Pin(props: {
  node: SceneNode;
  dress: MapDress;
  next: boolean;
  selected: boolean;
  size: Transform;
  label: string | null;
  font: SkFont | null;
  halo: string;
}) {
  const { node, dress, next, selected, size, label, font, halo } = props;
  const art = useMemo(() => pinArt(dress, node.item, next), [dress, node.item, next]);
  const ring = useMemo(() => skPath('M-19 0a19 19 0 1 0 38 0a19 19 0 1 0 -38 0Z'), []);
  const own = dress.sheet.pinName;
  const labelX = label && font ? -font.measureText(label).width / 2 : 0;
  const drop = own?.drop ?? 29;
  return (
    <Group transform={[{ translateX: node.x }, { translateY: node.y }]}>
      <Group transform={size}>
        {selected && ring ? (
          <>
            <Path path={ring} color={dress.sheet.selected} opacity={0.16} />
            <Path path={ring} color={dress.sheet.selected} style="stroke" strokeWidth={2}>
              <DashPathEffect intervals={[5, 3.5]} />
            </Path>
          </>
        ) : null}
        <Group transform={[{ rotate: (art.tilt * Math.PI) / 180 }]}>
          <SkiaArt layers={art.layers} />
        </Group>
        {label && font ? (
          <>
            <SkText font={font} text={label} x={labelX} y={drop} color={own?.halo ?? halo} style="stroke" strokeWidth={own ? 2.4 : 3.2} strokeJoin="round" opacity={own ? 0.85 : 1} />
            <SkText font={font} text={label} x={labelX} y={drop} color={own?.ink ?? dress.town.district} />
          </>
        ) : null}
      </Group>
    </Group>
  );
});

const Pile = memo(function Pile(props: {
  cluster: Cluster;
  done: number;
  dress: MapDress;
  size: Transform;
  font: SkFont | null;
}) {
  const { cluster, done, dress, size, font } = props;
  const layers = useMemo(() => clusterArt(dress, done / cluster.ids.length), [dress, done, cluster.ids.length]);
  const count = String(cluster.ids.length);
  const width = font ? font.measureText(count).width : 0;
  return (
    <Group transform={[{ translateX: cluster.x }, { translateY: cluster.y }]}>
      <Group transform={size}>
        <SkiaArt layers={layers} />
        {font ? <SkText font={font} text={count} x={-width / 2 - (dress.cluster.small ? 0 : 0.5)} y={dress.cluster.small ? 3.7 : 4.6} color={dress.cluster.ink} /> : null}
      </Group>
    </Group>
  );
});

const usePath = (d: string | undefined | null) => useMemo(() => (d ? skPath(d) : null), [d]);
const zoomOf = scaleOfLevel;

/**
 * The drawn map, flat. Everything is laid out once in the sheet's own
 * coordinates; a pan, a pinch or a flight changes one transform on the UI
 * thread and nothing else.
 */
export function FlatMap(props: FlatMapProps) {
  const { scene, world, dress, words, camera, filter, selectedId, nextId, reduced, margin, flourish, flourishDelay, onSelect } = props;
  const { children, intercept, reveal, onHold, smallUnder = 0 } = props;
  const { k, tx, ty, limits, level } = camera;
  const { sheet, town } = dress;
  const { width, height } = scene.size;
  const isWorld = scene.kind === 'world';
  const isTown = scene.kind === 'town';

  const transform = useDerivedValue(() => [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: k.get() }]);
  const steady = useDerivedValue(() => [{ scale: 1 / k.get() }]);
  // Pins that have just come out of a pile arrive with a little bounce.
  const pop = useSharedValue(1);
  const fresh = useDerivedValue(() => [{ scale: (0.55 + 0.45 * pop.get()) / k.get() }]);
  // Smoothing the edge of a shape as big as a continent is the one costly
  // thing here, and it has to be redone at every new size. So while the map is
  // being zoomed or flown the big shapes are drawn with plain edges, and
  // smoothed again the moment it rests. (Panning keeps its smoothing.)
  //
  // The graphics card builds a separate program for plain edges the first time
  // it is asked for them, and everything waits (a fifth of a second in Chrome).
  // So the first frames are drawn plainly too, while the map is opening, and
  // not at the first touch of a zoom.
  const { moving } = camera;
  const opening = useSharedValue(true);
  useEffect(() => {
    const timer = setTimeout(() => opening.set(false), OPENING_MS);
    return () => clearTimeout(timer);
  }, [opening]);
  const crisp = useDerivedValue(() => !moving.get() && !opening.get());
  const shadowShift = useDerivedValue(() => [{ translateX: 1.2 / k.get() }, { translateY: 2 / k.get() }]);

  // Leaf catches the light where the light is: its bands stay nearly still on
  // the screen while the land is dragged under them.
  const foil = sheet.foil;
  const glint = useDerivedValue(() => [{ scale: 1 / k.get() }, { translateX: -tx.get() * 0.72 }, { translateY: -ty.get() * 0.72 }]);
  const fleckDash = useMemo(() => [0.9 / zoomOf(level), 3.4 / zoomOf(level), 2.2 / zoomOf(level), 6.1 / zoomOf(level)], [level]);

  const lettering = useSharedFont(dress.type.lettering, 10.5);
  const naming = useSharedFont(dress.type.lettering, 11.5);
  const counting = useSharedFont(dress.type.count, dress.cluster.small ? 10.5 : 13);

  // ── The ground ────────────────────────────────────────────────────────────
  const pattern = usePath(useMemo(() => patternPath(sheet.pattern, width, height), [sheet.pattern, width, height]));
  const frame = scene.frame;
  const framePath = usePath(
    frame ? `M${frame.x0} ${frame.y0}H${frame.x1}V${frame.y1}H${frame.x0}Z` : scene.outlines?.sphere,
  );
  const land = usePath(scene.outlines?.land);
  const borders = usePath(scene.outlines?.borders);
  const graticule = usePath(isWorld ? scene.outlines?.graticule : null);
  const gridFine = usePath(scene.grid?.fine);
  const gridBold = usePath(scene.grid?.bold);
  const unlisted = usePath(scene.unlisted);

  // ── Regions, gathered into one path per state ─────────────────────────────
  const inks = sheet.donePalette && sheet.donePalette.length > 0 ? sheet.donePalette : null;
  const { doneDs, soughtD, nextD, selectedD, shortD } = useMemo(() => {
    const done = (inks ?? ['']).map(() => '');
    let sought = '';
    let next = '';
    let selected = '';
    let short = '';
    for (const region of scene.regions.values()) {
      const { item } = region;
      if (item.id === selectedId) selected = region.d;
      if (item.id === nextId && filter !== 'done') next = region.d;
      else if (item.status === 'done' && filter !== 'todo') done[inks ? Math.max(0, inks.indexOf(doneColour(dress, item.id))) : 0] += region.d;
      else if (item.status !== 'done' && item.shortlisted && sheet.shortlist && filter !== 'done') short += region.d;
      else if (item.status !== 'done' && filter === 'todo') sought += region.d;
    }
    return { doneDs: done, soughtD: sought, nextD: next, selectedD: selected, shortD: short };
  }, [scene.regions, selectedId, nextId, filter, inks, dress, sheet.shortlist]);
  const donePaths = useMemo(() => doneDs.map((d) => (d ? skPath(d) : null)), [doneDs]);
  const shortPath = usePath(shortD);
  const soughtPath = usePath(soughtD);
  const nextPath = usePath(nextD);
  const selectedPath = usePath(selectedD);
  const zoom = scaleOfLevel(level);
  const stripes = usePath(
    useMemo(() => {
      if (!nextPath) return null;
      return stripesPath(nextPath.getBounds(), 5 / zoom);
    }, [nextPath, zoom]),
  );
  // Rings of water round the coast: thinner on a sheet of the whole world.
  const ringScale = isWorld ? Math.min(1, Math.max(0.36, width / 1000)) : 1;

  // ── Pins and piles ────────────────────────────────────────────────────────
  // A country that would be a speck at this size is given a marker, as the
  // ones with no shape at all are.
  const small = useMemo(() => {
    if (smallUnder <= 0) return NO_NODES;
    const out: SceneNode[] = [];
    for (const region of scene.regions.values()) {
      const { main, item } = region;
      if (Math.max(main.x1 - main.x0, main.y1 - main.y0) * zoom < smallUnder) out.push({ id: item.id, x: region.x, y: region.y, item });
    }
    return out;
  }, [scene.regions, smallUnder, zoom]);
  const nodes = useMemo(() => (small.length > 0 ? [...scene.nodes, ...small] : scene.nodes), [scene.nodes, small]);
  const studs = dress.cluster.small === true;
  const gather = useCallback(
    (scale: number) => {
      const shown = nodes.filter((node) => passes(filter, node.item) || node.id === selectedId);
      const rank = (node: SceneNode) => (node.id === selectedId ? 0 : node.id === nextId ? 1 : 2);
      const inputs = [...shown].sort((a, b) => rank(a) - rank(b));
      const alone = new Set<string>();
      if (selectedId) alone.add(selectedId);
      if (nextId) alone.add(nextId);
      // Small studs can stand closer together than pins before they have to share.
      return clusterPoints(inputs, scale, studs ? STUD_REACH : PIN_REACH, alone);
    },
    [nodes, filter, selectedId, nextId, studs],
  );
  const clusters = useMemo(() => gather(zoom), [gather, zoom]);
  // What a screen reader is told about is worked out only when the map rests.
  const restZoom = scaleOfLevel(clusterLevel(camera.settled.k));
  const restClusters = useMemo(() => gather(restZoom), [gather, restZoom]);
  const byId = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  // Pins and piles that are not there one step of zoom further out have just
  // come out of a pile (or just gathered into one): they arrive with a bounce.
  const arrivals = useMemo(() => {
    const further = new Set(gather(zoom / 2 ** (1 / 3)).map((cluster) => cluster.key));
    const arrived = new Set<string>();
    if (zoom <= scaleOfLevel(clusterLevel(limits.minK))) return arrived;
    for (const cluster of clusters) if (!further.has(cluster.key)) arrived.add(cluster.key);
    return arrived;
  }, [clusters, gather, limits.minK, zoom]);
  useEffect(() => {
    if (arrivals.size === 0 || reduced) return;
    pop.set(0);
    pop.set(withTiming(1, { duration: 260 }));
  }, [arrivals, pop, reduced]);

  const burst = useSharedValue(0);
  useEffect(() => {
    if (flourish === 0 || reduced) return;
    burst.set(0);
    burst.set(withDelay(flourishDelay, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })));
  }, [burst, flourish, flourishDelay, reduced]);
  const chosenNode = selectedId ? nodes.find((candidate) => candidate.id === selectedId) : undefined;
  const chosenRegion =
    selectedId && !chosenNode ? [...scene.regions.values()].find((region) => region.item.id === selectedId) : undefined;
  const chosen = chosenNode ?? chosenRegion ?? null;

  // A pin is named once it has room to be.
  const named = useMemo(() => {
    const names = new Set<string>();
    if (isWorld && zoom < 3) return names;
    const room = 74 / zoom;
    for (const cluster of clusters) {
      if (cluster.ids.length !== 1) continue;
      const crowded = clusters.some(
        (other) => other !== cluster && Math.abs(other.x - cluster.x) < room && Math.abs(other.y - cluster.y) < room * 0.6,
      );
      if (!crowded || cluster.ids[0] === selectedId) names.add(cluster.ids[0]);
    }
    return names;
  }, [clusters, isWorld, selectedId, zoom]);

  // ── Names on the land ─────────────────────────────────────────────────────
  // Where each would go is found once, the first time any is wanted.
  const wantNames = !!sheet.names && isWorld && zoom >= 1.5;
  const spots = useMemo(() => {
    const found = new Map<string, LabelSpot & { text: string; width: number }>();
    if (!wantNames || !naming) return found;
    for (const [iso2, region] of scene.regions) {
      const spot = labelSpot(region.d);
      if (!spot) continue;
      const text = region.item.title.toUpperCase();
      found.set(iso2, { ...spot, text, width: naming.measureText(text).width });
    }
    return found;
  }, [wantNames, naming, scene.regions]);
  const regionNames = useMemo(() => {
    const out: { key: string; text: string; x: number; y: number; half: number; done: boolean }[] = [];
    for (const [iso2, spot] of spots) {
      if (spot.width + 7 > spot.room * zoom || spot.reach * zoom < 7.5) continue;
      const item = scene.regions.get(iso2)?.item;
      if (!item || (filter !== 'all' && item.status !== filter)) continue;
      out.push({ key: iso2, text: spot.text, x: spot.x, y: spot.y, half: spot.width / 2, done: item.status === 'done' });
    }
    return out;
  }, [spots, zoom, scene.regions, filter]);

  // ── Lettering on the water ────────────────────────────────────────────────
  const seas = useMemo(() => {
    if (isTown || !lettering) return [];
    const degreesAcross = isWorld
      ? (360 * width) / ((limits.content.x1 - limits.content.x0) * zoom)
      : (width * scene.metresPerPoint) / zoom / 78000;
    const out: { text: string; x: number; y: number; half: number }[] = [];
    for (const [name, lat, lng, least, most] of SEAS) {
      if (degreesAcross < least || degreesAcross > most) continue;
      const point = project(scene.projection, lng, lat);
      if (!point) continue;
      if (frame && (point.x < frame.x0 || point.x > frame.x1 || point.y < frame.y0 || point.y > frame.y1)) continue;
      const text = spaced(name);
      const half = lettering.measureText(text).width / 2;
      // Two seas that would be lettered across each other: the first named keeps its place.
      const across = out.some((other) => Math.abs(other.x - point.x) * zoom < other.half + half + 10 && Math.abs(other.y - point.y) * zoom < 16);
      // And a sea gives way to a pin that has its name written by it.
      let pinned = false;
      for (const id of named) {
        const node = byId.get(id);
        if (node && Math.abs(node.x - point.x) * zoom < half + 64 && (point.y - node.y) * zoom > -22 && (point.y - node.y) * zoom < 44) pinned = true;
      }
      if (!across && !pinned) out.push({ text, x: point.x, y: point.y, half });
    }
    return out;
  }, [isTown, isWorld, lettering, width, limits.content, zoom, scene.metresPerPoint, scene.projection, frame, named, byId]);

  // ── Touch ─────────────────────────────────────────────────────────────────
  const { hold, rest } = camera;
  const pan = usePanGesture({
    maxPointers: 2,
    minDistance: 4,
    onActivate: () => {
      'worklet';
      hold();
    },
    onUpdate: (event) => {
      'worklet';
      const view = clampView({ k: k.get(), tx: tx.get() + event.changeX, ty: ty.get() + event.changeY }, limits);
      tx.set(view.tx);
      ty.set(view.ty);
    },
    onDeactivate: (event) => {
      'worklet';
      const zoomNow = k.get();
      const speed = Math.hypot(event.velocityX, event.velocityY);
      if (reduced || speed < 120) {
        rest();
        return;
      }
      const range = panRange(zoomNow, limits);
      tx.set(
        withDecay({
          velocity: event.velocityX,
          deceleration: 0.994,
          clamp: range.tx,
        }),
      );
      ty.set(
        withDecay(
          {
            velocity: event.velocityY,
            deceleration: 0.994,
            clamp: range.ty,
          },
          () => {
            'worklet';
            rest();
          },
        ),
      );
    },
  });

  // In a browser the two fingers are followed directly (below): the handler's
  // own pinch there waits until they have moved some 45 points apart before it
  // begins, which is most of a small pinch and feels like a map that is stuck.
  const pinch = usePinchGesture({
    enabled: Platform.OS !== 'web',
    onActivate: () => {
      'worklet';
      hold();
      moving.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      const view = zoomAbout({ k: k.get(), tx: tx.get(), ty: ty.get() }, event.scaleChange, event.focalX, event.focalY, limits);
      k.set(view.k);
      tx.set(view.tx);
      ty.set(view.ty);
    },
    onDeactivate: () => {
      'worklet';
      rest();
    },
  });

  const { flyTo, current } = camera;
  /** The pin or pile under a point of the screen, if there is one. */
  const clusterAt = useCallback(
    (x: number, y: number): Cluster | null => {
      const view = current();
      const at = toMap(view, x, y);
      let hit: Cluster | null = null;
      let nearest = (PIN_TOUCH + 2) / view.k;
      for (const cluster of clusters) {
        const distance = Math.hypot(cluster.x - at.x, cluster.y - at.y - 2 / view.k);
        if (distance < nearest) {
          nearest = distance;
          hit = cluster;
        }
      }
      return hit;
    },
    [clusters, current],
  );
  /** The region under a point of the screen: the one it is on or, failing that, one whose capital is a fingertip away. */
  const regionAt = useCallback(
    (x: number, y: number): SceneRegion | undefined => {
      if (!isWorld || !world) return undefined;
      const view = current();
      const at = toMap(view, x, y);
      const place = unproject(scene.projection, at.x, at.y);
      const shape = place ? shapeAt(world, place) : undefined;
      const on = shape?.iso2 ? scene.regions.get(shape.iso2) : undefined;
      if (on) return on;
      let near: SceneRegion | undefined;
      let least = PIN_TOUCH / view.k;
      for (const region of scene.regions.values()) {
        const distance = Math.hypot(region.x - at.x, region.y - at.y);
        if (distance < least) {
          least = distance;
          near = region;
        }
      }
      return near;
    },
    [current, isWorld, scene.projection, scene.regions, world],
  );
  const tapped = useCallback(
    (x: number, y: number) => {
      if (intercept?.(x, y)) return;
      const view = current();
      const hit = clusterAt(x, y);
      if (hit && hit.ids.length === 1) {
        onSelect(hit.ids[0]);
        return;
      }
      if (hit) {
        if (view.k >= limits.maxK * 0.97) {
          // As far in as the map goes and still on top of each other: take them in turn.
          const turn = hit.ids.indexOf(selectedId ?? '');
          onSelect(hit.ids[(turn + 1) % hit.ids.length]);
          return;
        }
        const members = hit.ids.map((id) => byId.get(id)).filter((node): node is SceneNode => !!node);
        const box = {
          x0: Math.min(...members.map((node) => node.x)),
          y0: Math.min(...members.map((node) => node.y)),
          x1: Math.max(...members.map((node) => node.x)),
          y1: Math.max(...members.map((node) => node.y)),
        };
        const open = frameBox(
          box,
          limits,
          { top: margin.top + 56, right: margin.right + 56, bottom: margin.bottom + 56, left: margin.left + 56 },
          Math.max(view.k * 1.6, Math.min(limits.maxK, view.k * 6)),
        );
        flyTo(open.k < view.k * 1.5 ? zoomAbout(view, 2, x, y, limits) : open, 520);
        return;
      }
      const region = regionAt(x, y);
      onSelect(region ? region.item.id : null);
    },
    [byId, clusterAt, current, flyTo, intercept, limits, margin, onSelect, regionAt, selectedId],
  );
  const held = useCallback(
    (x: number, y: number) => {
      if (!onHold) return;
      const hit = clusterAt(x, y);
      const id = hit ? (hit.ids.length === 1 ? hit.ids[0] : null) : (regionAt(x, y)?.item.id ?? null);
      if (id) onHold(id);
    },
    [clusterAt, onHold, regionAt],
  );

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 24,
    runOnJS: true,
    onActivate: (event) => {
      flyTo(zoomAbout(current(), 2, event.x, event.y, limits), 320);
    },
  });
  const singleTap = useTapGesture({
    maxDistance: 10,
    runOnJS: true,
    onActivate: (event) => {
      tapped(event.x, event.y);
    },
  });
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const longPress = useLongPressGesture({
    enabled: !!onHold,
    minDuration: 480,
    maxDistance: 8,
    runOnJS: true,
    onActivate: (event) => {
      held(event.x, event.y);
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, taps, longPress);

  // A mouse wheel or a trackpad pinch, in a browser.
  const holder = useRef<ComponentRef<typeof Box>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = holder.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const view = zoomAbout(
        current(),
        Math.exp(-step * (event.ctrlKey ? 0.012 : 0.0022)),
        event.clientX - bounds.left,
        event.clientY - bounds.top,
        limits,
      );
      hold();
      moving.set(true);
      k.set(view.k);
      tx.set(view.tx);
      ty.set(view.ty);
      clearTimeout(timer);
      timer = setTimeout(rest, 160);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(timer);
      element.removeEventListener('wheel', onWheel);
    };
  }, [current, hold, k, limits, moving, rest, tx, ty]);

  // Two fingers, in a browser: the map grows by exactly as much as they part,
  // about the point between them, from the first movement.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = holder.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const fingers = new Map<number, { x: number; y: number }>();
    let span = 0;
    const apart = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size === 2) {
        span = apart();
        hold();
        moving.set(true);
      }
    };
    const move = (event: PointerEvent) => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      finger.x = event.clientX;
      finger.y = event.clientY;
      if (fingers.size !== 2) return;
      const now = apart();
      if (span > 0 && now > 0 && now !== span) {
        const bounds = element.getBoundingClientRect();
        const [a, b] = [...fingers.values()];
        const view = zoomAbout(current(), now / span, (a.x + b.x) / 2 - bounds.left, (a.y + b.y) / 2 - bounds.top, limits);
        k.set(view.k);
        tx.set(view.tx);
        ty.set(view.ty);
      }
      span = now;
    };
    const up = (event: PointerEvent) => {
      const was = fingers.size;
      if (!fingers.delete(event.pointerId)) return;
      if (was === 2) {
        span = 0;
        rest();
      }
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
    };
  }, [current, hold, k, limits, moving, rest, tx, ty]);

  // The sheet is painted in turns, a frame apart: the land first, then what is
  // coloured in, then the linework, then the lettering and the pins. (More
  // turns than these were tried and were no quicker: each one paints the
  // whole sheet again.) Drawn all
  // at once, the first frame has every shape to cut and every kind of paint to
  // mix, and holds the page up for half a second on a slow machine.
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (turn >= TURNS) return;
    let wait: ReturnType<typeof setTimeout> | null = null;
    const frame = requestAnimationFrame(() => {
      wait = setTimeout(() => setTurn((now) => now + 1), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (wait) clearTimeout(wait);
    };
  }, [turn]);

  const shortDash = useMemo<[number, number]>(() => [4.5 / zoom, 3 / zoom], [zoom]);
  const revealing = reveal ? [...scene.regions.values()].find((region) => region.item.id === reveal.id) : undefined;
  const revealPath = usePath(revealing?.d);
  const borderDash = useMemo<[number, number] | undefined>(
    () => (sheet.borderDash ? [sheet.borderDash[0] / zoom, sheet.borderDash[1] / zoom] : undefined),
    [sheet.borderDash, zoom],
  );
  const halo = isTown ? town.ground : sheet.land;
  const countOf = (ids: readonly string[]) => ids.reduce((sum, id) => sum + (byId.get(id)?.item.status === 'done' ? 1 : 0), 0);

  return (
    <GestureDetector gesture={gesture}>
      <Box ref={holder} style={styles.fill} collapsable={false}>
        <Canvas style={styles.canvas}>
          <Fill color={dress.backdrop} />
          {pattern ? (
            <Path
              path={pattern}
              color={sheet.patternInk}
              style={sheet.pattern === 'dots' ? 'fill' : 'stroke'}
              strokeWidth={sheet.pattern === 'wood' ? 1.1 : 0.7}
            />
          ) : null}
          <Group transform={transform}>
            <Group clip={framePath ?? undefined}>
              {framePath ? <Path path={framePath} color={isTown ? town.ground : sheet.sea} /> : null}
              {graticule ? <Stroke crisp={crisp} path={graticule} width={0.6} color={sheet.graticule} k={k} /> : null}
              {gridFine ? <Stroke crisp={crisp} path={gridFine} width={0.7} color={town.grid} k={k} /> : null}
              {gridBold ? <Stroke crisp={crisp} path={gridBold} width={1} color={town.gridBold} k={k} /> : null}

              {land && turn >= 1
                ? sheet.waterlines.map((ring, index) => (
                    <Stroke key={index} crisp={crisp} path={land} width={ring.width * 2 * ringScale} color={ring.color} k={k} />
                  ))
                : null}
              {land && sheet.landShadow && turn >= 1 ? (
                <Group transform={shadowShift}>
                  <Path path={land} antiAlias={crisp} color={sheet.landShadow} />
                </Group>
              ) : null}
              {land ? (
                <Path path={land} antiAlias={crisp} color={sheet.land}>
                  {foil ? (
                    <LinearGradient start={vec(0, 0)} end={vec(foil.band, foil.band * 0.58)} colors={foil.colors} mode="mirror" transform={glint} />
                  ) : null}
                </Path>
              ) : null}
              {isWorld && scene.regions.size > 0 && turn >= 1 ? (
                <>
                  {unlisted ? <Path path={unlisted} antiAlias={crisp} color={sheet.landOther} /> : null}
                  {soughtPath ? <Path path={soughtPath} antiAlias={crisp} color={sheet.todo} /> : null}
                  {shortPath && sheet.shortlist ? <Path path={shortPath} antiAlias={crisp} color={sheet.shortlist.fill} /> : null}
                  {donePaths.map((path, index) =>
                    path ? <Path key={index} path={path} antiAlias={crisp} color={inks ? inks[index] : sheet.done} /> : null,
                  )}
                  {sheet.flecks && turn >= 2
                    ? donePaths.map((path, index) =>
                        path ? (
                          <Group key={index} clip={path}>
                            <Stroke crisp={crisp} path={path} width={2.6} color={sheet.flecks ?? sheet.land} k={k} dashes={fleckDash} />
                          </Group>
                        ) : null,
                      )
                    : null}
                  {revealing ? <Reveal key={revealing.item.id} region={revealing} path={revealPath} colour={doneColour(dress, revealing.item.id)} progress={reveal!.progress} k={k} /> : null}
                  {nextPath && turn >= 2 ? (
                    <Group clip={nextPath}>
                      <Path path={nextPath} antiAlias={crisp} color={sheet.next} />
                      {stripes ? <Stroke crisp={crisp} path={stripes} width={1.5} color={sheet.nextStripe} k={k} opacity={0.5} /> : null}
                    </Group>
                  ) : null}
                </>
              ) : null}
              {borders && turn >= 2 ? <Stroke crisp={crisp} path={borders} width={0.7} color={sheet.border} k={k} dash={borderDash} /> : null}
              {land && turn >= 2 ? <Stroke crisp={crisp} path={land} width={sheet.coastWidth} color={sheet.coast} k={k} /> : null}
              {shortPath && sheet.shortlist && turn >= 2 ? (
                <Stroke crisp={crisp} path={shortPath} width={1.5} color={sheet.shortlist.edge} k={k} dash={shortDash} />
              ) : null}
              {selectedPath ? (
                <>
                  <Path path={selectedPath} antiAlias={crisp} color={sheet.selected} opacity={0.22} />
                  <Stroke crisp={crisp} path={selectedPath} width={2.2} color={sheet.selected} k={k} />
                </>
              ) : null}

              {(turn >= 1 ? scene.rivers : NONE).map((river) => (
                <River key={river.name} {...river} dress={dress} k={k} font={naming} zoom={zoom} />
              ))}

              {(turn >= 3 ? seas : NONE).map((sea) => (
                <Group key={sea.text + sea.x} transform={[{ translateX: sea.x }, { translateY: sea.y }]}>
                  <Group transform={steady}>
                    <SkText font={lettering} text={sea.text} x={-sea.half} y={0} color={sheet.seaInk ?? sheet.coast} opacity={0.5} />
                  </Group>
                </Group>
              ))}
              {naming && sheet.names && turn >= 3
                ? regionNames.map((name) => (
                    <Group key={name.key} transform={[{ translateX: name.x }, { translateY: name.y }]}>
                      <Group transform={steady}>
                        <SkText font={naming} text={name.text} x={-name.half} y={4} color={name.done ? sheet.names!.done : sheet.names!.ink} opacity={0.86} />
                      </Group>
                    </Group>
                  ))
                : null}
              {naming && turn >= 3
                ? scene.districts.map((district) => {
                    const text = spaced(district.name);
                    return (
                      <Group key={district.name} transform={[{ translateX: district.x }, { translateY: district.y }]}>
                        <Group transform={steady}>
                          <SkText font={naming} text={text} x={-naming.measureText(text).width / 2} y={4} color={town.district} opacity={0.5} />
                        </Group>
                      </Group>
                    );
                  })
                : null}
            </Group>

            {framePath ? <Stroke path={framePath} width={isWorld ? 1.4 : 5} color={sheet.neatline} k={k} /> : null}
            {framePath && !isWorld ? <Stroke path={framePath} width={2.6} color={isTown ? town.ground : sheet.sea} k={k} /> : null}

            {chosen ? <Ripple x={chosen.x} y={chosen.y} color={sheet.selected} k={k} burst={burst} /> : null}
            {(turn >= 3 ? clusters : NONE).map((cluster) => {
              const size = arrivals.has(cluster.key) ? fresh : steady;
              if (cluster.ids.length > 1) {
                return <Pile key={cluster.key} cluster={cluster} done={countOf(cluster.ids)} dress={dress} size={size} font={counting} />;
              }
              const node = byId.get(cluster.ids[0]);
              if (!node) return null;
              return (
                <Pin
                  key={cluster.key}
                  node={node}
                  dress={dress}
                  next={node.id === nextId}
                  selected={node.id === selectedId}
                  size={size}
                  label={named.has(node.id) ? pinName(node.item.title, sheet.pinName?.upper) : null}
                  font={naming}
                  halo={halo}
                />
              );
            })}
          </Group>
        </Canvas>
        {children}
        <Spoken clusters={restClusters} byId={byId} scene={scene} view={camera.settled} words={words} nextId={nextId} filter={filter} onSelect={onSelect} tapped={tapped} />
      </Box>
    </GestureDetector>
  );
}

/** Where the survey stops: the water and its banks fade into the paper. */
function RiverEnd({ end, dress, k }: { end: SceneRiverEnd; dress: MapDress; k: SharedValue<number> }) {
  const water = useMemo(() => skPath(end.water), [end.water]);
  const banks = useMemo(() => skPath(end.banks), [end.banks]);
  const width = useDerivedValue(() => 1.1 / k.get());
  const fade = (color: string) => (
    <LinearGradient start={vec(end.from.x, end.from.y)} end={vec(end.to.x, end.to.y)} colors={[color, `${color}00`]} />
  );
  if (!water || !banks) return null;
  return (
    <>
      <Path path={water}>{fade(dress.town.river)}</Path>
      <Path path={banks} style="stroke" strokeWidth={width}>
        {fade(dress.town.riverEdge)}
      </Path>
    </>
  );
}

const River = memo(function River(props: SceneRiver & {
  dress: MapDress;
  k: SharedValue<number>;
  font: SkFont | null;
  zoom: number;
}) {
  const { band, banks, ends, line, name, dress, k, font, zoom } = props;
  const bandPath = useMemo(() => skPath(band), [band]);
  const banksPath = useMemo(() => skPath(banks), [banks]);
  const linePath = useMemo(() => skPath(line), [line]);
  // Its name, set on the water where the river is widest on screen.
  const label = useMemo(() => {
    if (!font || !linePath) return null;
    const text = spaced(name);
    const length = font.measureText(text).width;
    // Under the middle of the reach that was surveyed.
    const middle = linePath.getPoint(Math.floor(linePath.countPoints() / 2));
    return { text, length, x: middle.x, y: middle.y };
  }, [font, linePath, name]);
  if (!bandPath) return null;
  return (
    <>
      {ends.map((end) => (
        <RiverEnd key={end.water} end={end} dress={dress} k={k} />
      ))}
      <Path path={bandPath} color={dress.town.river} />
      <Stroke path={banksPath} width={1.1} color={dress.town.riverEdge} k={k} />
      {linePath && zoom >= 2 ? <Stroke path={linePath} width={0.8} color={dress.town.riverEdge} k={k} dash={[6 / zoom, 7 / zoom]} opacity={0.55} /> : null}
      {label ? <RiverName label={label} font={font} color={dress.town.riverLabel} halo={dress.town.river} k={k} /> : null}
    </>
  );
});

function RiverName(props: {
  label: { text: string; length: number; x: number; y: number };
  font: SkFont | null;
  color: string;
  halo: string;
  k: SharedValue<number>;
}) {
  const { label, font, color, halo, k } = props;
  const size = useDerivedValue(() => [{ scale: 1 / k.get() }]);
  return (
    <Group transform={[{ translateX: label.x }, { translateY: label.y }]}>
      <Group transform={size}>
        <SkText font={font} text={label.text} x={-label.length / 2} y={24} color={halo} style="stroke" strokeWidth={3} strokeJoin="round" />
        <SkText font={font} text={label.text} x={-label.length / 2} y={24} color={color} />
      </Group>
    </Group>
  );
}

/**
 * What a screen reader finds on the map: one labelled spot per pin, pile and
 * country, placed where the map last came to rest. They sit inside the
 * gesture area and take no touches of their own.
 */
const Spoken = memo(function Spoken(props: {
  clusters: Cluster[];
  byId: Map<string, SceneNode>;
  scene: Scene;
  view: View;
  words: DressWords;
  nextId: string | null;
  filter: Filter;
  onSelect(id: string | null): void;
  tapped(x: number, y: number): void;
}) {
  const { clusters, byId, scene, view, words, nextId, filter, onSelect, tapped } = props;
  const { width, height } = scene.size;
  const say = (item: ItemView) =>
    `${item.title}, ${item.id === nextId ? words.next : item.status === 'done' ? words.done : words.todo}`;
  const spots: { key: string; x: number; y: number; label: string; act(): void }[] = [];
  const on = (x: number, y: number) => x > 0 && x < width && y > 0 && y < height;

  for (const region of scene.regions.values()) {
    if (!passes(filter, region.item)) continue;
    const x = region.x * view.k + view.tx;
    const y = region.y * view.k + view.ty;
    if (on(x, y)) spots.push({ key: `r${region.item.id}`, x, y, label: say(region.item), act: () => onSelect(region.item.id) });
  }
  for (const cluster of clusters) {
    const x = cluster.x * view.k + view.tx;
    const y = cluster.y * view.k + view.ty;
    if (!on(x, y)) continue;
    const first = byId.get(cluster.ids[0]);
    if (cluster.ids.length === 1 && first) {
      spots.push({ key: cluster.key, x, y, label: say(first.item), act: () => onSelect(first.id) });
    } else if (first) {
      spots.push({
        key: cluster.key,
        x,
        y,
        label: `${cluster.ids.length} together, ${first.item.title} and others. Zoom in`,
        act: () => tapped(x, y),
      });
    }
  }
  const native = Platform.OS !== 'web';
  return (
    <>
      {spots.map((spot) => (
        <Box
          key={spot.key}
          accessible
          accessibilityRole={native ? 'button' : 'image'}
          accessibilityLabel={spot.label}
          accessibilityActions={ACTIVATE}
          onAccessibilityAction={spot.act}
          onAccessibilityTap={spot.act}
          style={[styles.spot, { left: spot.x - 22, top: spot.y - 22 }]}
        />
      ))}
    </>
  );
});

const ACTIVATE = [{ name: 'activate' as const }];

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  canvas: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  spot: { position: 'absolute', width: 44, height: 44 },
});

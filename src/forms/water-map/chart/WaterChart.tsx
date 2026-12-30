import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { CormorantGaramond_600SemiBold_Italic } from '@expo-google-fonts/cormorant-garamond/600SemiBold_Italic';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond/700Bold';
import { CormorantGaramond_700Bold_Italic } from '@expo-google-fonts/cormorant-garamond/700Bold_Italic';
import { Canvas, Circle, DashPathEffect, DiscretePathEffect, Fill, Group, Path, Shader, Text as SkText, type SkFont, type SkPath } from '@shopify/react-native-skia';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, View as Box } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { Easing, useDerivedValue, useSharedValue, withDelay, withTiming, type DerivedValue, type SharedValue } from 'react-native-reanimated';

import { useSharedFont } from '@/forms/shared/typeface';
import type { Camera } from '@/maps/canvas/useCamera';
import { useMapTouch } from '@/maps/canvas/useMapTouch';
import { scaleOfLevel } from '@/maps/geo/cluster';
import type { Size } from '@/maps/geo/projections';
import type { Box as Rect } from '@/maps/geo/view';
import { skPath } from '@/maps/pins/SkiaArt';

import { DRY, FLOOR, RING, WET } from '../palette';
import { depthsOf, rgbOf } from './colour';
import type { Floor } from './lay';
import { DATE_DROP, LINE, placeNames, RISE, type NameFace, type NameState, type NameWant, type PlacedName } from './names';
import { SOWN, stoneEffect } from './stone';
import { ALL_UNDER, waterEffect } from './water';

export interface Ground {
  land: string;
  sphere: string;
  graticule: string;
}

export interface Marker {
  id: string;
  x: number;
  y: number;
  state: NameState;
  colour: string;
  selected: boolean;
}

/** Waters of one colour, to be painted together. */
export interface WetGroup {
  colour: string;
  d: string;
  inland: boolean;
}

export interface Flood {
  id: string;
  /** Its outline; '' for a water that is only a marker. */
  d: string;
  inland: boolean;
  /** Where the water comes in, and how far it has to go from there. */
  x: number;
  y: number;
  reach: number;
  colour: string;
  /** 0 to 1. */
  progress: SharedValue<number>;
}

export interface Spot {
  id: string;
  x: number;
  y: number;
  label: string;
}

export interface WaterChartProps {
  size: Size;
  ground: Ground | null;
  /** The limits between seas, and every lake: each in the parts of the sheet they lie in. */
  limits: string[];
  lakes: string[];
  /** The dry floors of the seas, a stone at a time. */
  floors: Floor[];
  /** Where swum water stops at open sea with a water nobody has been in beyond: the tide lines. */
  tides: string;
  /** Whether a point of the sheet is dry land. */
  onLand?(x: number, y: number): boolean;
  camera: Camera;
  reduced: boolean;
  wet: WetGroup[];
  wetLakes: string;
  shortSeas: string;
  shortLakes: string;
  selected: { d: string; inland: boolean; swum: boolean } | null;
  markers: Marker[];
  names: NameWant[];
  flood: Flood | null;
  /** Goes up by one each time the picker comes up somewhere; rings go out from there. */
  splash: { count: number; x: number; y: number; delay: number } | null;
  /** What a screen reader finds, where the map last came to rest. */
  spoken: Spot[];
  onTap(x: number, y: number): void;
  onHold?(x: number, y: number): void;
  onHoldEnd?(): void;
  onSpoken(id: string): void;
}

/**
 * The chart is painted in turns, a frame apart, each adding one kind of mark.
 * A graphics card builds a program for every kind the first time it meets it,
 * and the page waits while it does: a turn each keeps any one wait short.
 */
const TURN = { shadow: 1, water: 2, coast: 3, limits: 4, foam: 5, names: 6, markers: 7 } as const;
const TURNS = 7;
/** Below this the shadow inside a lake would be a hair's breadth: it is not drawn. */
const LAKE_SHADE_FROM = 3;
const OPENING_MS = 180;
const NONE: never[] = [];
const PLAIN = false;
const usePath = (d: string | null | undefined) => useMemo(() => (d ? skPath(d) : null), [d]);

/**
 * A line that stays the same thickness on the screen however far in the map
 * is. `hair` is the thinnest line the screen has, which costs next to nothing
 * to draw smoothly: the grid and the limits between seas are drawn so.
 */
const Stroke = memo(function Stroke(props: {
  path: SkPath | null;
  width: number;
  color: string;
  k: SharedValue<number>;
  dashes?: number[];
  opacity?: number | DerivedValue<number>;
  crisp?: DerivedValue<boolean>;
  hair?: boolean;
  /** Broken up along its length, as the edge of a tide is: how long each piece, how far thrown, and which throw. */
  ragged?: { length: number; deviation: number; seed: number };
  /** Drawn only where something has been painted on this sheet already. */
  onlyOver?: boolean;
  /** Never smoothed: for something so faint that a step in its edge is not seen, on a path too long to smooth cheaply. */
  plain?: boolean;
}) {
  const { path, width, color, k, dashes, opacity = 1, crisp, hair = false, ragged, onlyOver = false, plain = false } = props;
  const strokeWidth = useDerivedValue(() => (hair ? 0 : width / k.get()));
  if (!path) return null;
  return (
    <Path path={path} style="stroke" strokeWidth={strokeWidth} strokeJoin="round" strokeCap="round" color={color} opacity={opacity} antiAlias={hair ? true : plain ? false : (crisp ?? true)} blendMode={onlyOver ? 'srcATop' : 'srcOver'}>
      {dashes ? <DashPathEffect intervals={dashes} /> : null}
      {ragged ? <DiscretePathEffect length={ragged.length} deviation={ragged.deviation} seed={ragged.seed} /> : null}
    </Path>
  );
});

const PIT = rgbOf(DRY.pit);

/** The floor of dry waters cut to one step, in one stone: pitted, the deeper the thicker. */
const Dry = memo(function Dry(props: { path: SkPath; step: number; stone: number; k: SharedValue<number>; smooth?: boolean }) {
  const { path, step, stone, k, smooth = false } = props;
  const effect = stoneEffect();
  const at = Math.min(step, FLOOR.length - 1);
  const colour = FLOOR[at][stone ? 1 : 0];
  const tone = useMemo(() => rgbOf(colour), [colour]);
  const sown = SOWN[at] + (stone ? 0.08 : 0);
  const uniforms = useDerivedValue(() => ({ stone: tone, pit: PIT, zoom: k.get(), sown }));
  if (!effect) return <Path path={path} antiAlias={smooth} color={colour} />;
  return (
    <Path path={path} antiAlias={smooth}>
      <Shader source={effect} uniforms={uniforms} />
    </Path>
  );
});

/** Swum water of one colour: alive, where everything round it is still. */
const Wet = memo(function Wet(props: {
  d: string;
  colour: string;
  camera: Camera;
  tide: SharedValue<number>;
  /** A sea's edge is never seen (the land, the foam or the tide line lies over it), so a sea is always filled plainly. */
  crisp: DerivedValue<boolean> | boolean;
  /** Given while it floods: from where, how far, how far along. */
  flood?: Flood;
}) {
  const { d, colour, camera, tide, crisp, flood } = props;
  const { k, tx, ty } = camera;
  const path = usePath(d);
  const effect = waterEffect();
  const { deep, lit } = useMemo(() => depthsOf(colour), [colour]);
  const progress = flood?.progress;
  const reach = flood?.reach ?? 0;
  const fromX = flood?.x ?? 0;
  const fromY = flood?.y ?? 0;
  const uniforms = useDerivedValue(() => ({
    deep,
    lit,
    foam: [1, 0.96, 0.87],
    zoom: k.get(),
    // The light shifts as the map is moved under it, and for a while after a splash.
    time: tide.get() + (tx.get() + ty.get()) * 0.0035,
    from: [fromX, fromY],
    reach: progress ? progress.get() * reach : ALL_UNDER,
  }));
  if (!path) return null;
  if (!effect) return <Path path={path} color={colour} antiAlias={crisp} />;
  return (
    <Path path={path} antiAlias={crisp}>
      <Shader source={effect} uniforms={uniforms} />
    </Path>
  );
});

/** Rings going out from where something has just come up, or gone in. */
function Rings(props: { x: number; y: number; k: SharedValue<number>; burst: SharedValue<number>; color: string }) {
  const { x, y, k, burst, color } = props;
  const outer = useDerivedValue(() => (10 + 52 * burst.get()) / k.get());
  const middle = useDerivedValue(() => (10 + 34 * burst.get()) / k.get());
  const inner = useDerivedValue(() => (6 + 18 * burst.get()) / k.get());
  const width = useDerivedValue(() => (2.4 - 1.4 * burst.get()) / k.get());
  const fade = useDerivedValue(() => (burst.get() <= 0 || burst.get() >= 1 ? 0 : 1 - burst.get()));
  return (
    <Group opacity={fade}>
      <Circle cx={x} cy={y} r={outer} color={color} style="stroke" strokeWidth={width} />
      <Circle cx={x} cy={y} r={middle} color={color} style="stroke" strokeWidth={width} />
      <Circle cx={x} cy={y} r={inner} color={color} style="stroke" strokeWidth={width} />
    </Group>
  );
}

const BUOY = 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z';
const HALO = 'M-14 0a14 14 0 1 0 28 0a14 14 0 1 0 -28 0Z';
/** An eighth of the way round the buoy: its red and its white. */
const EIGHTH = (2 * Math.PI * 5) / 8;

/**
 * What stands for a water too small to see, or with no outline at all: a
 * hollow while it is dry, a bead of its own water once it has been swum, a
 * lifebuoy when it is on the shortlist.
 */
const Mark = memo(function Mark({ marker, steady }: { marker: Marker; steady: DerivedValue<{ scale: number }[]> }) {
  const { state, colour, selected } = marker;
  const buoy = usePath(BUOY);
  const halo = usePath(HALO);
  const big = state === 'next' ? 1.3 : 1;
  return (
    <Group transform={[{ translateX: marker.x }, { translateY: marker.y }]}>
      <Group transform={steady}>
        {selected && halo ? (
          <>
            <Path path={halo} color={DRY.ink} opacity={0.08} />
            <Path path={halo} color={DRY.ink} style="stroke" strokeWidth={1.6}>
              <DashPathEffect intervals={[4.5, 3.5]} />
            </Path>
          </>
        ) : null}
        {state === 'swum' ? (
          <>
            <Circle cx={0.8} cy={1.4} r={6.4} color="rgba(30,40,54,0.28)" />
            <Circle cx={0} cy={0} r={6.2} color={WET.paper} />
            <Circle cx={0} cy={0} r={4.6} color={colour} />
            <Circle cx={-1.5} cy={-1.7} r={1.35} color="rgba(255,255,255,0.6)" />
          </>
        ) : state === 'dry' ? (
          <>
            <Circle cx={0} cy={0} r={5.4} color={DRY.lit} />
            <Circle cx={0} cy={0} r={5} color={DRY.bedDeep} />
            <Circle cx={1} cy={1.3} r={4.1} color={DRY.bed} />
            <Circle cx={0} cy={0} r={5} color={DRY.coast} style="stroke" strokeWidth={0.9} />
          </>
        ) : (
          <Group transform={[{ scale: big }]}>
            {state === 'next' ? <Circle cx={0} cy={0} r={10.5} color={RING.glow} opacity={0.5} /> : null}
            <Circle cx={0.8} cy={1.5} r={7} color="rgba(30,40,54,0.3)" />
            {buoy ? (
              <>
                <Path path={buoy} style="stroke" strokeWidth={4} color={RING.white} />
                <Path path={buoy} style="stroke" strokeWidth={4} color={RING.red}>
                  <DashPathEffect intervals={[EIGHTH, EIGHTH]} phase={EIGHTH / 2} />
                </Path>
              </>
            ) : null}
            <Circle cx={0} cy={0} r={7} color="rgba(40,20,14,0.55)" style="stroke" strokeWidth={0.7} />
            <Circle cx={0} cy={0} r={3} color="rgba(40,20,14,0.5)" style="stroke" strokeWidth={0.7} />
          </Group>
        )}
      </Group>
    </Group>
  );
});

const HALO_DRY = 'rgba(222,218,208,0.7)';
const HALO_LAND = 'rgba(240,236,228,0.9)';
const INK: Record<NameState, string> = { swum: WET.paper, next: RING.redDeep, short: RING.redDeep, dry: DRY.soft };

const Name = memo(function Name(props: {
  name: PlacedName;
  font: SkFont;
  dateFont: SkFont | null;
  steady: DerivedValue<{ scale: number }[]>;
}) {
  const { name, font, dateFont, steady } = props;
  // Cream on its own water; slate, and heavy, where the name stands on the land under a marker.
  const swum = name.state === 'swum' && !name.beside;
  const halo = swum ? 'rgba(8,30,36,0.5)' : name.beside ? HALO_LAND : HALO_DRY;
  const ink = name.state === 'swum' && name.beside ? DRY.ink : INK[name.state];
  const step = LINE[name.face];
  const dateY = (name.lines.length - 1) * step + RISE + DATE_DROP;
  return (
    <Group transform={[{ translateX: name.x }, { translateY: name.y }]}>
      <Group transform={steady}>
        {name.lines.map((line, at) => (
          <Group key={at}>
            <SkText font={font} text={line} x={-name.widths[at] / 2} y={at * step + RISE} color={halo} style="stroke" strokeWidth={swum ? 2.6 : 2.2} strokeJoin="round" />
            <SkText font={font} text={line} x={-name.widths[at] / 2} y={at * step + RISE} color={ink} opacity={name.state === 'dry' ? 0.86 : 1} />
          </Group>
        ))}
        {name.date && dateFont ? (
          <>
            <SkText font={dateFont} text={name.date} x={-name.dateWidth / 2} y={dateY} color={halo} style="stroke" strokeWidth={2.2} strokeJoin="round" />
            <SkText font={dateFont} text={name.date} x={-name.dateWidth / 2} y={dateY} color={swum ? WET.cream : DRY.soft} />
          </>
        ) : null}
      </Group>
    </Group>
  );
});

/**
 * The chart itself. Land is the quiet part: pale plaster, flat, standing a
 * little proud. Every water is a hollow cut into stone, each with its own
 * floor and its own rim, empty and still until it has been swum in; then it
 * holds water of its own colour, with the light moving in it. Everything is laid out once in the sheet's own measure; a drag, a pinch
 * or a flight changes one transform and nothing else.
 */
export function WaterChart(props: WaterChartProps) {
  const { size, ground, limits, lakes, floors, tides, onLand, camera, reduced, wet, wetLakes, shortSeas, shortLakes, selected, markers, names, flood, splash, spoken, onTap, onHold, onHoldEnd, onSpoken } = props;
  const { k, tx, ty, level, moving } = camera;
  const zoom = scaleOfLevel(level);

  const transform = useDerivedValue(() => [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: k.get() }]);
  const steady = useDerivedValue(() => [{ scale: 1 / k.get() }]);
  // Big shapes are drawn with plain edges while the map is zoomed or flown, and smoothed when it rests (see FlatMap).
  const opening = useSharedValue(true);
  const busy = useSharedValue(false);
  const crisp = useDerivedValue(() => !moving.get() && !opening.get() && !busy.get());
  // What is only worth drawing once the chart is still: the fine shading.
  const atRest = useDerivedValue<number>(() => (crisp.get() ? 1 : 0));
  const foamHalo = useDerivedValue<number>(() => (crisp.get() ? 0.34 : 0));
  // One light, high on the left: the land throws its shadow down and to the right, into the hollows.
  const shade = useDerivedValue(() => [{ translateX: 1.5 / k.get() }, { translateY: 2.3 / k.get() }]);
  const shadeFar = useDerivedValue(() => [{ translateX: 3.4 / k.get() }, { translateY: 5 / k.get() }]);
  // And lights the wall of each hollow that faces it: the shore along the hollow's lower right.
  const lit = useDerivedValue(() => [{ translateX: -1.1 / k.get() }, { translateY: -1.5 / k.get() }]);
  // The cut between two waters is lit the same way: dark where it goes down, light where it comes up.
  const cutLit = useDerivedValue(() => [{ translateX: 0.7 / k.get() }, { translateY: 1 / k.get() }]);

  const oceanFont = useSharedFont(CormorantGaramond_700Bold, 11.5);
  const seaFont = useSharedFont(CormorantGaramond_600SemiBold_Italic, 13.5);
  const smallFont = useSharedFont(CormorantGaramond_600SemiBold_Italic, 11.5);
  const seaWet = useSharedFont(CormorantGaramond_700Bold_Italic, 14.5);
  const smallWet = useSharedFont(CormorantGaramond_700Bold_Italic, 12.5);
  const dateFont = useSharedFont(BarlowCondensed_600SemiBold, 9);
  const fontOf = useCallback(
    (face: NameFace, state: NameState) => (face === 'ocean' ? oceanFont : state === 'swum' ? (face === 'sea' ? seaWet : smallWet) : face === 'sea' ? seaFont : smallFont),
    [oceanFont, seaFont, smallFont, seaWet, smallWet],
  );

  // The light in the water moves whenever something goes into it or comes up out of it, and shifts as the chart
  // is dragged. It is not kept moving: every frame of it is a frame of the whole chart.
  const tide = useSharedValue(0);
  const stir = useCallback(
    (ms: number) => {
      if (reduced) return;
      busy.set(true);
      tide.set(
        withTiming(tide.get() + ms / 900, { duration: ms, easing: Easing.out(Easing.quad) }, (finished) => {
          'worklet';
          if (finished) busy.set(false);
        }),
      );
    },
    [busy, reduced, tide],
  );
  const floodId = flood?.id;
  useEffect(() => {
    if (floodId) stir(3400);
  }, [floodId, stir]);

  const burst = useSharedValue(0);
  const splashed = splash?.count ?? 0;
  const splashDelay = splash?.delay ?? 0;
  useEffect(() => {
    if (splashed === 0 || reduced) return;
    burst.set(0);
    burst.set(withDelay(splashDelay, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })));
    stir(splashDelay + 2200);
  }, [burst, reduced, splashDelay, splashed, stir]);

  const sphere = usePath(ground?.sphere);
  const land = usePath(ground?.land);
  const graticule = usePath(ground?.graticule);
  const limitPaths = useMemo(() => limits.map(skPath), [limits]);
  // The floors are big, and each has to be read and cut up for the graphics card the first time it is drawn:
  // they come a stone at a time, a frame apart, so that no one frame has all of that to do.
  const [floored, setFloored] = useState(0);
  useEffect(() => {
    if (floored >= floors.length) return;
    let wait: ReturnType<typeof setTimeout> | null = null;
    const frame = requestAnimationFrame(() => {
      wait = setTimeout(() => setFloored((now) => now + 1), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (wait) clearTimeout(wait);
    };
  }, [floored, floors.length]);
  const floorPaths = useMemo(() => floors.slice(0, floored).map((floor) => ({ path: skPath(floor.d), step: floor.step, stone: floor.stone })), [floors, floored]);
  const tidePath = usePath(tides);
  const lakePaths = useMemo(() => lakes.map(skPath), [lakes]);
  const wetLakePath = usePath(wetLakes);
  const shortSeaPath = usePath(shortSeas);
  const shortLakePath = usePath(shortLakes);
  const selectedPath = usePath(selected?.d);

  const dashed = useMemo(() => [5 / zoom, 3.4 / zoom], [zoom]);

  // Names are worked out for the zoom the map came to rest at, and only for what is on the screen and a little round it.
  const { settled } = camera;
  const rest = settled.k;
  // The edge of a tide: thrown about more, and in longer pieces, the further out the wash. From far off it
  // is a thin line; it is only surf once the chart is near enough for a sea to be a place.
  const surf = useMemo(() => {
    const near = Math.min(1, Math.max(0.32, rest / 7));
    return {
      near,
      wash: { length: 7 / rest, deviation: (3.4 * near) / rest, seed: 11 },
      run: { length: 4.5 / rest, deviation: (2.2 * near) / rest, seed: 5 },
      line: { length: 3 / rest, deviation: (1.15 * near) / rest, seed: 2 },
    };
  }, [rest]);
  const within = useMemo<Rect>(() => {
    const padX = size.width * 0.9;
    const padY = size.height * 0.9;
    return {
      x0: (-padX - settled.tx) / settled.k,
      y0: (-padY - settled.ty) / settled.k,
      x1: (size.width + padX - settled.tx) / settled.k,
      y1: (size.height + padY - settled.ty) / settled.k,
    };
  }, [settled, size.width, size.height]);
  const ready = !!oceanFont && !!seaFont && !!smallFont && !!seaWet && !!smallWet;
  const placed = useMemo(() => {
    if (!ready || names.length === 0) return NONE as PlacedName[];
    return placeNames(
      names,
      rest,
      (text, face, state) => fontOf(face, state)?.measureText(text).width ?? 0,
      (text) => dateFont?.measureText(text).width ?? 0,
      within,
      markers,
      90,
      onLand,
    );
  }, [ready, names, rest, fontOf, dateFont, within, markers, onLand]);

  const holder = useRef<ComponentRef<typeof Box>>(null);
  const gesture = useMapTouch({ holder, camera, reduced, onTap, onHold, onHoldEnd, holdMs: 420, plainWhileDragged: true });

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

  // A graphics card builds a separate program for plain edges and for smooth ones the first time each is asked
  // for, and everything waits while it does. So the chart is drawn plainly until all of it has been drawn once, as
  // it opens, and smoothed a moment later: neither wait falls on the first drag.
  const whole = turn >= TURNS && lakePaths.length > 0;
  useEffect(() => {
    const timer = setTimeout(() => opening.set(false), whole ? OPENING_MS : 6000);
    return () => clearTimeout(timer);
  }, [opening, whole]);

  const seaGroups = wet.filter((group) => !group.inland);
  const lakeGroups = wet.filter((group) => group.inland);
  const native = Platform.OS !== 'web';

  return (
    <GestureDetector gesture={gesture}>
      <Box ref={holder} style={styles.fill} collapsable={false}>
        <Canvas style={styles.canvas}>
          <Fill color={DRY.sky} />
          <Group transform={transform}>
            {sphere ? (
              <>
                <Group transform={shade}>
                  <Path path={sphere} color="rgba(52,62,76,0.22)" />
                </Group>
                <Dry smooth path={sphere} step={0} stone={0} k={k} />
              </>
            ) : null}
            {/* Every dry water's own floor: the seas a step below the oceans' shelf, their bays a step below them. */}
            {(turn >= TURN.shadow ? floorPaths : NONE).map(({ path, step, stone }) => (path ? <Dry key={step * 2 + stone} path={path} step={step} stone={stone} k={k} /> : null))}
            {graticule ? <Stroke hair path={graticule} width={0} color={DRY.grid} k={k} /> : null}
            {/* Where one water stops and the next begins: a cut in the stone, dark on the side the light leaves. */}
            {turn >= TURN.limits ? (
              <Group transform={cutLit}>
                {limitPaths.map((path, part) => (
                  <Stroke key={part} hair path={path} width={0} color={DRY.limitLit} k={k} />
                ))}
              </Group>
            ) : null}
            {(turn >= TURN.limits ? limitPaths : NONE).map((path, part) => (
              <Stroke key={part} hair path={path} width={0} color={DRY.limit} k={k} />
            ))}
            {/* The land's shadow, thrown into every hollow, and the light on the far wall. Left plain: nothing so soft shows a step. */}
            {land && turn >= TURN.shadow ? (
              <>
                <Group transform={lit}>
                  <Path path={land} antiAlias={false} color={DRY.lit} />
                </Group>
                <Group transform={shadeFar}>
                  <Path path={land} antiAlias={false} color={DRY.shadeFar} />
                </Group>
                <Group transform={shade}>
                  <Path path={land} antiAlias={false} color={DRY.shade} />
                </Group>
              </>
            ) : null}

            {/*
              The swum seas, and the foam along their shores. The foam is the land's own coast, drawn only where
              there is water under it: the seas are painted on a sheet of their own and the foam is laid on what
              is already there. (Cutting the foam to the seas' outline instead costs a third of a second the
              first time: a dozen seas make a slow stencil.)
            */}
            {turn >= TURN.water && (seaGroups.length > 0 || (flood && flood.d && !flood.inland)) ? (
              <Group layer>
                {seaGroups.map((group) => (
                  <Wet key={group.colour} d={group.d} colour={group.colour} camera={camera} tide={tide} crisp={PLAIN} />
                ))}
                {flood && flood.d && !flood.inland ? <Wet key={flood.id} d={flood.d} colour={flood.colour} camera={camera} tide={tide} crisp={PLAIN} flood={flood} /> : null}
                {land && turn >= TURN.foam ? (
                  <>
                    <Stroke onlyOver plain path={land} width={4.6} color={WET.foam} k={k} opacity={foamHalo} />
                    <Stroke onlyOver crisp={crisp} path={land} width={2.1} color={WET.foam} k={k} opacity={0.92} />
                  </>
                ) : null}
              </Group>
            ) : null}
            {/* Out at sea, where the next water is still dry, the swum one ends as a tide does: in a ragged line of foam. */}
            {tidePath && turn >= TURN.foam ? (
              <>
                <Stroke path={tidePath} width={9 * surf.near} color={WET.foam} k={k} opacity={0.2} ragged={surf.wash} />
                <Stroke path={tidePath} width={5 * surf.near} color={WET.foam} k={k} opacity={0.34} ragged={surf.run} />
                <Stroke path={tidePath} width={Math.max(1.2, 2.5 * surf.near)} color={WET.foam} k={k} opacity={0.96} ragged={surf.line} />
              </>
            ) : null}
            {shortSeaPath && turn >= TURN.foam ? <Stroke crisp={crisp} path={shortSeaPath} width={1.6} color={RING.red} k={k} dashes={dashed} /> : null}
            {selectedPath && selected && !selected.inland ? (
              <>
                {selected.swum ? null : <Path path={selectedPath} antiAlias={false} color={DRY.ink} opacity={0.1} />}
                <Stroke crisp={crisp} path={selectedPath} width={2.2} color={selected.swum ? WET.paper : DRY.ink} k={k} />
              </>
            ) : null}

            {/* The land: filled plainly, and its coast drawn over the join, which is what gives it a clean edge. */}
            {land ? (
              <>
                <Path path={land} antiAlias={false} color={DRY.land} />
                {turn >= TURN.coast ? <Stroke crisp={crisp} path={land} width={0.7} color={DRY.shore} k={k} /> : null}
              </>
            ) : null}

            {(turn >= TURN.shadow ? lakePaths : NONE).map((path, part) =>
              path ? (
                <Group key={part}>
                  <Path path={path} antiAlias={false} color={DRY.bed} />
                  {turn >= TURNS && zoom >= LAKE_SHADE_FROM ? (
                    <Group clip={path}>
                      <Group transform={shade}>
                        <Stroke crisp={crisp} path={path} width={2.6} color={DRY.shade} k={k} opacity={atRest} />
                      </Group>
                    </Group>
                  ) : null}
                </Group>
              ) : null,
            )}
            {(turn >= TURN.water ? lakeGroups : NONE).map((group) => (
              <Wet key={group.colour} d={group.d} colour={group.colour} camera={camera} tide={tide} crisp={crisp} />
            ))}
            {flood && flood.d && flood.inland ? <Wet key={flood.id} d={flood.d} colour={flood.colour} camera={camera} tide={tide} crisp={crisp} flood={flood} /> : null}
            {(turn >= TURN.coast ? lakePaths : NONE).map((path, part) => (
              <Stroke key={part} crisp={crisp} path={path} width={0.75} color={DRY.coast} k={k} />
            ))}
            {wetLakePath && turn >= TURN.foam ? (
              <Group clip={wetLakePath}>
                <Stroke crisp={crisp} path={wetLakePath} width={2.6} color={WET.foam} k={k} opacity={0.85} />
              </Group>
            ) : null}
            {shortLakePath && turn >= TURN.foam ? <Stroke crisp={crisp} path={shortLakePath} width={1.6} color={RING.red} k={k} dashes={dashed} /> : null}
            {selectedPath && selected?.inland ? <Stroke crisp={crisp} path={selectedPath} width={selected.swum ? 1.6 : 1.4} color={selected.swum ? WET.cream : DRY.ink} k={k} /> : null}

            {(turn >= TURN.names ? placed : NONE).map((name) => {
              const font = fontOf(name.face, name.state);
              return font ? <Name key={name.id} name={name} font={font} dateFont={dateFont} steady={steady} /> : null;
            })}
            {sphere ? <Stroke path={sphere} width={1.1} color={DRY.coast} k={k} /> : null}

            {(turn >= TURN.markers ? markers : NONE).map((marker) => (
              <Mark key={marker.id} marker={marker} steady={steady} />
            ))}
            {flood && !flood.d ? <FloodMark flood={flood} k={k} /> : null}
            {splash ? <Rings x={splash.x} y={splash.y} k={k} burst={burst} color={DRY.ink} /> : null}
          </Group>
        </Canvas>
        {spoken.map((spot) => (
          <Box
            key={spot.id}
            accessible
            accessibilityRole={native ? 'button' : 'image'}
            accessibilityLabel={spot.label}
            accessibilityActions={ACTIVATE}
            onAccessibilityAction={() => onSpoken(spot.id)}
            onAccessibilityTap={() => onSpoken(spot.id)}
            style={[styles.spot, { left: spot.x - 22, top: spot.y - 22 }]}
          />
        ))}
      </Box>
    </GestureDetector>
  );
}

/** A water with no outline, going under: its own colour wells up where its marker is. */
function FloodMark({ flood, k }: { flood: Flood; k: SharedValue<number> }) {
  const { progress } = flood;
  const r = useDerivedValue(() => (4.6 * Math.min(1, progress.get() * 1.6)) / k.get());
  const ring = useDerivedValue(() => (5 + 30 * progress.get()) / k.get());
  const width = useDerivedValue(() => 2 / k.get());
  const fade = useDerivedValue(() => 1 - progress.get());
  return (
    <>
      <Circle cx={flood.x} cy={flood.y} r={r} color={flood.colour} />
      <Circle cx={flood.x} cy={flood.y} r={ring} color={flood.colour} style="stroke" strokeWidth={width} opacity={fade} />
    </>
  );
}

const ACTIVATE = [{ name: 'activate' as const }];

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  canvas: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  spot: { position: 'absolute', width: 44, height: 44 },
});

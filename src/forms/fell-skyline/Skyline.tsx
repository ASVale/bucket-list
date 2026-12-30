import {
  BlendMode,
  Canvas,
  Circle,
  Group,
  LinearGradient,
  PaintStyle,
  Path,
  Picture,
  RadialGradient,
  Rect,
  Skia,
  vec,
  type SkPath,
  type SkPicture,
} from '@shopify/react-native-skia';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { InUse, own, useOwned } from '../shared/owned';
import { land, sky } from './palette';
import { altitude, FRONT, presence, scaleAt, tone } from './range/eye';
import { COARSE_UNDER, freeGround, freeMarks, groundMeshes, markMeshes, type Standing } from './range/mesh';
import { BAND_M, depthOf, EXAGGERATION, type Range } from './range/model';
import type { Flight } from './useFlight';

/** A point of the ground that something is to be drawn at: a ring round a chosen top, the sunbeam. */
export interface Mark {
  across: number;
  depth: number;
  heightM: number;
}

interface Props {
  range: Range | null;
  flight: Flight;
  standing: Standing;
  /** The top that is chosen, and how much of its ring is drawn (0 to 1). */
  chosen: SharedValue<Mark | null>;
  ring: SharedValue<number>;
  /** Where the sunbeam falls, and how strongly (0 to 1). */
  beamAt: SharedValue<Mark | null>;
  beam: SharedValue<number>;
  /** 0 to 1: cloud across the whole picture, while the view is turned to another quarter. */
  veil: SharedValue<number>;
  /** Fingers do nothing to it: it is a picture at the head of a page. */
  still?: boolean;
  label: string;
}

const WEB = Platform.OS === 'web';
const PARTS = 3;
/** One third of the ground: 0 is the nearest. */
const partOf = (range: Range, part: number) =>
  groundMeshes(range, land.mist, land.ink, Math.round((range.bands * part) / PARTS), Math.round((range.bands * (part + 1)) / PARTS));
const MARKS = {
  light: land.light, lightDeep: land.lightDeep, stone: land.stone, stoneLit: land.stoneLit,
  pole: land.pole, pennant: land.pennant, pennantShade: land.pennantShade,
};

export function Skyline({ range, flight, standing, chosen, ring, beamAt, beam, veil, still, label }: Props) {
  const { width, height, focal } = flight.lens;
  const cx = width / 2;

  // Triangles once for a stretch of ground; what stands on its tops once for each state of the list.
  // The ground is made in three goes, a frame apart and the far end first, so that opening the page is never one long wait.
  const [built, setBuilt] = useState({ range, parts: 1 });
  const parts = built.range === range ? built.parts : 1;
  useEffect(() => {
    if (!range || parts >= PARTS) return;
    const next = requestAnimationFrame(() => setBuilt({ range, parts: parts + 1 }));
    return () => cancelAnimationFrame(next);
  }, [range, parts]);
  const second = parts >= 2;
  const third = parts >= 3;
  const makeFar = useCallback(() => (range ? own(partOf(range, 2), freeGround) : null), [range]);
  const makeMid = useCallback(() => (range && second ? own(partOf(range, 1), freeGround) : null), [range, second]);
  const makeNear = useCallback(() => (range && third ? own(partOf(range, 0), freeGround) : null), [range, third]);
  const far = useOwned(makeFar);
  const mid = useOwned(makeMid);
  const near = useOwned(makeNear);
  const signature = useMemo(
    () => [[...standing.done].sort().join(','), [...standing.flagged].sort().join(','), standing.next ?? ''].join('|'),
    [standing],
  );
  const latest = useRef(standing);
  useEffect(() => {
    latest.current = standing;
  }, [standing]);
  const makeMarks = useCallback(
    () => (range ? own(markMeshes(range, latest.current, MARKS), freeMarks) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `signature` stands for `standing`, which is a new object on every render
    [range, signature],
  );
  const marks = useOwned(makeMarks);

  const makeKit = useCallback(() => {
    const tonePaint = Skia.Paint();
    // What has colours of its own is multiplied by this: white, and only as solid as the band is.
    const tintPaint = Skia.Paint();
    tintPaint.setColor(Skia.Color('#FFFFFF'));
    const penPaint = Skia.Paint();
    penPaint.setStyle(PaintStyle.Stroke);
    // No width at all is Skia's word for "one pixel of the screen, whatever the scale".
    penPaint.setStrokeWidth(0);
    penPaint.setAntiAlias(true);
    // The beam, from its foot on the top, widening up and to the left, where the sun is.
    const builder = Skia.PathBuilder.Make().moveTo(-0.5, 0.02).lineTo(0.5, 0.02).lineTo(-3.4, -1).lineTo(-7.2, -1).close();
    const shaft = builder.detach();
    builder.dispose();
    return own({ tonePaint, tintPaint, penPaint, shaft, clouds: cloudBars(width) }, (made) => {
      made.tonePaint.dispose();
      made.tintPaint.dispose();
      made.penPaint.dispose();
      made.shaft.dispose();
      made.clouds.forEach((cloud) => cloud.dispose());
    });
  }, [width]);
  const kit = useOwned(makeKit);

  const { x, z, zoom, horizon, drop, bank } = flight;

  // ── The ridges: drawn afresh every frame, but from triangles that are already made ──
  const bands = range?.bands ?? 0;
  const farMeshes = far?.value;
  const midMeshes = mid?.value;
  const nearMeshes = near?.value;
  const tops = marks?.value;
  const paints = kit?.value;
  const [inkR, inkG, inkB] = useMemo(() => Array.from(Skia.Color(land.ink)), []);
  const scene = useDerivedValue(() => {
    const recorder = Skia.PictureRecorder();
    const canvas = recorder.beginRecording(Skia.XYWHRect(-80, -80, width + 160, height + 160));
    if (farMeshes && paints) {
      const eyeZ = z.get();
      const lens = zoom.get();
      const up = altitude(eyeZ, lens, drop.get(), focal);
      const colour = [0, 0, 0, 1];
      const { tonePaint, tintPaint, penPaint } = paints;
      for (let band = bands - 1; band >= 0; band--) {
        const d = depthOf(band) - eyeZ;
        const s = scaleAt(d, lens, focal);
        if (s === 0) continue;
        const shown = presence(d);
        const mesh = farMeshes[band] ?? midMeshes?.[band] ?? nearMeshes?.[band];
        if (!mesh) continue;
        canvas.save();
        canvas.translate(cx - x.get() * s, horizon.get() + up * s);
        canvas.scale(s, s);
        tone(d, colour);
        colour[3] = shown;
        tonePaint.setColor(Float32Array.from(colour));
        // The haze in its points over the tone of its distance, and the whole of it as solid as the band is.
        const coarse = s < COARSE_UNDER;
        canvas.drawVertices(coarse ? mesh.far.ground : mesh.ground, BlendMode.DstOver, tonePaint);
        const top = tops ? tops[band] : null;
        // The heavier pen and the shading only where they are wide enough to be seen as themselves.
        const weight = Math.min(1, Math.max(0, (s - 0.018) * 30));
        if (weight > 0) {
          tintPaint.setAlphaf(shown * weight);
          canvas.drawVertices(mesh.edge, BlendMode.Modulate, tintPaint);
          if (mesh.hatch) canvas.drawVertices(mesh.hatch, BlendMode.Modulate, tintPaint);
        }
        penPaint.setColor(Float32Array.of(inkR, inkG, inkB, shown * Math.min(0.62, 0.2 + s * 5)));
        canvas.drawPath(coarse ? mesh.far.line : mesh.line, penPaint);
        if (top) {
          tintPaint.setAlphaf(shown);
          canvas.drawVertices(top, BlendMode.Modulate, tintPaint);
        }
        canvas.restore();
      }
    }
    const picture = recorder.finishRecordingAsPicture();
    recorder.dispose();
    if (WEB) spent(picture);
    return picture;
  }, [farMeshes, midMeshes, nearMeshes, tops, paints, bands, width, height, focal, inkR, inkG, inkB]);

  // Whatever draws in the worklet above is holding these, as the canvas is.
  useEffect(() => far?.hold(), [far]);
  useEffect(() => mid?.hold(), [mid]);
  useEffect(() => near?.hold(), [near]);
  useEffect(() => marks?.hold(), [marks]);
  useEffect(() => kit?.hold(), [kit]);

  // The whole picture rolls a few degrees into a turn, about the horizon.
  const roll = useDerivedValue(() => [
    { translateX: cx },
    { translateY: horizon.get() },
    { rotate: (bank.get() * Math.PI) / 180 },
    { scale: 1 + Math.abs(bank.get()) * 0.012 },
    { translateX: -cx },
    { translateY: -horizon.get() },
  ]);

  const skyAt = useDerivedValue(() => [{ translateY: horizon.get() }]);
  // Clouds are a long way off: they hardly move as the eye does.
  const drift = useDerivedValue(() => [{ translateX: -(((x.get() * 0.0042) % width) + width) % width }]);

  // The plain in front of the first ridge, seen when the eye stands back from all of it.
  const plainTop = useDerivedValue(() => {
    const ahead = Math.max(FRONT, BAND_M / 2 - z.get());
    const up = altitude(z.get(), zoom.get(), drop.get(), focal);
    return horizon.get() + up * scaleAt(ahead, zoom.get(), focal) - 2;
  });
  const plainHeight = useDerivedValue(() => Math.max(0, height + 80 - plainTop.get()));

  const ringAt = useDerivedValue(() => {
    const at = chosen.get();
    if (!at) return [{ translateX: -999 }, { translateY: -999 }];
    const s = scaleAt(at.depth - z.get(), zoom.get(), focal);
    const up = altitude(z.get(), zoom.get(), drop.get(), focal);
    return [
      { translateX: cx + (at.across - x.get()) * s },
      { translateY: horizon.get() + (up - at.heightM * EXAGGERATION) * s },
      { scale: 0.6 + 0.4 * ring.get() },
    ];
  });
  const beamTo = useDerivedValue(() => {
    const at = beamAt.get();
    if (!at) return [{ translateX: -999 }, { translateY: -999 }];
    const s = scaleAt(at.depth - z.get(), zoom.get(), focal);
    const up = altitude(z.get(), zoom.get(), drop.get(), focal);
    const top = horizon.get() + (up - at.heightM * EXAGGERATION) * s;
    return [{ translateX: cx + (at.across - x.get()) * s }, { translateY: top }, { scaleX: 11 + 9 * beam.get() }, { scaleY: Math.max(40, top + 30) }];
  });

  // A mouse wheel, in a browser: on into the hills and back; sideways, along them; with ctrl (a trackpad pinch), the lens.
  const holder = useRef<ComponentRef<typeof View>>(null);
  const { bounds } = flight;
  useEffect(() => {
    if (!WEB || still) return;
    const element = holder.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const within = (value: number, [low, high]: [number, number]) => Math.min(high, Math.max(low, value));
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      if (event.ctrlKey) zoom.set(within(zoom.get() * Math.exp(-step * 0.01), bounds.zoom));
      else if (event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) x.set(within(x.get() + (event.deltaX || step) * 18, bounds.x));
      else z.set(within(z.get() - step * 22, bounds.z));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [bounds, still, x, z, zoom]);

  const picture = (
    <View
      ref={holder}
      collapsable={false}
      style={styles.fill}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}>
      <Canvas style={styles.fill}>
        <Group transform={roll}>
          <Rect x={-80} y={-80} width={width + 160} height={height + 160}>
            <LinearGradient
              start={vec(0, 0)}
              end={vec(0, Math.max(220, height * 0.46))}
              colors={[sky.top, sky.high, sky.low, sky.horizon]}
              positions={[0, 0.42, 0.8, 1]}
            />
          </Rect>
          <Group transform={skyAt}>
            <Circle cx={width * 0.17} cy={-26} r={150}>
              <RadialGradient c={vec(width * 0.17, -26)} r={150} colors={[`${sky.glow}CC`, `${sky.glow}55`, `${sky.glow}00`]} positions={[0, 0.35, 1]} />
            </Circle>
            <Circle cx={width * 0.17} cy={-26} r={17} color={sky.sun} />
            <Group transform={drift}>
              {kit?.value.clouds.map((cloud, index) => (
                <Path key={index} path={cloud} color={index % 2 ? sky.cloudShade : sky.cloud} opacity={index % 2 ? 0.34 : 0.62} />
              ))}
            </Group>
          </Group>
          <Rect x={-80} y={plainTop} width={width + 160} height={plainHeight} color={land.mist} />

          <Picture picture={scene} />
          {far ? <InUse of={far} /> : null}
          {mid ? <InUse of={mid} /> : null}
          {near ? <InUse of={near} /> : null}
          {marks ? <InUse of={marks} /> : null}

          {kit ? (
            <Group transform={beamTo} opacity={beam}>
              <Path path={kit.value.shaft}>
                <LinearGradient start={vec(0, 0)} end={vec(0, -1)} colors={[`${land.beam}D0`, `${land.beam}50`, land.beamClear]} positions={[0, 0.5, 1]} />
              </Path>
            </Group>
          ) : null}
          {kit ? <InUse of={kit} /> : null}
          <Group transform={ringAt} opacity={ring}>
            <Circle cx={0} cy={0} r={15} style="stroke" strokeWidth={1.6} color={land.ring} />
            <Circle cx={0} cy={0} r={19.5} style="stroke" strokeWidth={0.7} color={land.ring} opacity={0.55} />
            <Circle cx={0} cy={0} r={2.2} color={land.ring} />
          </Group>
          <Rect x={-80} y={-80} width={width + 160} height={height + 160} color={land.mist} opacity={veil} />
        </Group>
      </Canvas>
    </View>
  );
  if (still) return <View pointerEvents="none" style={styles.fill}>{picture}</View>;
  return <GestureDetector gesture={flight.gesture} touchAction="none">{picture}</GestureDetector>;
}

/**
 * In a browser a picture lives in memory the collector cannot see, and a new one
 * is made for every frame that moves: each is given back a few frames after it
 * was made, when nothing can still be drawing it. (A phone's collector is told
 * how big they are, and sees to it.)
 */
const used: SkPicture[] = [];
function spent(picture: SkPicture) {
  used.push(picture);
  while (used.length > 3) used.shift()?.dispose();
}

/** Long thin evening cloud, two screens of it so that it can drift round. */
function cloudBars(width: number): SkPath[] {
  const bars = [
    { at: 0.08, y: -128, w: 0.34, h: 7 },
    { at: 0.3, y: -96, w: 0.22, h: 5 },
    { at: 0.52, y: -150, w: 0.4, h: 9 },
    { at: 0.74, y: -78, w: 0.3, h: 6 },
    { at: 0.9, y: -118, w: 0.18, h: 4 },
  ];
  return bars.map(({ at, y, w, h }, index) => {
    const path = Skia.PathBuilder.Make();
    for (const turn of [0, 1]) {
      const left = (at + turn) * width;
      const long = w * width;
      // Flat underneath, a low swell on top, drawn out to a point at both ends.
      path.moveTo(left, y);
      path.cubicTo(left + long * 0.2, y - h * (1.1 + (index % 3) * 0.3), left + long * 0.46, y - h * 1.5, left + long * 0.62, y - h * 0.8);
      path.cubicTo(left + long * 0.78, y - h * 1.2, left + long * 0.9, y - h * 0.3, left + long, y);
      path.cubicTo(left + long * 0.7, y + h * 0.35, left + long * 0.3, y + h * 0.35, left, y);
      path.close();
    }
    const made = path.detach();
    path.dispose();
    return made;
  });
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
});

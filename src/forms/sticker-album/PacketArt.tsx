import {
  Canvas,
  Fill,
  FractalNoise,
  Group,
  LinearGradient,
  Path,
  Rect,
  Skia,
  vec,
  type SkPath,
} from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';

import { C } from './palette';

/**
 * Foil packet artwork. The outline, crimps and tear are Skia paths; the words
 * on the packet are ordinary text laid over the top by whoever uses it.
 */

/** Teeth along the two crimped ends, like a flow-wrapped packet. */
function crimped(w: number, h: number, ends: 'sides' | 'top-bottom', pad: number): SkPath {
  const path = Skia.PathBuilder.Make();
  const tooth = 5;
  if (ends === 'sides') {
    const count = Math.round((h - pad * 2) / tooth);
    const step = (h - pad * 2) / count;
    path.moveTo(pad, pad);
    path.lineTo(w - pad, pad);
    for (let i = 0; i < count; i++) {
      path.lineTo(w - pad - 3, pad + step * (i + 0.5));
      path.lineTo(w - pad, pad + step * (i + 1));
    }
    path.lineTo(pad, h - pad);
    for (let i = count; i > 0; i--) {
      path.lineTo(pad + 3, pad + step * (i - 0.5));
      path.lineTo(pad, pad + step * (i - 1));
    }
  } else {
    const count = Math.round((w - pad * 2) / tooth);
    const step = (w - pad * 2) / count;
    path.moveTo(pad, pad);
    for (let i = 0; i < count; i++) {
      path.lineTo(pad + step * (i + 0.5), pad + 3);
      path.lineTo(pad + step * (i + 1), pad);
    }
    path.lineTo(w - pad, h - pad);
    for (let i = count; i > 0; i--) {
      path.lineTo(pad + step * (i - 0.5), h - pad - 3);
      path.lineTo(pad + step * (i - 1), h - pad);
    }
  }
  path.close();
  return path.build();
}

/** The line the packet rips along: uneven, but the same every time. */
export function tearPoints(w: number, y: number): [number, number][] {
  const points: [number, number][] = [];
  const steps = 17;
  for (let i = 0; i <= steps; i++) {
    const wobble = Math.sin(i * 2.7) * 3.2 + Math.sin(i * 7.1) * 2.6 + (i / steps) * 5;
    points.push([(w * i) / steps, y + wobble]);
  }
  return points;
}

function tornPath(w: number, h: number, y: number, part: 'top' | 'body'): SkPath {
  const path = Skia.PathBuilder.Make();
  const points = tearPoints(w, y);
  path.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, py]) => path.lineTo(x, py));
  path.lineTo(w, part === 'top' ? 0 : h);
  path.lineTo(0, part === 'top' ? 0 : h);
  path.close();
  return path.build();
}

function tearLine(w: number, y: number): SkPath {
  const path = Skia.PathBuilder.Make();
  tearPoints(w, y).forEach(([x, py], i) => (i === 0 ? path.moveTo(x, py) : path.lineTo(x, py)));
  return path.build();
}

export interface PacketArtProps {
  width: number;
  height: number;
  ends: 'sides' | 'top-bottom';
  /** Draw only the part above or below the tear, `tearAt` down the packet. */
  part?: 'top' | 'body';
  tearAt?: number;
}

const PAD = 1;

export const PacketArt = memo(function PacketArt({
  width: w,
  height: h,
  ends,
  part,
  tearAt = 0,
}: PacketArtProps) {
  const outline = useMemo(() => crimped(w, h, ends, PAD), [w, h, ends]);
  const torn = useMemo(() => (part ? tornPath(w, h, tearAt, part) : undefined), [w, h, part, tearAt]);
  const fibre = useMemo(() => (part ? tearLine(w, tearAt) : null), [w, part, tearAt]);
  const seal = ends === 'sides' ? 15 : 20;
  const ridges = Math.floor(seal / 3.4);
  const long = Math.max(w, h);

  return (
    <Canvas style={{ width: w, height: h }} pointerEvents="none">
      <Group clip={torn}>
        <Group clip={outline}>
          <Fill>
            <LinearGradient
              start={vec(0, 0)}
              end={ends === 'sides' ? vec(w, h * 1.6) : vec(w, h)}
              colors={[C.blueDeep, C.blue, '#1E7FD4', C.cyan]}
              positions={[0, 0.3, 0.66, 1]}
            />
          </Fill>
          {/* Printed stripes. */}
          {[0.12, 0.3, 0.72, 0.9].map((at, i) => (
            <Path
              key={at}
              path={`M${w * at} ${-h * 0.1} l${long * 0.055} 0 l${-h * 0.36} ${h * 1.2} l${-long * 0.055} 0 Z`}
              color={i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.07)'}
            />
          ))}
          {/* Crumpled foil: broad soft noise, then a streak of light. */}
          <Fill blendMode="softLight" opacity={0.75}>
            <FractalNoise freqX={ends === 'sides' ? 0.013 : 0.02} freqY={0.035} octaves={3} seed={11} />
          </Fill>
          <Fill>
            <LinearGradient
              start={vec(0, 0)}
              end={ends === 'sides' ? vec(w * 0.14, h) : vec(w, h * 0.4)}
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.14)', 'rgba(8,20,60,0.26)']}
              positions={[0, 0.2, 0.42, 0.62, 1]}
            />
          </Fill>
          {/* The heat-sealed ends. */}
          {[0, 1].map((end) => {
            const at = (i: number) => (end === 0 ? 4 + i * 3.4 : (ends === 'sides' ? w : h) - 6 - i * 3.4);
            return (
              <Group key={end}>
                <Rect
                  x={ends === 'sides' && end === 1 ? w - seal : 0}
                  y={ends === 'top-bottom' && end === 1 ? h - seal : 0}
                  width={ends === 'sides' ? seal : w}
                  height={ends === 'sides' ? h : seal}
                  color="rgba(255,255,255,0.20)"
                />
                {Array.from({ length: ridges }, (_, i) => (
                  <Group key={i}>
                    <Rect
                      x={ends === 'sides' ? at(i) : 0}
                      y={ends === 'sides' ? 0 : at(i)}
                      width={ends === 'sides' ? 1.1 : w}
                      height={ends === 'sides' ? h : 1.1}
                      color="rgba(255,255,255,0.50)"
                    />
                    <Rect
                      x={ends === 'sides' ? at(i) + 1.1 : 0}
                      y={ends === 'sides' ? 0 : at(i) + 1.1}
                      width={ends === 'sides' ? 1 : w}
                      height={ends === 'sides' ? h : 1}
                      color="rgba(8,24,80,0.34)"
                    />
                  </Group>
                ))}
              </Group>
            );
          })}
          <Path path={outline} style="stroke" strokeWidth={1} color="rgba(255,255,255,0.35)" />
        </Group>
      </Group>
      {fibre ? (
        <>
          <Path path={fibre} style="stroke" strokeWidth={3.4} color="#FFFFFF" />
          <Path path={fibre} style="stroke" strokeWidth={1} color="rgba(20,40,110,0.35)" />
        </>
      ) : null}
    </Canvas>
  );
});

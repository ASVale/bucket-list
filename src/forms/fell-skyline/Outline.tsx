import { memo, useId, useMemo } from 'react';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { OUTLINE_WIDTH_M } from '@/data/terrain/lakes';

import { land, paper } from './palette';
import { chance } from './range/invented';
import { EXAGGERATION, HEIGHT_STEP_M } from './range/model';

/** One top's own outline, worked out for a drawing of a given size. */
export interface Shape {
  width: number;
  height: number;
  /** The line of the ground against the sky. */
  ridge: string;
  /** The same, closed along the foot of the drawing. */
  ground: string;
  /** Pen strokes down the steep ground. */
  hatch: string;
  /** The top itself. */
  top: { x: number; y: number };
  /** Pixels to a metre of height, as drawn. */
  scale: number;
}

/**
 * @param heights the outline as it is kept: steps of HEIGHT_STEP_M, the top in the middle
 * @param lift how many times taller than wide a metre is drawn, where there is room for it
 */
export function shapeOf(heights: ArrayLike<number> | null, width: number, height: number, lift = EXAGGERATION, headroom = 10, foot = 5): Shape | null {
  if (!heights || heights.length < 3) return null;
  const n = heights.length;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < n; i++) {
    low = Math.min(low, heights[i]);
    high = Math.max(high, heights[i]);
  }
  const relief = Math.max((high - low) * HEIGHT_STEP_M, 60);
  // To the same proportions as the skyline, unless that would not go in.
  const scale = Math.min((width / OUTLINE_WIDTH_M) * lift, (height - headroom - foot) / relief);
  const xOf = (i: number) => (i / (n - 1)) * width;
  const yOf = (i: number) => height - foot - (heights[i] - low) * HEIGHT_STEP_M * scale;
  const round = (value: number) => Math.round(value * 10) / 10;

  let ridge = '';
  for (let i = 0; i < n; i++) ridge += `${i ? 'L' : 'M'}${round(xOf(i))} ${round(yOf(i))}`;
  const ground = `${ridge}L${width} ${height}L0 ${height}Z`;

  const metresAcross = OUTLINE_WIDTH_M / (n - 1);
  let hatch = '';
  for (let i = 1; i < n - 1; i++) {
    const fall = (heights[i + 1] - heights[i - 1]) * HEIGHT_STEP_M;
    const steep = Math.abs(fall) / (2 * metresAcross);
    if (steep < 0.42) continue;
    const strokes = steep > 0.8 ? 2 : 1;
    for (let s = 0; s < strokes; s++) {
      const r = chance(`${i}:${s}:${heights[i]}`, 5);
      const x = xOf(i + (s + r * 0.7) / strokes - 0.3);
      const y = yOf(i) + 3 + r * 4;
      const length = Math.min(height * 0.3, (5 + steep * 9) * (0.6 + r * 0.8));
      const lean = (fall > 0 ? -1 : 1) * length * (0.2 + r * 0.16);
      hatch += `M${round(x)} ${round(y)}l${round(lean)} ${round(length)}`;
    }
  }

  const mid = n >> 1;
  return { width, height, ridge, ground, hatch, top: { x: xOf(mid), y: yOf(mid) }, scale };
}

/**
 * Evening sun on a top that has been reached: a wash for its ground, brightest
 * just to the left of the top (where the sun is) and gone a little way down.
 * Put it in the `Defs` of the drawing and fill the ground again with `url(#id)`.
 */
export function SunWash({ id, shape, reach }: { id: string; shape: Shape; reach: number }) {
  const { x, y } = shape.top;
  return (
    <RadialGradient
      id={id}
      cx={x - reach * 0.22}
      cy={y}
      r={reach}
      gradientUnits="userSpaceOnUse"
      gradientTransform={`translate(0 ${y}) scale(1 0.66) translate(0 ${-y})`}>
      <Stop offset="0" stopColor="#FFE9B0" stopOpacity={0.98} />
      <Stop offset="0.5" stopColor="#F3C469" stopOpacity={0.7} />
      <Stop offset="1" stopColor="#E9A050" stopOpacity={0} />
    </RadialGradient>
  );
}

/** A name for a wash that no other drawing on the page has: in a browser they are shared by all of them. */
export const useWashId = (kind: string) => `fell${kind}${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

/** The stones of a cairn, to stand on a top at (0, 0). */
export const CAIRN = 'M-5.5 0.6l1.2-3 3.3-0.6 3.6 0.5 1.5 3.1zM-3.6-3l0.9-2.4 3-0.5 2.6 0.7 0.5 2.3zM-1.9-5.9l0.8-2 1.9-0.3 1.3 0.6 0.2 1.8z';
/** A pennant on its pole, the pole's foot at (0, 0). */
export const POLE = 'M0 1V-15';
export const PENNANT = 'M0.4-15l8.6 2.1-2.6 1.9 2.2 2.3-8.2 1.2z';

interface MarkProps {
  heights: ArrayLike<number> | null;
  width: number;
  height: number;
  done: boolean;
  flagged: boolean;
  /** Fainter: one of the many not yet thought about. */
  quiet?: boolean;
}

/** The little drawing at the head of a row in the log: the thing's own outline, and how it stands. */
export const OutlineMark = memo(function OutlineMark({ heights, width, height, done, flagged, quiet }: MarkProps) {
  const shape = useMemo(() => shapeOf(heights, width, height, EXAGGERATION * 1.5, 13, 3), [heights, width, height]);
  const sun = useWashId('Sun');
  if (!shape) return null;
  // One name for each wash: in a browser these are shared by every drawing on the page.
  const id = done ? 'fellLit' : quiet ? 'fellQuiet' : 'fellShade';
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paper.slate} stopOpacity={done ? 0.55 : quiet ? 0.2 : 0.34} />
          <Stop offset="1" stopColor={paper.slate} stopOpacity={0.02} />
        </LinearGradient>
        {done ? <SunWash id={sun} shape={shape} reach={width * 0.34} /> : null}
      </Defs>
      <Path d={shape.ground} fill={`url(#${id})`} />
      {done ? <Path d={shape.ground} fill={`url(#${sun})`} /> : null}
      <Path d={shape.ridge} fill="none" stroke={paper.ink} strokeWidth={done ? 1.25 : 1.05} strokeLinejoin="round" opacity={quiet && !done ? 0.55 : 0.9} />
      {done ? <Path d={CAIRN} fill={paper.ink} transform={`translate(${shape.top.x} ${shape.top.y}) scale(0.82)`} /> : null}
      {flagged && !done ? (
        <>
          <Path d={POLE} stroke={paper.ink} strokeWidth={1} transform={`translate(${shape.top.x} ${shape.top.y}) scale(0.8)`} />
          <Path d={PENNANT} fill={land.pennant} transform={`translate(${shape.top.x} ${shape.top.y}) scale(0.8)`} />
        </>
      ) : null}
    </Svg>
  );
});

import { DashPathEffect, Group, Path, Text as Letters, type SkFont } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { colour, css, tint, type Paint } from './palette';
import { nestPaths, type Nest } from './sheet';
import { Wash } from './Wash';

export interface HillsProps {
  nest: Nest;
  painted: boolean;
  /** 0 to 1 while it is being coloured in (or 1 to 0, if the brush is lifted too soon). */
  run?: SharedValue<number>;
  /** Units to a point on the screen: what keeps a line as thin as a pen however close it is. */
  px: SharedValue<number>;
  /** Close enough to see how the paint dried, and to read the heights. */
  close: boolean;
  seed: number;
  numbers?: SkFont | null;
  /** Laid over the same hills already drawn blank: only the paint is wanted. */
  over?: boolean;
  /** Where the brush went down, from the middle of the nest. */
  brush?: { x: number; y: number };
}

/** How the time is shared among washes: each starts before the one below it is dry. */
export const washAt = (index: number, of: number) => ({ from: (index / of) * 0.68, takes: 0.32 });

/** One nest of contours, blank or painted. */
export const Hills = memo(function Hills({ nest, painted, run, px, close, seed, numbers, brush, over }: HillsProps) {
  const paths = nestPaths(nest);
  const reach = Math.hypot(nest.size[0], nest.size[1]) * 1.05;
  const start = useMemo(
    () => brush ?? { x: (((seed % 97) / 97) * 1.2 - 0.6) * nest.size[0], y: (((seed % 61) / 61) * 1.2 - 0.6) * nest.size[1] },
    [brush, nest, seed],
  );
  const flat = nest.rings.length <= 2;
  const coloured = painted || !!run;
  const waters = paths.waters();
  const rivers = close || (flat && coloured) ? paths.rivers() : null;
  const washes = useMemo(() => {
    return [
      { path: paths.edge(), paint: tint(0), slip: [0, 0] },
      ...(close || run ? paths.bands() : paths.few.bands()).map(({ level, path }, i) => ({
        path,
        paint: flat ? ([[190, 212, 150], [172, 205, 170]] as const)[i] ?? tint(level) : tint(level),
        // A hand does not stop dead on the line.
        slip: [slipOf(seed, i), slipOf(seed, i + 40)],
      })),
    ] as { path: ReturnType<typeof paths.edge>; paint: Paint; slip: [number, number] }[];
  }, [close, flat, paths, run, seed]);

  const fine = useDerivedValue(() => 0.62 * px.get());
  const thin = useDerivedValue(() => 0.45 * px.get());
  const bold = useDerivedValue(() => 1.15 * px.get());
  const rim = useDerivedValue(() => (painted ? 1.25 : 0.9) * px.get());
  const pool = useDerivedValue(() => 2.6 * px.get());
  const shore = useDerivedValue(() => 0.7 * px.get());
  const inked = useDerivedValue(() => (run ? run.get() : painted ? 1 : 0));
  const pale = useDerivedValue(() => 1 - inked.get());
  const wet = useDerivedValue(() => (run ? Math.max(0, (run.get() - 0.7) / 0.3) : painted ? 1 : 0));
  const dots = useMemo(() => {
    const dash = Math.max(...nest.size) / (close ? 60 : 13);
    return [dash, dash * 0.8];
  }, [close, nest]);
  const steady = useDerivedValue(() => [{ scale: px.get() }]);

  return (
    <Group>
      {over ? null : <Path path={paths.edge()} color={colour.blank} />}
      {coloured && washes.map(({ path, paint, slip }, i) => {
        const spread = Math.max(...nest.size);
        const inner = close || run ? (
          <Wash path={path} paint={paint} brush={start} reach={reach} run={run} {...washAt(i, washes.length)} across={spread * 0.9 + i * 37} pool={close && !run ? pool : undefined} />
        ) : (
          <Path path={path} color={css(paint)} fillType="evenOdd" />
        );
        return i > 0 && close ? <Group key={i} transform={[{ translateX: slip[0] }, { translateY: slip[1] }]}>{inner}</Group> : <Group key={i}>{inner}</Group>;
      })}
      {waters ? (
        <>
          {over ? null : <Path path={waters} color={colour.blank} />}
          {coloured ? <Path path={waters} color={colour.water} opacity={wet} /> : null}
        </>
      ) : null}
      {!painted && !over ? (
        <Group opacity={pale}>
          {close ? (
            <>
              <Path path={paths.fine()} style="stroke" strokeWidth={fine} color={colour.blankLine} />
              <Path path={paths.bold()} style="stroke" strokeWidth={bold} color={colour.blankLine} />
            </>
          ) : flat ? null : <Path path={paths.few.lines()} style="stroke" strokeWidth={thin} color="#94866A" />}
          <Path path={paths.edge()} style="stroke" strokeWidth={rim} color="#7C6E53" strokeCap="round">{flat && !close ? null : <DashPathEffect intervals={dots} />}</Path>
        </Group>
      ) : null}
      {coloured ? (
        <Group opacity={inked}>
          {close ? (
            <>
              <Path path={paths.fine()} style="stroke" strokeWidth={fine} color={colour.contour} opacity={0.82} />
              <Path path={paths.bold()} style="stroke" strokeWidth={bold} color={colour.contour} />
            </>
          ) : <Path path={paths.few.lines()} style="stroke" strokeWidth={thin} color={colour.contour} opacity={0.8} />}
          <Path path={paths.edge()} style="stroke" strokeWidth={rim} color="#4F3B22" strokeJoin="round" />
        </Group>
      ) : null}
      {waters ? <Path path={waters} style="stroke" strokeWidth={close ? shore : thin} color={painted ? colour.waterLine : '#8FA3A2'} /> : null}
      {rivers ? <Path path={rivers} style="stroke" strokeWidth={painted && close ? bold : shore} strokeCap="round" color={painted ? colour.waterLine : '#8FA3A2'} /> : null}
      {close && numbers && !over ? paths.numbers().map(({ x, y, turn, level }) => {
        const text = String(level);
        const half = numbers.measureText(text).width / 2;
        return (
          <Group key={level} transform={[{ translateX: x }, { translateY: y }, { rotate: turn }]}>
            <Group transform={steady}>
              <Letters font={numbers} text={text} x={-half} y={2.6} color={coloured ? css(tint(level)) : colour.blank} style="stroke" strokeWidth={3.4} strokeJoin="round" />
              <Letters font={numbers} text={text} x={-half} y={2.6} color={coloured ? '#6B4320' : '#8B7C5E'} />
            </Group>
          </Group>
        );
      }) : null}
    </Group>
  );
});

/** Up to about 200 m either way, never the same twice. */
function slipOf(seed: number, i: number): number {
  const n = Math.sin(seed * 0.013 + i * 12.9898) * 43758.5453;
  return (n - Math.floor(n) - 0.5) * 18;
}

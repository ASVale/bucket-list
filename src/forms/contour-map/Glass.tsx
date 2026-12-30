import { Circle, Group, LinearGradient, Path, RadialGradient, Skia, SweepGradient, vec } from '@shopify/react-native-skia';
import { memo, useMemo } from 'react';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { Hills } from './Hills';
import { colour } from './palette';
import type { Site } from './parks';
import { ground } from './sheet';

export const GLASS = 76;

/**
 * A park is no bigger than a fingertip on the whole sheet, so a reading glass
 * comes up over the finger to colour under.
 */
export const Glass = memo(function Glass({ site, x, y, finger, run, up, brush, w }: {
  site: Site;
  /** Middle of the lens. */
  x: number;
  y: number;
  finger: { x: number; y: number };
  run: SharedValue<number>;
  /** 0 to 1 as it is lifted into place. */
  up: SharedValue<number>;
  brush?: { x: number; y: number };
  w: number;
}) {
  const r = GLASS;
  const scale = site.plain ? (r * 0.72) / Math.max(...site.nest.size) : (r * 0.8) / Math.hypot(site.nest.size[0], site.nest.size[1] * 0.96);
  // Finer lines than on the sheet: there are as many of them in a smaller space.
  const px = useSharedValue(0.62 / scale);
  const lens = useMemo(() => Skia.Path.MakeFromSVGString(`M${-r} 0A${r} ${r} 0 1 0 ${r} 0A${r} ${r} 0 1 0 ${-r} 0Z`)!, [r]);
  // The handle hangs down to the hand that is holding it.
  const handle = useMemo(() => {
    const turn = Math.atan2(finger.y + 30 - y, finger.x + (x > w / 2 ? 16 : -16) - x);
    return { turn, d: Skia.Path.MakeFromSVGString(`M${r + 12} -5.2Q${r + 34} -8.6 ${r + 62} -7.2Q${r + 78} -6 ${r + 79} 0Q${r + 78} 6 ${r + 62} 7.2Q${r + 34} 8.6 ${r + 12} 5.2Z`)! };
  }, [finger, r, w, x, y]);
  const lift = useDerivedValue(() => [{ translateX: x }, { translateY: y + (1 - up.get()) * 26 }, { scale: 0.72 + 0.28 * up.get() }]);
  const seen = useDerivedValue(() => Math.min(1, up.get() * 1.6));
  return (
    <Group opacity={seen}>
      <Group transform={lift}>
        <Circle cx={9} cy={15} r={r + 13}><RadialGradient c={vec(9, 15)} r={r + 13} colors={['rgba(50,35,15,.5)', 'rgba(50,35,15,.42)', 'rgba(50,35,15,0)']} positions={[0, 0.82, 1]} /></Circle>
        <Group transform={[{ rotate: handle.turn }]}>
          <Path path={handle.d}><LinearGradient start={vec(0, -8)} end={vec(0, 8)} colors={['#8A5A32', '#5B3418', '#2E180A']} /></Path>
          <Path path={handle.d} style="stroke" strokeWidth={0.8} color="#1F1006" />
          <Path path={Skia.Path.MakeFromSVGString(`M${r + 4} -6H${r + 16}V6H${r + 4}Z`)!}><LinearGradient start={vec(0, -6)} end={vec(0, 6)} colors={['#F2DDA0', '#B98B3C', '#6D4A17']} /></Path>
          <Path path={Skia.Path.MakeFromSVGString(`M${r + 22} -4.6Q${r + 42} -6.2 ${r + 64} -4.8`)!} style="stroke" strokeWidth={1.1} strokeCap="round" color="#D9A877" opacity={0.6} />
        </Group>
        <Group clip={lens}>
          <Path path={lens} color={colour.sea} />
          <Group transform={[{ scale }, { translateX: -site.spot.x }, { translateY: -site.spot.y }]}>
            {site.plain ? null : (
              <>
                <Path path={ground.shores()[1]} color={colour.shallows} opacity={0.35} />
                <Path path={ground.shores()[0]} style="stroke" strokeWidth={0.7 / scale} color={colour.seaInk} opacity={0.6} />
              </>
            )}
            {site.plain ? null : <Path path={ground.britain()} color={colour.land} />}
            {site.plain ? null : <Path path={ground.britain()} style="stroke" strokeWidth={1.3 / scale} color={colour.ink} />}
          </Group>
          {site.plain ? <Path path={lens} color={colour.land} /> : null}
          <Group transform={[{ scale }]}>
            <Hills nest={site.nest} painted={false} run={run} px={px} close seed={site.seed} brush={brush} />
          </Group>
          {/* The lens darkens to its edge and catches the window. */}
          <Circle cx={0} cy={0} r={r}><RadialGradient c={vec(0, 0)} r={r} colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0)', 'rgba(40,30,15,.3)']} positions={[0, 0.8, 1]} /></Circle>
          <Path path={Skia.Path.MakeFromSVGString(`M${-r * 0.84} ${-r * 0.2}A${r * 0.86} ${r * 0.86} 0 0 1 ${-r * 0.1} ${-r * 0.86}Q${-r * 0.62} ${-r * 0.62} ${-r * 0.84} ${-r * 0.2}Z`)!} color="#FFFFFF" opacity={0.34} />
        </Group>
        <Circle cx={0} cy={0} r={r + 3.6} style="stroke" strokeWidth={8}>
          <SweepGradient c={vec(0, 0)} colors={['#8C6322', '#5F4013', '#8C6322', '#C99B4A', '#FBEBB6', '#D9AE5C', '#A87A2E', '#8C6322']} />
        </Circle>
        <Circle cx={0} cy={0} r={r + 7.6} style="stroke" strokeWidth={0.8} color="#4A300C" />
        <Circle cx={0} cy={0} r={r - 0.3} style="stroke" strokeWidth={0.8} color="#4A300C" />
        <Circle cx={0} cy={0} r={r + 5.4} style="stroke" strokeWidth={0.7} color="#FFF4CC" opacity={0.55} />
      </Group>
    </Group>
  );
});

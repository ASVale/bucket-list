import { LinearGradient as Fade } from 'expo-linear-gradient';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Metrics } from '../metrics';
import { C, mix } from '../palette';
import { leaf } from '../covers/shapes';

/** Hand-blocked wallpaper: a stripe, and a sprig in every other one. You can only just make it out by this light. */
const paperOf = (width: number, height: number) => {
  let [stripes, sprigs] = ['', ''];
  for (let x = 0, col = 0; x < width; x += 34, col++) {
    if (col % 2) stripes += `M${x} 0H${x + 34}V${height}H${x}Z`;
    else {
      for (let y = 30 + (col % 4) * 24; y < height; y += 96) {
        sprigs += `M${x + 17} ${y + 20}C${x + 15} ${y + 8} ${x + 19} ${y} ${x + 17} ${y - 12}` + [-60, -120, -30, -150].map((turn, at) => leaf(x + 17, y + 12 - Math.floor(at / 2) * 10, 11 - Math.floor(at / 2) * 2, turn, 0.3)).join('');
      }
    }
  }
  return [stripes, sprigs];
};

export const Wall = memo(function Wall({ m }: { m: Metrics }) {
  const [stripes, sprigs] = paperOf(m.width, m.height);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Fade colors={[C.wallTop, C.wall, C.wallLow]} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
      <Svg width={m.width} height={m.height}>
        <Path d={stripes} fill="#FFFFFF" fillOpacity={0.022} />
        <Path d={sprigs} fill="#CFE2C6" fillOpacity={0.05} stroke="#CFE2C6" strokeOpacity={0.05} strokeWidth={0.8} />
      </Svg>
    </View>
  );
});

/** The part of the wall the lamp hangs on. Books go up behind it. */
export const Brow = memo(function Brow({ m }: { m: Metrics }) {
  const here = mix(C.wallTop, C.wall, Math.min(1, m.listTop / m.height / 0.35));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: m.width, height: m.listTop + 18 }}>
      <View style={{ height: m.listTop, overflow: 'hidden' }}><View style={{ height: m.height }}><Wall m={m} /></View></View>
      <Fade colors={[here, `${here}00`]} style={{ height: 18 }} />
    </View>
  );
});

/** What the lamp does to all of it: a pool of light on the left, and the dark coming in from the edges. */
export const Light = memo(function Light({ m }: { m: Metrics }) {
  const [x, y] = [m.lamp.x + 65 * m.lamp.scale, m.lamp.y + 84 * m.lamp.scale];
  const reach = Math.max(m.width * 0.95, m.height * 0.62);
  // Each gradient fills the box it is drawn in, which makes an oval of it on
  // every platform: browsers know nothing of separate `rx` and `ry`.
  const pool = { x: x - reach * 0.8, y: y - reach * 0.95, width: reach * 1.6, height: reach * 1.9 };
  const edge = { x: x + m.width * 0.12 - reach * 1.25, y: y + m.height * 0.14 - reach * 1.4, width: reach * 2.5, height: reach * 2.8 };
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={m.width} height={m.height}>
        <Defs>
          <RadialGradient id="bed-warm" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#FFCF7A" stopOpacity={0.5} />
            <Stop offset="0.16" stopColor="#FFC46B" stopOpacity={0.27} />
            <Stop offset="0.5" stopColor="#FFB45A" stopOpacity={0.12} />
            <Stop offset="1" stopColor="#FFB45A" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="bed-dark" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0.35" stopColor="#050A0D" stopOpacity={0} />
            <Stop offset="1" stopColor="#050A0D" stopOpacity={0.5} />
          </RadialGradient>
        </Defs>
        <Rect {...edge} fill="url(#bed-dark)" />
        <Rect {...pool} fill="url(#bed-warm)" />
      </Svg>
    </View>
  );
});

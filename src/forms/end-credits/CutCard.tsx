import { memo, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { CUE } from './bill';
import type { Look } from './looks';

const n = (value: number) => value.toFixed(1);
/** A run of small numbers, the same each time for the same seed. */
const cutter = (seed: number) => (at: number) => {
  const wild = Math.sin(seed * 971 + at * 12.9898) * 43758.5453;
  return wild - Math.floor(wild);
};
const shape = (points: readonly (readonly [number, number])[]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/**
 * The paper a name is printed on: cut with scissors and not quite square, with
 * one thing cut or ruled on it. What is cut from the darker paper may run behind
 * the name, which can be read on both; the hot colour keeps to the edges.
 * `bordered`: it has the title card's own frame on it, which needs no other.
 */
export const CutCard = memo(function CutCard({ look, width: w, height: h, bordered = false }: { look: Look; width: number; height: number; bordered?: boolean }) {
  const id = `cut${useId().replace(/\W/g, '')}`;
  const r = cutter(look.seed);
  const slip = Math.min(3.4, h * 0.04);
  const outline = shape([
    [r(1) * slip, r(2) * slip], [w - r(3) * slip, r(4) * slip], [w - r(5) * slip, h - r(6) * slip], [r(7) * slip, h - r(8) * slip],
  ]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={w} height={h}>
        <Defs><ClipPath id={id}><Path d={outline} /></ClipPath></Defs>
        <G clipPath={`url(#${id})`}>
          <Rect width={w} height={h} fill={look.ground} />
          {bordered && (look.touch === 'frame' || look.touch === 'edge') ? null : <Cut look={look} w={w} h={h} r={r} />}
        </G>
      </Svg>
    </View>
  );
});

/** The cue mark is what is pressed: nothing with a hard edge of its own is centred on it. */
function Cut({ look: { touch, shade, accent, ink }, w, h, r }: { look: Look; w: number; h: number; r: (at: number) => number }) {
  switch (touch) {
    case 'moon': return <Circle cx={w - 30 - r(10) * 16} cy={h * (0.5 + r(11) * 0.34)} r={Math.min(h * 0.74, w * 0.36)} fill={shade} />;
    case 'bars':
      return (
        <G>
          {[0, 1, 2, 3].map((at) => {
            const [x, wide, long] = [w - CUE - 18 - at * 27 - r(12 + at) * 8, 13 + r(20 + at) * 6, h * (0.3 + r(30 + at) * 0.55)];
            return <Path key={at} d={shape([[x - 2, -2], [x + wide, -2], [x + wide - 1 - r(40 + at) * 3, long], [x + r(50 + at) * 2, long - 3 + r(60 + at) * 6]])} fill={shade} />;
          })}
        </G>
      );
    case 'rays':
      return (
        <G>
          {[0, 1, 2, 3, 4].map((at) => {
            const [from, to] = [1.03 + at * 0.115, 1.03 + at * 0.115 + 0.05 + r(12 + at) * 0.02].map((turn) => turn * Math.PI);
            return <Path key={at} d={shape([[w - 8, h + 6], [w - 8 + Math.cos(from) * w, h + 6 + Math.sin(from) * w], [w - 8 + Math.cos(to) * w, h + 6 + Math.sin(to) * w]])} fill={shade} />;
          })}
        </G>
      );
    case 'foot': {
      const end = w * (0.42 + r(10) * 0.4);
      return <Path d={shape([[-2, h - 7 - r(11) * 2], [end, h - 6 - r(12) * 2], [end - 5, h + 2], [-2, h + 2]])} fill={accent} />;
    }
    case 'edge': return <Path d={shape([[-2, -2], [6 + r(10) * 5, -2], [6 + r(11) * 5, h + 2], [-2, h + 2]])} fill={accent} />;
    case 'slant': {
      const [top, foot] = [w * (0.6 + r(10) * 0.16), w * (0.5 + r(11) * 0.16)];
      return <Path d={shape([[top, -2], [w + 2, -2], [w + 2, h + 2], [foot, h + 2]])} fill={shade} />;
    }
    case 'frame': return <Rect x={5.5} y={5.5} width={w - 11} height={h - 11} fill="none" stroke={ink} strokeOpacity={0.62} strokeWidth={1.1} />;
    case 'rings': return <G>{[10, 26, 42, 58].map((radius) => <Circle key={radius} cx={w - CUE - 62} cy={h} r={radius} fill="none" stroke={shade} strokeWidth={8} />)}</G>;
    case 'hills':
      return (
        <G>
          {[0, 1, 2].map((at) => <Ellipse key={at} cx={w * (0.3 + at * 0.3) + r(12 + at) * 40} cy={h + 4} rx={w * (0.19 + r(20 + at) * 0.07)} ry={Math.min(64, h * 0.42) * (0.6 + r(30 + at) * 0.5)} fill={shade} />)}
        </G>
      );
  }
}

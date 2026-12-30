import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { seedOf } from './Drawn';
import type { Box } from './layout';
import { C } from './palette';

const n = (value: number) => value.toFixed(1);

/**
 * The room round the screen on an iPad: curtains drawn back, and the backs of
 * the seats against the light. All of it is lit by the screen and nothing else,
 * so everything gets darker the further it is from it.
 */
export const Auditorium = memo(function Auditorium({ width, height, screen, heads }: { width: number; height: number; screen: Box; heads: number }) {
  const [right, floor] = [screen.x + screen.w, screen.y + screen.h];
  const room = height - floor;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} aria-hidden>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="ec-spill" gradientUnits="userSpaceOnUse" cx={screen.x + screen.w / 2} cy={floor - screen.h * 0.4} rx={screen.w * 0.86} ry={screen.h * 0.86}>
            <Stop offset="0" stopColor="#3A2F1C" />
            <Stop offset="0.62" stopColor="#1A140C" />
            <Stop offset="1" stopColor={C.room} />
          </RadialGradient>
          <LinearGradient id="ec-fold" x1="0" x2="1" y1="0" y2="0">
            <Stop offset="0" stopColor="#120406" />
            <Stop offset="0.3" stopColor="#4B1219" />
            <Stop offset="0.46" stopColor="#6E1F25" />
            <Stop offset="0.62" stopColor="#3A0D13" />
            <Stop offset="1" stopColor="#0D0304" />
          </LinearGradient>
          <LinearGradient id="ec-drop" x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor={C.room} stopOpacity={0.92} />
            <Stop offset="0.35" stopColor={C.room} stopOpacity={0.3} />
            <Stop offset="1" stopColor={C.room} stopOpacity={0.5} />
          </LinearGradient>
          <LinearGradient id="ec-floor" x1="0" x2="0" y1="0" y2="1">
            <Stop offset="0" stopColor="#241B10" />
            <Stop offset="0.5" stopColor="#0C0906" />
            <Stop offset="1" stopColor={C.room} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill={C.room} />
        <Rect width={width} height={height} fill="url(#ec-spill)" />
        <Rect x={0} y={floor + 8} width={width} height={room} fill="url(#ec-floor)" />
        <Curtain from={screen.x - 9} to={0} floor={floor + 14} />
        <Curtain from={right + 9} to={width} floor={floor + 14} />
        <Rect width={width} height={floor + 16} fill="url(#ec-drop)" />
        {/* The black masking round the screen, and the light that gets past its edge. */}
        <Rect x={screen.x - 9} y={screen.y - 9} width={screen.w + 18} height={screen.h + 18} fill="#020201" />
        <Rect x={screen.x - 1} y={screen.y - 1} width={screen.w + 2} height={screen.h + 2} fill={C.screen} stroke="#3B3426" strokeWidth={0.8} />
        <Seats width={width} top={floor + room * 0.3} size={room * 0.42} middle={screen.x + screen.w / 2} reach={screen.w * 0.72} heads={0} row={1} />
        <Seats width={width} top={floor + room * 0.6} size={room * 0.62} middle={screen.x + screen.w / 2} reach={screen.w * 0.66} heads={heads} row={2} />
      </Svg>
    </View>
  );
});

/** Velvet in folds, from beside the screen out to the wall: narrow where it is gathered, wider as it hangs free. */
function Curtain({ from, to, floor }: { from: number; to: number; floor: number }) {
  const way = Math.sign(to - from);
  const span = Math.abs(to - from);
  const folds: { x: number; w: number; dim: number; hem: number }[] = [];
  let at = 0;
  for (let i = 0; at < span; i += 1) {
    const w = 13 + seedOf(`fold${i}${way}`) * 17;
    folds.push({ x: way > 0 ? from + at : from - at - w, w, dim: Math.min(0.86, 0.12 + at / 150), hem: seedOf(`hem${i}${way}`) * 5 });
    at += w * 0.88;
  }
  return (
    <G>
      {folds.reverse().map(({ x, w, dim, hem }) => {
        const d = `M${n(x)} 0 H${n(x + w)} C${n(x + w + 1.5)} ${n(floor * 0.4)} ${n(x + w - 2)} ${n(floor * 0.7)} ${n(x + w)} ${n(floor - hem)} Q${n(x + w / 2)} ${n(floor + 6 - hem)} ${n(x)} ${n(floor - hem * 0.4)}Z`;
        return (
          <G key={x}>
            <Path d={d} fill="url(#ec-fold)" />
            <Path d={d} fill={C.room} fillOpacity={dim} />
          </G>
        );
      })}
    </G>
  );
}

/** A row of seat backs seen from behind, each a little different from years of being sat in. */
function Seats({ width, top, size, middle, reach, heads, row }: { width: number; top: number; size: number; middle: number; reach: number; heads: number; row: number }) {
  const w = size * 1.18;
  const first = middle - w * (Math.ceil(middle / w) + (heads === 1 ? 0.5 : 0));
  const count = Math.ceil((width - first) / w) + 1;
  const taken = Array.from({ length: heads }, (_, at) => middle + (at - (heads - 1) / 2) * w);
  return (
    <G>
      {taken.map((x, at) => <Head key={x} x={x + (heads > 1 ? (at ? -4 : 5) : 0)} y={top + 4} size={size * 0.4} lean={heads > 1 ? (at ? -5 : 8) : 0} hair={at} />)}
      {Array.from({ length: count }, (_, at) => {
        const x = first + at * w;
        const c = x + w / 2;
        const lit = Math.max(0, 1 - Math.abs(c - middle) / reach);
        const sag = (seedOf(`seat${row}-${at}`) - 0.5) * 3;
        const [l, r] = [x + w * 0.045, x + w * 0.955];
        const crest = `M${n(l)} ${n(top + size * 0.46)} C${n(l)} ${n(top + size * 0.1)} ${n(l + w * 0.1)} ${n(top + 3)} ${n(l + w * 0.27)} ${n(top + 1)} Q${n(c)} ${n(top - 3 + sag)} ${n(r - w * 0.27)} ${n(top + 1)} C${n(r - w * 0.1)} ${n(top + 3)} ${n(r)} ${n(top + size * 0.1)} ${n(r)} ${n(top + size * 0.46)}`;
        return (
          <G key={at}>
            <Path d={`${crest} V${n(top + size * 2)} H${n(l)}Z`} fill={row === 1 ? '#0E0A07' : '#070504'} stroke="#C9A978" strokeOpacity={0.04 + lit * 0.12} strokeWidth={0.9} />
            <Path d={crest} fill="none" stroke="#C9A978" strokeOpacity={0.08 + lit * (row === 1 ? 0.34 : 0.46)} strokeWidth={row === 1 ? 0.9 : 1.3} />
            {/* The number plate on the back. */}
            <Ellipse cx={c} cy={top + size * 0.3} rx={size * 0.075} ry={size * 0.05} fill="none" stroke="#C9A978" strokeOpacity={0.05 + lit * 0.2} strokeWidth={0.8} />
          </G>
        );
      })}
    </G>
  );
}

/** Somebody in the row in front. Two of them lean together. */
function Head({ x, y, size, lean, hair }: { x: number; y: number; size: number; lean: number; hair: number }) {
  const s = size;
  // One cropped, one with it up in a bun that has started to come down.
  const outline = hair
    ? `M${-s * 0.9} ${s * 0.9} C${-s * 0.7} ${s * 0.4} ${-s * 0.34} ${s * 0.44} ${-s * 0.33} ${s * 0.14} C${-s * 0.56} ${-s * 0.1} ${-s * 0.6} ${-s * 0.72} ${-s * 0.22} ${-s * 0.94} C${-s * 0.34} ${-s * 1.26} ${s * 0.3} ${-s * 1.34} ${s * 0.24} ${-s * 0.94} C${s * 0.62} ${-s * 0.7} ${s * 0.56} ${-s * 0.1} ${s * 0.34} ${s * 0.12} C${s * 0.35} ${s * 0.44} ${s * 0.7} ${s * 0.4} ${s * 0.9} ${s * 0.9}`
    : `M${-s} ${s * 0.9} C${-s * 0.82} ${s * 0.36} ${-s * 0.32} ${s * 0.46} ${-s * 0.32} ${s * 0.1} C${-s * 0.5} ${s * 0.02} ${-s * 0.55} ${-s * 0.2} ${-s * 0.5} ${-s * 0.3} C${-s * 0.56} ${-s * 1.06} ${s * 0.56} ${-s * 1.08} ${s * 0.5} ${-s * 0.3} C${s * 0.56} ${-s * 0.2} ${s * 0.5} ${s * 0.02} ${s * 0.33} ${s * 0.1} C${s * 0.32} ${s * 0.46} ${s * 0.82} ${s * 0.36} ${s} ${s * 0.9}`;
  return (
    <G transform={`translate(${n(x)} ${n(y)}) rotate(${lean})`}>
      <Path d={outline} fill="#060403" stroke="#D8B987" strokeOpacity={0.5} strokeWidth={1.2} />
    </G>
  );
}

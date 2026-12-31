import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { ScarfArt, scarfOf } from '../art/Scarf';
import { useArtId, useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/** One on its hook. Each swings by its own amount. */
function Hung({ left, top, sway, press, children }: { left: number; top: number; sway: number; press: SharedValue<number>; children: React.ReactNode }) {
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${press.get() * sway}deg` }] }));
  return <Animated.View style={[styles.hung, { left, top }, swing]}>{children}</Animated.View>;
}

/** The manila tag that keeps the hook for the next one. */
function HookTag({ item, width, height }: { item: ItemView; width: number; height: number }) {
  const name = shortTitle(item);
  const room = height - 20;
  const fitting = (letters: number) => room / (Math.max(4, letters) * 0.47);
  // On two lines where one would be too small to read.
  const longest = Math.max(...name.split(' ').map((word) => word.length));
  const two = longest < name.length && fitting(name.length) < 11;
  const size = two ? Math.min(width * 0.42, fitting(longest)) : Math.min(width * 0.52, fitting(name.length));
  return (
    <View style={{ width, height }}>
      <Svg width={width + 5} height={height + 6} style={styles.art}>
        <Path d={`M${width / 2} -9Q${width / 2 + 3} -2 ${width / 2} 7`} stroke="#6B5630" strokeWidth={1} fill="none" />
        <Path d={`M${width * 0.26} 0H${width * 0.74}L${width} 9V${height}L0 ${height - 0.8}V9Z`} fill="#1E1408" opacity={0.26} transform="translate(2.5 3)" />
        <Path d={`M${width * 0.26} 0H${width * 0.74}L${width} 9V${height}L0 ${height - 0.8}V9Z`} fill="#E6CF9F" />
        <Path d={`M${width * 0.28} 0.8H${width * 0.72}`} stroke="#FFF3D3" strokeWidth={1} />
        <Circle cx={width / 2} cy={7} r={3.3} fill="#B3402B" />
        <Circle cx={width / 2} cy={7} r={1.6} fill="#5B4A2B" />
      </Svg>
      <View style={[styles.turned, { width: height - 14, height: width, left: (width - height + 14) / 2, top: 14 + (height - 14 - width) / 2 }]}>
        <Words face={font.barlow.bold} size={Math.max(8.5, size)} colour="#3F3018" lines={2} leading={1.02} align="center" caps>{name}</Words>
      </View>
    </View>
  );
}

/** Football grounds: the clubhouse rail, with the last few scarves and an empty hook. */
export function ScarfRailMiniature({ collection, stats, next, done = [], compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('club');
  const name = setName(collection.title, {
    width: width - (compact ? 14 : 20), height: (compact ? 30 : 38) * k, ratio: 0.48, leading: 1.12, min: compact ? 12 : 15, max: (compact ? 25 : 32) * k, lines: 2,
  });
  const board = Math.round(name.lines * name.size * 1.12 + (compact ? 19 : 22) * k);
  const rail = compact ? 6 : 8;
  const hooks = compact ? 4 : 5;
  const pitch = (width - (compact ? 8 : 12)) / hooks;
  const scarfW = pitch * 0.8;
  const top = board + rail - 3;
  const room = height - top - 7;
  const empty = next ? Math.min(hooks - 1, compact ? 2 : 3) : -1;
  const scarves = done.slice(0, hooks - (next ? 1 : 0));
  let used = 0;
  return (
    <View style={[styles.wall, { width, height }]}>
      <View style={styles.clip}>
        <Svg width={width} height={height}>
          <Defs>
            <Pattern id={`${id}b`} width={26} height={16} patternUnits="userSpaceOnUse">
              <Rect width={26} height={16} fill="#BDB197" />
              <Path d="M0.6 0.6H25.2V7.2H0.6Z" fill="#DDD3BB" />
              <Path d="M-12 8.6H12.4V15.2H-12ZM13.8 8.6H38V15.2H13.8Z" fill="#D5CAB0" />
              <Path d="M1 1.2H25M14.4 9.2H26M0 9.2H12" stroke="#F0E8D3" strokeWidth={0.7} />
            </Pattern>
            <Pattern id={`${id}p`} width={15} height={80} patternUnits="userSpaceOnUse">
              <Rect width={15} height={80} fill="#74172A" />
              <Rect width={1} height={80} fill="#3D0812" />
              <Rect x={1} width={0.8} height={80} fill="#A5394E" />
            </Pattern>
            <LinearGradient id={`${id}r`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#A87546" />
              <Stop offset="0.3" stopColor="#7B5230" />
              <Stop offset="1" stopColor="#3F2511" />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={height} fill={`url(#${id}b)`} />
          <Rect width={width} height={board} fill={`url(#${id}p)`} />
          <Rect y={board - 2.4} width={width} height={2} fill="#C9A441" />
          <Rect y={board - 2.4} width={width} height={0.7} fill="#F0D58A" />
          <Rect y={board + rail} width={width} height={6} fill="#2A1A0A" opacity={0.2} />
          <Rect y={board} width={width} height={rail} fill={`url(#${id}r)`} />
        </Svg>
      </View>
      <View style={[styles.sign, { height: board - 2, paddingHorizontal: compact ? 8 : 11 }]}>
        <Words face={font.anton.regular} size={name.size} set colour="#F4ECD6" leading={1.12} lines={2} caps track={0.5}>{name.text}</Words>
        <Words face={font.mono.medium} size={compact ? 10 : 11} colour="#F0D58A" leading={1.3}>{compact ? shortProgress(stats) : progressLine(stats, collection.wording)}</Words>
      </View>
      {Array.from({ length: hooks }, (_, i) => {
        const left = (compact ? 4 : 6) + i * pitch + (pitch - scarfW) / 2;
        if (i === empty && next) {
          return <Hung key="next" left={left} top={top + 11} sway={11} press={press}><HookTag item={next} width={scarfW} height={room * (compact ? 0.82 : 0.7)} /></Hung>;
        }
        const item = scarves[used++];
        if (!item) return null;
        return (
          <Hung key={item.id} left={left} top={top} sway={i % 2 ? -4 - i : 5 - i} press={press}>
            <ScarfArt look={scarfOf(item, i)} width={scarfW} height={room * [1, 0.92, 0.97, 0.89, 0.95][i]} />
          </Hung>
        );
      })}
      <Svg width={width} height={height} style={styles.pegs}>
        {Array.from({ length: hooks }, (_, i) => {
          const x = (compact ? 4 : 6) + (i + 0.5) * pitch;
          return (
            <Path key={i} d={`M${x - 2.6} ${board + rail * 0.45}a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0`} fill="#D9B45A" stroke="#6B4A12" strokeWidth={0.7} />
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { borderRadius: 2.5, boxShadow: '3px 9px 14px rgba(40,24,14,0.36), 0px 2px 2px rgba(40,24,14,0.3)' },
  clip: { ...StyleSheet.absoluteFill, borderRadius: 2.5, overflow: 'hidden' },
  sign: { justifyContent: 'center' },
  hung: { position: 'absolute', transformOrigin: 'top' },
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  turned: { position: 'absolute', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '90deg' }] },
  pegs: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
});

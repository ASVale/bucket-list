import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { ScarfArt, scarfOf } from '../art/Scarf';
import { artUnit, useArtId, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/** One on its hook. Each swings by its own amount. */
function Hung({ left, top, sway, press, children }: { left: number; top: number; sway: number; press: SharedValue<number>; children: React.ReactNode }) {
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${press.get() * sway}deg` }] }));
  return <Animated.View style={[styles.hung, { left, top }, swing]}>{children}</Animated.View>;
}

/** Football grounds: the clubhouse rail with a scarf on every hook, the latest first. */
export function ScarfRailMiniature({ collection, done = [], ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('club');
  const u = artUnit(width, height);
  // The panelling: claret, or the clubhouse's green.
  const [board1, groove, edge] = ours ? ['#164A34', '#0A2A1C', '#3F7A5E'] : ['#74172A', '#3D0812', '#A5394E'];
  const name = setName(collection.title, { width: width - 20 * u, height: height * 0.4, ratio: 0.48, leading: 1.12, min: 12, max: 38 * u * k, lines: 2 });
  const board = Math.round(name.lines * name.size * 1.12 + 7 * u);
  const rail = 7 * u;
  const hooks = Math.max(4, Math.round(width / 42));
  const pitch = (width - 10) / hooks;
  const scarfW = pitch * 0.8;
  const top = board + rail - 3;
  const room = height - top - 6;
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
              <Rect width={15} height={80} fill={board1} />
              <Rect width={1} height={80} fill={groove} />
              <Rect x={1} width={0.8} height={80} fill={edge} />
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
      <View style={[styles.sign, { height: board - 2, paddingHorizontal: 10 * u }]}>
        <Words face={font.anton.regular} size={name.size} set colour="#F4ECD6" leading={1.12} lines={2} caps track={0.5}>{name.text}</Words>
      </View>
      {Array.from({ length: hooks }, (_, i) => {
        // The clubs' own colours, and no names on them. A hook still waiting has one off the shelf.
        const look = scarfOf(done[i] ?? { id: `${collection.id}/${i}`, title: '', status: 'todo' }, i);
        return (
          <Hung key={i} left={5 + i * pitch + (pitch - scarfW) / 2} top={top} sway={i % 2 ? -4 - i : 5 - i} press={press}>
            <ScarfArt look={{ ...look, words: '' }} width={scarfW} height={room * [1, 0.92, 0.97, 0.89, 0.95][i % 5]} />
          </Hung>
        );
      })}
      <Svg width={width} height={height} style={styles.pegs}>
        {Array.from({ length: hooks }, (_, i) => {
          const x = 5 + (i + 0.5) * pitch;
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
  pegs: { position: 'absolute', left: 0, top: 0, pointerEvents: 'none' },
});

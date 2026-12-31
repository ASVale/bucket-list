import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { FlameRing, PanArt, TRIVET } from '../art/Pan';
import { artUnit, useArtId, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/** Recipes: the ring that is lit, a pan on it, and the tiles behind with the list's name. Held down, the gas goes up. */
export function HobMiniature({ collection, next, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('hob');
  const u = artUnit(width, height);
  const name = setName(collection.title, { width: width - 20 * u, height: height * 0.4, ratio: 0.54, leading: 1.02, min: 12, max: 32 * u * k, lines: 2 });
  const wall = Math.round(Math.max(height * 0.38, name.lines * name.size * 1.02 + 13 * u));
  const hob = height - wall;
  const ring = Math.min(hob * 1.02, width * 0.56);
  const ringX = 5;
  const ringY = wall + (hob - ring) / 2 - 1;
  const pan = ring * 0.86;
  const tile = 20 * u;
  // The ring that is not lit, and the two knobs under it.
  const rest = { x: (ringX + ring + width) / 2, r: Math.min(hob * 0.27, (width - ringX - ring) * 0.36) };
  const knob = Math.max(4.5, hob * 0.085);
  const knobY = height - 8 - knob;
  const restY = (wall + knobY - knob) / 2 + 1;
  const [glaze, grout, shine] = ours ? ['#1F4D3C', '#14372A', '#4B7B69'] : ['#DDE6D8', '#C6D2C2', '#F6FAF2'];
  const gas = useAnimatedStyle(() => ({ opacity: 0.86 + press.get() * 0.14, transform: [{ scale: 1 + press.get() * 0.09 }] }));
  return (
    <View style={{ width, height }}>
      <View style={[styles.stands, { width, height }]} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id={`${id}t`} width={tile} height={tile} patternUnits="userSpaceOnUse">
            <Rect width={tile} height={tile} fill={grout} />
            <Rect x={0.7} y={0.7} width={tile - 1.4} height={tile - 1.4} rx={1} fill={glaze} />
            <Path d={`M1.7 ${tile - 2}V1.7H${tile - 2}`} stroke={shine} strokeWidth={0.9} fill="none" />
          </Pattern>
          <LinearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#34383D" />
            <Stop offset="0.35" stopColor="#1B1E22" />
            <Stop offset="1" stopColor="#101214" />
          </LinearGradient>
        </Defs>
        <Path d={`M3 0H${width - 3}Q${width} 0 ${width} 3V${wall + 4}H0V3Q0 0 3 0Z`} fill={`url(#${id}t)`} />
        <Path d={`M0 ${wall}H${width}V${height - 8}Q${width} ${height} ${width - 8} ${height}H8Q0 ${height} 0 ${height - 8}Z`} fill="#8C9298" />
        <Path d={`M1.4 ${wall + 1.4}H${width - 1.4}V${height - 8.4}Q${width - 1.4} ${height - 1.8} ${width - 8} ${height - 1.8}H8Q1.4 ${height - 1.8} 1.4 ${height - 8.4}Z`} fill={`url(#${id}g)`} />
        <Path d={`M0 ${wall + 0.5}H${width}`} stroke="#E9EDF0" strokeWidth={1.1} />
        <Path d={`M${width * 0.52} ${wall + 2}L${width * 0.3} ${height - 2}H${width * 0.42}L${width * 0.64} ${wall + 2}Z`} fill="#FFFFFF" opacity={0.045} />
      </Svg>
      <View style={[styles.words, { height: wall, paddingHorizontal: 10 * u, paddingBottom: 2 }]}>
        <Words face={font.fraunces.semiboldItalic} size={name.size} set colour={ours ? '#F6F0E2' : '#22302A'} leading={1.02} lines={2}>{name.text}</Words>
      </View>
      <View style={{ position: 'absolute', left: ringX, top: ringY, width: ring, height: ring }}>
        <Svg width={ring} height={ring} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Circle cx={50} cy={50} r={47} fill="#0B0D0F" />
          <Circle cx={50} cy={50} r={47} fill="none" stroke="#41464C" strokeWidth={1.4} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, gas]}><FlameRing size={ring} /></Animated.View>
        <Svg width={ring} height={ring} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
          <Path d={TRIVET} stroke="#050607" strokeWidth={5.4} strokeLinecap="round" />
          <Path d={TRIVET} stroke="#4A5056" strokeWidth={1.4} strokeLinecap="round" transform="translate(-0.8 -0.9)" />
        </Svg>
        <View style={{ position: 'absolute', left: (ring - pan) / 2, top: (ring - pan) / 2 }}>
          <PanArt size={pan} title={next?.title ?? collection.title} turn={320} />
        </View>
      </View>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Circle cx={rest.x} cy={restY} r={rest.r} fill="#0B0D0F" stroke="#41464C" strokeWidth={1} />
        <Circle cx={rest.x} cy={restY} r={rest.r * 0.42} fill="#23272B" stroke="#555B61" strokeWidth={1} />
        <G transform={`translate(${rest.x - rest.r} ${restY - rest.r}) scale(${rest.r / 50})`}>
          <Path d={TRIVET} stroke="#050607" strokeWidth={6} strokeLinecap="round" />
          <Path d={TRIVET} stroke="#4A5056" strokeWidth={1.8} strokeLinecap="round" transform="translate(-1 -1.1)" />
        </G>
        {[-1, 1].map((side) => {
          const x = rest.x + side * knob * 1.7;
          const lit = side < 0;
          return (
            <G key={side}>
              <Circle cx={x} cy={knobY} r={knob} fill="#2A2E33" stroke={lit ? '#E4572E' : '#6A7076'} strokeWidth={1.3} />
              <Path d={lit ? `M${x - knob * 0.1} ${knobY + knob * 0.1}L${x + knob * 0.6} ${knobY - knob * 0.55}` : `M${x} ${knobY}V${knobY - knob * 0.8}`} stroke="#F6F0E2" strokeWidth={1.8} strokeLinecap="round" />
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  stands: { position: 'absolute', borderRadius: 7, boxShadow: '3px 9px 14px rgba(30,30,26,0.34), 0px 2px 2px rgba(30,30,26,0.3)' },
  words: { justifyContent: 'center' },
});

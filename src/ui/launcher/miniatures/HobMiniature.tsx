import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Pattern, Rect, Stop } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { FlameRing, PanArt, tapePath, TRIVET } from '../art/Pan';
import { useArtId, useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress } from '../format';
import type { MiniatureProps } from '../types';

/** Recipes: the ring that is lit, what is on it, and the tiles behind. Held down, the gas goes up. */
export function HobMiniature({ collection, stats, next, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const id = useArtId('hob');
  const name = setName(collection.title, {
    width: width - (compact ? 16 : 24), height: (compact ? 32 : 44) * k, ratio: 0.52, leading: 1.06, min: compact ? 12 : 14, max: (compact ? 19 : 25) * k, lines: 2,
  });
  const wall = Math.round(Math.max(compact ? 40 : 52, name.lines * name.size * 1.06 + (compact ? 21 : 26) * k));
  const hob = height - wall;
  const ring = Math.min(hob * (compact ? 1.06 : 1.02), width * (compact ? 0.62 : 0.6));
  const ringX = compact ? 4 : 5;
  const ringY = wall + (hob - ring) / 2 - (compact ? 1 : 2);
  const pan = ring * 0.86;
  const gas = useAnimatedStyle(() => ({ opacity: 0.86 + press.get() * 0.14, transform: [{ scale: 1 + press.get() * 0.09 }] }));
  const side = ringX + ring + 2;
  const tapeW = width - side + 3;
  const dish = next ? setName(next.title, { width: tapeW - 12, height: 52 * k, ratio: 0.53, leading: 1.08, min: 10.5, max: 14.5 * k, lines: 4 }) : null;
  const tapeH = dish ? dish.lines * dish.size * 1.08 + 9 : 0;
  const knob = compact ? 8 : 10;
  const knobs = compact ? [width - 15] : [side + 14, side + 42];
  const knobY = compact ? wall + hob * 0.3 : height - 21;
  return (
    <View style={{ width, height }}>
      <View style={[styles.stands, { width, height }]} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id={`${id}t`} width={compact ? 19 : 24} height={compact ? 19 : 24} patternUnits="userSpaceOnUse">
            <Rect width={24} height={24} fill="#C6D2C2" />
            <Rect x={0.7} y={0.7} width={compact ? 17.6 : 22.6} height={compact ? 17.6 : 22.6} rx={1} fill="#DDE6D8" />
            <Path d={compact ? 'M1.6 17V1.6H17' : 'M1.8 22V1.8H22'} stroke="#F6FAF2" strokeWidth={0.9} fill="none" />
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
      <View style={[styles.words, { height: wall, paddingHorizontal: compact ? 8 : 12, paddingBottom: compact ? 2 : 3 }]}>
        <Words face={font.fraunces.semiboldItalic} size={name.size} set colour="#22302A" leading={1.06} lines={2}>{name.text}</Words>
        <Words face={font.mono.medium} size={compact ? 10 : 11} colour="#3E5047" leading={1.3}>{compact ? shortProgress(stats) : progressLine(stats, collection.wording)}</Words>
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
          <PanArt size={pan} title={next?.title ?? collection.title} turn={compact ? 318 : 322} />
        </View>
      </View>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {knobs.map((x, i) => {
          const lit = i === 0;
          return (
            <Path key={x} d={`M${x - knob} ${knobY}a${knob} ${knob} 0 1 0 ${knob * 2} 0a${knob} ${knob} 0 1 0 ${-knob * 2} 0`} fill="#2A2E33" stroke={lit ? '#E4572E' : '#6A7076'} strokeWidth={1.3} />
          );
        })}
        {knobs.map((x, i) => (
          <Path key={`m${x}`} d={i === 0 ? `M${x - knob * 0.1} ${knobY + knob * 0.1}L${x + knob * 0.6} ${knobY - knob * 0.55}` : `M${x} ${knobY}V${knobY - knob * 0.8}`} stroke="#F6F0E2" strokeWidth={2} strokeLinecap="round" />
        ))}
      </Svg>
      {compact || !dish ? null : (
        <View style={[styles.tape, { left: side - 6, top: wall + Math.max(6, (hob - 34 - tapeH) / 2), width: tapeW, height: tapeH }]}>
          <Svg width={tapeW + 4} height={tapeH + 5} style={StyleSheet.absoluteFill}>
            <Path d={tapePath(tapeW, tapeH, 3)} fill="#000000" opacity={0.4} transform="translate(1.5 2.5)" />
            <Path d={tapePath(tapeW, tapeH, 3)} fill="#FFE14D" />
            <Path d={`M2 ${tapeH * 0.36}L${tapeW - 2} ${tapeH * 0.33}`} stroke="#FFF3A8" strokeWidth={1.2} strokeOpacity={0.7} />
          </Svg>
          <Words face={font.gochi.regular} size={dish.size} set colour="#2A2412" leading={1.08} lines={4} style={{ paddingLeft: 7, paddingRight: 4 }}>{dish.text}</Words>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stands: { position: 'absolute', borderRadius: 7, boxShadow: '3px 9px 14px rgba(30,30,26,0.34), 0px 2px 2px rgba(30,30,26,0.3)' },
  words: { justifyContent: 'center' },
  tape: { position: 'absolute', justifyContent: 'center', transform: [{ rotate: '-3deg' }] },
});

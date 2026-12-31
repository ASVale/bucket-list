import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { artUnit, useArtId, useLettering } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

const SHADOW = '#2B1D14';
const LINE = '#F2E7CC';

/** Each on a drawing 40 wide and 60 tall. */
const HAMMER = {
  shaft: 'M17 16L23 16L24.5 55Q20 58.5 15.5 55Z',
  head: 'M4 15Q7 5 19 5L27 5L27 7L35 7L35 17L27 17L27 16L17 16Q10 11 4 15Z',
};
const WRENCH = 'M13 4Q5 9 7 18Q9 25 15 27L14.5 53Q20 59 25.5 53L25 27Q31 25 33 18Q35 9 27 4L26 15L20 19L14 15Z';
const DRIVER = {
  handle: 'M14.5 6Q20 2 25.5 6L26.5 24Q26 29 22.5 31L17.5 31Q14 29 13.5 24Z',
  blade: 'M18.4 31L21.6 31L21.6 50L23.5 57L16.5 57L18.4 50Z',
};

/** Jobs: a square of pegboard with tools on it. Held down, the hammer swings on its hook. */
export function ShadowBoardMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const holes = useArtId('pegs');
  const name = setName(collection.title, { width: width - 32, height: height * 0.42, ratio: 0.72, leading: 1.04, min: 8.5, max: 25 * u * k, lines: 3 });
  const signH = Math.max(height * 0.34, name.lines * name.size * 1.04 + 13 * u);
  const room = height - signH - 21;
  const toolH = Math.min(80, room);
  const toolW = (toolH * 2) / 3;
  const top = signH + 11 + (room - toolH) / 2;
  const gap = (width - 22 - toolW * 3) / 2;
  const at = (index: number) => 11 + index * (toolW + gap);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${-3 + press.get() * 17}deg` }] }));
  const outlined = { fill: SHADOW, stroke: LINE, strokeWidth: 2, strokeLinejoin: 'round' } as const;
  const box = { position: 'absolute', top, width: toolW, height: toolH } as const;
  return (
    <View style={[styles.board, { width, height }]}>
      <View style={styles.clip}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Defs>
            <Pattern id={holes} patternUnits="userSpaceOnUse" width={13} height={13}>
              <Circle cx={6.5} cy={7.1} r={1.8} fill="#E6C48F" />
              <Circle cx={6.5} cy={6.5} r={1.7} fill="#4A3118" />
            </Pattern>
          </Defs>
          <Rect width={width} height={height} fill={`url(#${holes})`} />
        </Svg>
        {height < 150 ? null : <Grain opacity={0.25} frequency={0.8} blendMode="srcOver" style={styles.grain} />}
      </View>

      <View style={[styles.sign, { height: signH }, ours && styles.second]}>
        <Text allowFontScaling={false} numberOfLines={3} style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.04 }]}>
          {name.text}
        </Text>
      </View>

      <View style={[box, { left: at(0) }]}>
        <Svg width={toolW} height={toolH} viewBox="0 0 40 60">
          <Path d={HAMMER.shaft} {...outlined} />
          <Path d={HAMMER.head} {...outlined} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, styles.hung, swing]}>
          <Svg width={toolW} height={toolH} viewBox="0 0 40 60">
            <Path d={HAMMER.shaft} fill="#C98B45" stroke="#6B3F17" strokeWidth={0.9} />
            <Path d="M18.6 17L19 54" stroke="#EDBE7C" strokeWidth={1.4} />
            <Path d={HAMMER.head} fill="#AEB6BC" stroke="#3C444A" strokeWidth={0.9} />
            <Path d="M9 11Q13 7 20 7L33 8.5" fill="none" stroke="#F2F6F8" strokeWidth={1.3} />
          </Svg>
        </Animated.View>
      </View>
      <View style={[box, { left: at(1) }]}>
        <Svg width={toolW} height={toolH} viewBox="0 0 40 60">
          <Path d={WRENCH} {...outlined} />
          <Circle cx={14} cy={29.5} r={2} fill="#D5DADD" stroke="#5B6166" strokeWidth={0.6} />
          <Circle cx={26} cy={29.5} r={2} fill="#D5DADD" stroke="#5B6166" strokeWidth={0.6} />
        </Svg>
      </View>
      <View style={[box, { left: at(2) }]}>
        <Svg width={toolW} height={toolH} viewBox="0 0 40 60">
          <Path d={DRIVER.handle} {...outlined} />
          <Path d={DRIVER.blade} {...outlined} />
          <Path d={DRIVER.blade} fill="#AEB6BC" stroke="#3C444A" strokeWidth={0.8} />
          <Path d={DRIVER.handle} fill="#C8322B" stroke="#6E130E" strokeWidth={0.9} />
          <Path d="M17.5 7.5L17 27M23 7.5L23.4 27" stroke="#F09A8E" strokeWidth={1.2} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    borderRadius: 4,
    backgroundColor: '#C39A63',
    boxShadow: '0px 1px 0px #8B6433, 3px 8px 14px rgba(50,30,8,0.36)',
  },
  clip: { ...StyleSheet.absoluteFill, borderRadius: 4, overflow: 'hidden' },
  grain: { opacity: 0.28 },
  sign: {
    marginTop: 8,
    marginHorizontal: 9,
    paddingHorizontal: 4,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D4F3C',
    borderWidth: 1,
    borderColor: '#0E3024',
    boxShadow: 'inset 0px 0px 0px 1px rgba(242,231,204,0.4), 0px 2px 3px rgba(30,16,4,0.45)',
  },
  second: { backgroundColor: '#2C6E9E', borderColor: '#1A4567' },
  title: {
    fontFamily: font.stencil.bold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    textAlign: 'center',
    color: LINE,
    includeFontPadding: false,
  },
  hung: { transformOrigin: '50% 20%' },
});

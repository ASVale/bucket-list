import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { artUnit, useLettering } from '../art/Words';
import { setName, textFact } from '../format';
import type { MiniatureProps } from '../types';

const CREAM = '#F6E9C9';
const RED = '#A3162A';
const GREEN = '#0B4F3C';

/** Pubs: a round beer mat with a glass ring on it. Held down, it spins under the finger. */
export function BeerMatMiniature({ collection, latest, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const size = Math.min(width, height);
  const r = size / 2;
  const u = artUnit(size * 1.33, size);
  // Where the mat is round the first and last of several lines have less room than the middle.
  const tight = { ratio: 0.5, leading: 1, min: 10.5, max: 34 * u * k, fewer: 0.88 };
  const two = setName(collection.title, { ...tight, width: size * 0.7, height: size * 0.5, lines: 2 });
  const more = setName(collection.title, { ...tight, width: size * 0.68, height: size * 0.56, lines: 4 });
  const name = two.text === collection.title && (two.size >= more.size * 0.85 || more.text !== collection.title) ? two : more;
  const last = textFact(latest, 'colour') ?? RED;
  const colour = ours ? (last === GREEN ? RED : GREEN) : last;
  const mat = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-6 + press.get() * 16}deg` }, { scale: 1 - press.get() * 0.02 }],
  }));
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[styles.mat, { width: size, height: size, borderRadius: r, backgroundColor: colour }, mat]}>
        <View style={[styles.clip, { borderRadius: r }]}>
          {size < 150 ? null : <Grain opacity={0.3} frequency={0.7} blendMode="srcOver" style={styles.board} />}
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            {/* The ring a wet glass left, not quite closed. */}
            <Path
              d={`M${r * 1.5} ${r * 0.1}A${r * 0.62} ${r * 0.62} 0 1 1 ${r * 1.12} ${r * 0.16}`}
              fill="none"
              stroke="#1E0E04"
              strokeWidth={4}
              strokeLinecap="round"
              opacity={0.17}
            />
          </Svg>
        </View>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Circle cx={r} cy={r} r={r - 5.5} fill="none" stroke={CREAM} strokeWidth={2} />
          <Circle cx={r} cy={r} r={r - 9.5} fill="none" stroke={CREAM} strokeWidth={0.8} />
        </Svg>
        <Text allowFontScaling={false} style={[styles.title, { fontSize: name.size, lineHeight: name.size, maxWidth: size * 0.8 }]} numberOfLines={4}>
          {name.text}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  mat: {
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '1px 2px 0px #C9B78F, 4px 10px 14px rgba(40,28,10,0.38)',
  },
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  board: { opacity: 0.3 },
  title: {
    fontFamily: font.barlow.bold,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: CREAM,
    textAlign: 'center',
    includeFontPadding: false,
  },
});

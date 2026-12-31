import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useLettering } from '../art/Words';
import { BLANK, HAND_ROOM, progressLine, setName, shortProgress, shortTitle, textFact } from '../format';
import type { MiniatureProps } from '../types';

const CREAM = '#F6E9C9';

/** Pubs: a round beer mat with a glass ring on it. Held down, it spins under the finger. */
export function BeerMatMiniature({ collection, stats, next, latest, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const size = Math.min(width, height);
  const r = size / 2;
  // Where the mat is round the first and last lines have less room than the middle.
  const tight = { ratio: 0.48, leading: 1.05, min: compact ? 10.5 : 14, max: (compact ? 20 : 25) * k };
  const two = setName(collection.title, { ...tight, width: size * 0.68, height: size * 0.36, lines: 2 });
  const name = two.text !== collection.title
    ? setName(collection.title, { ...tight, width: size * 0.66, height: size * 0.42, lines: 3 }) : two;
  const colour = textFact(latest, 'colour') ?? '#A3162A';
  const mat = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-6 + press.get() * 16}deg` }, { scale: 1 - press.get() * 0.02 }],
  }));
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[styles.mat, { width: size, height: size, borderRadius: r, backgroundColor: colour }, mat]}>
        <View style={[styles.clip, { borderRadius: r }]}>
          {compact ? null : (
            <Grain opacity={0.3} frequency={0.7} blendMode="srcOver" style={styles.board} />
          )}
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
        <Text allowFontScaling={false}
          style={[
            styles.title,
            { fontSize: name.size, lineHeight: name.size * 1.05, maxWidth: size * 0.76, letterSpacing: name.lines > 1 ? 0.2 : 0.6 },
          ]}
          numberOfLines={3}>
          {name.text}
        </Text>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.progress} numberOfLines={1}>
          {compact ? shortProgress(stats) : progressLine(stats, collection.wording)}
        </Text>
        {compact ? null : (
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.next, { maxWidth: size * 0.72 }]} numberOfLines={2}>
            {next ? `next: ${shortTitle(next)}` : BLANK}
          </Text>
        )}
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
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: CREAM,
    textAlign: 'center',
    includeFontPadding: false,
  },
  progress: { fontFamily: font.mono.medium, fontSize: 11, lineHeight: 15, color: CREAM },
  next: {
    fontFamily: font.caveat.bold,
    fontSize: 19,
    lineHeight: 19,
    paddingHorizontal: HAND_ROOM,
    color: '#FFE9A8',
    textAlign: 'center',
    marginTop: 5,
    transform: [{ rotate: '-3deg' }],
  },
});

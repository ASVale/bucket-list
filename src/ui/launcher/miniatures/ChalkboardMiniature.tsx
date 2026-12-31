import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { squiggle } from '../../sketch/paths';
import { useLettering } from '../art/Words';
import { BLANK, fitSize, HAND_ROOM, progressLine, setName, shortProgress } from '../format';
import type { MiniatureProps } from '../types';

/** Recipes: a small oak-framed chalkboard. Held down, the chalk rolls along its ledge. */
export function ChalkboardMiniature({ collection, stats, next, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const board = useAnimatedStyle(() => ({
    transform: [{ rotate: '1.4deg' }, { scale: 1 - press.get() * 0.025 }],
  }));
  const chalk = useAnimatedStyle(() => ({
    transform: [{ translateX: press.get() * 26 }, { rotate: `${press.get() * 8}deg` }],
  }));
  const inner = width - (compact ? 28 : 40);
  const line = inner - HAND_ROOM * 2;
  if (compact) {
    const { text, size } = setName(collection.title, { width: line, height: height - 42 * k, ratio: 0.37, leading: 1, min: 13.5, max: 27 * k, lines: 3 });
    return (
      <Animated.View style={[{ width, height }, board]}>
        <View style={[styles.frame, styles.smallFrame]}>
          <View style={[styles.board, styles.smallBoard]}>
            <Text allowFontScaling={false}
              style={[styles.title, styles.smallTitle, { fontSize: size, lineHeight: size }]}
              numberOfLines={3}>
              {text}
            </Text>
            <Text maxFontSizeMultiplier={PAINTED} style={[styles.progress, styles.smallProgress]} numberOfLines={1}>
              {shortProgress(stats)}
            </Text>
          </View>
        </View>
        <View style={styles.ledge} />
        <Animated.View style={[styles.chalk, styles.smallChalk, chalk]} />
      </Animated.View>
    );
  }
  const name = setName(collection.title, { width: line, height: height - 120 * k, ratio: 0.38, leading: 0.96, min: 16, max: 34 * k, lines: 3 });
  return (
    <Animated.View style={[{ width, height }, board]}>
      <View style={styles.frame}>
        <View style={styles.board}>
          <Text allowFontScaling={false}
            style={[styles.title, { textAlign: 'center', fontSize: name.size, lineHeight: name.size * (name.lines > 1 ? 0.96 : 1.2) }]}
            numberOfLines={3}>
            {name.text}
          </Text>
          <Svg width={inner * 0.7} height={7} style={styles.squiggle}>
            <Path
              d={squiggle(inner * 0.7, 7)}
              fill="none"
              stroke="#FF9EB5"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </Svg>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.progress} numberOfLines={1}>
            {progressLine(stats, collection.wording)}
          </Text>
          <View style={[styles.special, !next && styles.noSpecial]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.specialLabel}>{next ? 'up next' : BLANK}</Text>
            <Text allowFontScaling={false}
              style={[
                styles.specialText,
                { fontSize: fitSize(next?.title ?? '', line * 1.5, 0.42, 16, 20 * k) },
              ]}
              numberOfLines={2}>
              {next ? next.title : BLANK}
            </Text>
          </View>
          <Grain opacity={0.22} frequency={0.5} blendMode="srcOver" style={styles.dust} />
        </View>
      </View>
      <View style={styles.ledge} />
      <Animated.View style={[styles.chalk, chalk]} />
      <View style={styles.pinkChalk} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: {
    flex: 1,
    backgroundColor: '#6B4423',
    borderRadius: 5,
    padding: 8,
    paddingBottom: 12,
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderColor: '#91643A',
    boxShadow: '3px 9px 14px rgba(50,34,14,0.34)',
  },
  board: {
    flex: 1,
    backgroundColor: '#25332E',
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 9,
    boxShadow: 'inset 0px 2px 12px rgba(0,0,0,0.6)',
    overflow: 'hidden',
  },
  dust: { opacity: 0.35 },
  smallFrame: { padding: 6, paddingBottom: 9 },
  smallBoard: { paddingHorizontal: 5 },
  smallTitle: { textAlign: 'center' },
  smallProgress: { fontSize: 17, lineHeight: 20, marginTop: 3 },
  smallChalk: { left: 10, width: 20, height: 5 },
  title: { fontFamily: font.caveat.bold, color: '#F4F1E8', includeFontPadding: false, paddingHorizontal: HAND_ROOM },
  squiggle: { marginTop: -2, marginBottom: 2 },
  progress: { fontFamily: font.caveat.bold, fontSize: 19, lineHeight: 23, color: '#BFD3C9', paddingHorizontal: HAND_ROOM },
  special: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#FFE28A',
    borderRadius: 8,
    paddingHorizontal: 9 - HAND_ROOM,
    paddingVertical: 2,
    marginTop: 5,
    transform: [{ rotate: '-1.5deg' }],
  },
  noSpecial: { borderColor: 'transparent' },
  specialLabel: {
    fontFamily: font.caveat.bold,
    fontSize: 15,
    lineHeight: 16,
    paddingHorizontal: HAND_ROOM,
    color: '#BFD3C9',
    textAlign: 'center',
  },
  specialText: {
    fontFamily: font.caveat.bold,
    lineHeight: 19,
    paddingHorizontal: HAND_ROOM,
    color: '#FFE28A',
    textAlign: 'center',
  },
  ledge: {
    position: 'absolute',
    left: -3,
    right: -3,
    bottom: -4,
    height: 9,
    borderRadius: 2,
    backgroundColor: '#8A5C33',
    boxShadow: '1px 3px 4px rgba(50,34,14,0.4)',
  },
  chalk: {
    position: 'absolute',
    left: 20,
    bottom: 4,
    width: 30,
    height: 6,
    borderRadius: 2.5,
    backgroundColor: '#F4F1E8',
  },
  pinkChalk: {
    position: 'absolute',
    right: 24,
    bottom: 4,
    width: 16,
    height: 6,
    borderRadius: 2.5,
    backgroundColor: '#FF9EB5',
  },
});

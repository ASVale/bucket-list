import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { squiggle } from '../../sketch/paths';
import { artUnit, useLettering } from '../art/Words';
import { HAND_ROOM, setName } from '../format';
import type { MiniatureProps } from '../types';

/** Recipes: a small oak-framed chalkboard. Held down, the chalk rolls along its ledge. */
export function ChalkboardMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const board = useAnimatedStyle(() => ({
    transform: [{ rotate: '1.4deg' }, { scale: 1 - press.get() * 0.025 }],
  }));
  const chalk = useAnimatedStyle(() => ({
    transform: [{ translateX: press.get() * 26 }, { rotate: `${press.get() * 8}deg` }],
  }));
  const u = artUnit(width, height);
  const inner = width - 16 * u - 10;
  const { text, size } = setName(collection.title, { width: inner - HAND_ROOM * 2, height: height - 44 * u, ratio: 0.39, leading: 0.96, min: 14, max: 46 * u * k, lines: 3, fewer: 0.88 });
  const under = Math.min(inner * 0.8, 120 * u);
  return (
    <Animated.View style={[{ width, height }, board]}>
      <View style={[styles.frame, { padding: 7 * u, paddingBottom: 10 * u }]}>
        <View style={styles.board}>
          <Text allowFontScaling={false} style={[styles.title, { fontSize: size, lineHeight: size * 0.96 }, ours && styles.yellow]} numberOfLines={3}>
            {text}
          </Text>
          <Svg width={under} height={7} style={styles.squiggle}>
            <Path d={squiggle(under, 7)} fill="none" stroke={ours ? '#9BE7C4' : '#FF9EB5'} strokeWidth={2} strokeLinecap="round" />
          </Svg>
          {height < 150 ? null : <Grain opacity={0.22} frequency={0.5} blendMode="srcOver" style={styles.dust} />}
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
    paddingHorizontal: 5,
    boxShadow: 'inset 0px 2px 12px rgba(0,0,0,0.6)',
    overflow: 'hidden',
  },
  dust: { opacity: 0.35 },
  title: { fontFamily: font.caveat.bold, color: '#F4F1E8', textAlign: 'center', includeFontPadding: false, paddingHorizontal: HAND_ROOM },
  yellow: { color: '#FFE28A' },
  squiggle: { marginTop: 1 },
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
    width: 26,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#F4F1E8',
  },
  pinkChalk: {
    position: 'absolute',
    right: 24,
    bottom: 4,
    width: 15,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FF9EB5',
  },
});

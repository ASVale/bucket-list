import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { decoFrame, DecoRule, FilmStrip, GOLD, LAMP, rays } from '../art/FilmStrip';
import { artUnit, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/** Films: a length of the last reel, cut through the title card. Held down, the credits roll a little. */
export function CreditsMiniature({ collection, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const edge = Math.round(11 * u);
  const inner = height - edge * 2;
  const lead = 7;
  const card = width - lead * 2;
  const name = setName(collection.title, { width: card - 38 * u, height: inner - 34 * u, ratio: 0.67, leading: 1.06, min: 10.5, max: 32 * u * k, lines: 4, fewer: 0.88 });
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -7 }] }));
  const step = 5 * u;
  const corner = 15 * u;
  return (
    <View style={{ width, height, transform: [{ rotate: '-1.2deg' }] }}>
      <FilmStrip width={width} height={height} edge={edge} frames={[[lead, card]]} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={decoFrame(lead + 6, edge + 5, card - 12, inner - 10, step)} fill="none" stroke={GOLD} strokeOpacity={0.95} strokeWidth={0.9} />
        <Path d={decoFrame(lead + 8.5, edge + 7.5, card - 17, inner - 15, step)} fill="none" stroke={GOLD} strokeOpacity={0.4} strokeWidth={0.6} />
        <Path
          d={[[false, false], [true, false], [false, true], [true, true]].map(([right, foot]) => rays(lead + (right ? card - corner : corner), edge + (foot ? inner - corner + 1 : corner - 1), 7 * u, right, foot)).join('')}
          stroke={GOLD} strokeWidth={0.8} strokeLinecap="round" strokeOpacity={0.85}
        />
        {/* A scratch that has been through the projector since the first night. */}
        <Path d={`M${lead + card * 0.71} ${edge + 2}L${lead + card * 0.713} ${height - edge - 2}`} stroke="#F6F1E2" strokeOpacity={0.1} strokeWidth={0.7} />
      </Svg>
      <View style={[styles.frame, { left: lead, width: card, top: edge, height: inner }]}>
        <Animated.View style={[styles.credits, roll]}>
          <Words face={font.cinzel.bold} size={name.size} set colour={LAMP} leading={1.06} lines={4} align="center" track={0.4} style={{ maxWidth: card - 26 * u }}>{name.text}</Words>
          <View style={{ marginTop: 3 * u }}><DecoRule width={Math.min(card * 0.62, 150)} /></View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', overflow: 'hidden' },
  credits: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
});

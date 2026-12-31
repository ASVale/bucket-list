import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { decoFrame, DecoRule, FilmStrip, GOLD, LAMP, rays } from '../art/FilmStrip';
import { useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress } from '../format';
import type { MiniatureProps } from '../types';

/**
 * Films: a length of the last reel, cut through the title card. The next one is
 * on the frame after it. Held down, the credits roll a little.
 */
export function CreditsMiniature({ collection, stats, next, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const edge = compact ? 11 : 14;
  const inner = height - edge * 2;
  // The compact strip is cut mid-frame at both ends, so its one card can be as wide as it likes.
  const lead = compact ? 7 : 9;
  const second = compact ? 0 : Math.round(width * 0.27);
  const card = width - lead * 2 - second - (second ? 6 : 0);
  const after = lead + card + 6;
  const frames: [number, number][] = second ? [[lead, card], [after, second]] : [[lead, card]];
  const name = setName(collection.title, {
    width: card - (compact ? 50 : 60), height: inner - (compact ? 33 : 52) * k, ratio: 0.67, leading: 1.08, min: compact ? 10.5 : 12, max: (compact ? 18 : 23) * k, lines: 2,
  });
  const roll = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -7 }] }));
  const over = stats !== null && stats.total > 0 && stats.todo === 0;
  const step = compact ? 5 : 7;
  const nextName = next ? setName(next.title, { width: second - 12, height: inner - 34 * k, ratio: 0.7, leading: 1.1, min: 8.5, max: 12 * k, lines: 3 }) : null;
  return (
    <View style={{ width, height, transform: [{ rotate: '-1.2deg' }] }}>
      <FilmStrip width={width} height={height} edge={edge} frames={frames} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={decoFrame(lead + 6, edge + 5, card - 12, inner - 10, step)} fill="none" stroke={GOLD} strokeOpacity={0.95} strokeWidth={0.9} />
        <Path d={decoFrame(lead + 8.5, edge + 7.5, card - 17, inner - 15, step)} fill="none" stroke={GOLD} strokeOpacity={0.4} strokeWidth={0.6} />
        <Path
          d={[[false, false], [true, false], [false, true], [true, true]].map(([right, foot]) => rays(lead + (right ? card - 15 : 15), edge + (foot ? inner - 14 : 14), compact ? 7 : 11, right, foot)).join('')}
          stroke={GOLD} strokeWidth={0.8} strokeLinecap="round" strokeOpacity={0.85}
        />
        {/* A scratch that has been through the projector since the first night. */}
        <Path d={`M${lead + card * 0.71} ${edge + 2}L${lead + card * 0.713} ${height - edge - 2}`} stroke="#F6F1E2" strokeOpacity={0.1} strokeWidth={0.7} />
      </Svg>
      <View style={[styles.frame, { left: lead, width: card, top: edge, height: inner }]}>
        <Animated.View style={[styles.credits, roll]}>
          <Words face={font.cinzel.bold} size={name.size} set colour={LAMP} leading={1.08} lines={2} align="center" track={0.4} style={{ maxWidth: card - (compact ? 34 : 44) }}>{name.text}</Words>
          <View style={{ marginVertical: compact ? 1 : 3 }}><DecoRule width={Math.min(card * 0.62, 150)} /></View>
          <Words face={font.bodoni.semiboldItalic} size={compact ? 11.5 : 13.5} colour="#D9D0B9" align="center">
            {compact ? shortProgress(stats) : progressLine(stats, collection.wording)}
          </Words>
        </Animated.View>
      </View>
      {second ? (
        <View style={[styles.frame, { left: after, width: second, top: edge, height: inner }]}>
          <Animated.View style={[styles.credits, roll]}>
            {over || !next ? (
              <Words face={font.bodoni.semiboldItalic} size={17} colour={LAMP} align="center">{over ? 'The End' : ''}</Words>
            ) : (
              <>
                <Words face={font.bodoni.semiboldItalic} size={11.5} colour={GOLD} align="center">next</Words>
                <Words face={font.cinzel.bold} size={nextName!.size} set colour={LAMP} leading={1.1} lines={3} align="center" style={{ marginTop: 3 }}>{nextName!.text}</Words>
              </>
            )}
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', overflow: 'hidden' },
  credits: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
});

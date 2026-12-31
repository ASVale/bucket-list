import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { G } from 'react-native-svg';

import { DRY, RING, WET } from '@/forms/water-map/palette';
import { font } from '@/theme/fonts';

import { Buoy, Deep, Relief } from '../art/Relief';
import { Shade } from '../art/Shade';
import { useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/** How far the water comes up when the chart is held down. */
const TIDE = 9;

/** Swims: a slab of the stone chart, dry but for the seas that have been swum, standing in deep water. Held down, the tide comes in. */
export function WaterMapMiniature({ collection, stats, next, done = [], compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const name = setName(collection.title, {
    width: width - (compact ? 14 : 24), height: (compact ? 29 : 38) * k, ratio: 0.5, leading: 1.04, min: compact ? 12 : 15, max: (compact ? 17 : 23) * k, lines: 2,
  });
  const lines = Math.round(name.lines * name.size * 1.04);
  const water = lines + (compact ? 31 : next ? 53 : 36) * k;
  const chart = height - water + 6;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -TIDE }] }));
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <View style={[styles.slab, { width, height }]}>
        <Relief width={width} height={chart} done={done} share={stats && stats.total ? stats.done / stats.total : 0} next={next} buoy={compact ? 13 : 19} />
        <View style={styles.edge} />
        <Animated.View style={[styles.water, { top: height - water }, rise]}>
          <Deep width={width} height={water + TIDE} wave={compact ? 11 : 15} />
          {compact || !next || next.lat !== undefined ? null : (
            <Svg width={27} height={27} viewBox="-11 -11 22 22" style={styles.float}><G transform="rotate(-14)"><Buoy /></G></Svg>
          )}
          <View style={[styles.words, { top: compact ? 9 : 11 }]}>
            <Words face={font.barlow.bold} size={name.size} set colour={WET.cream} leading={1.04} lines={2} track={0.5} caps align="center">{name.text}</Words>
            <Words face={font.mono.medium} size={compact ? 10 : 11} colour={WET.sand} leading={1.35}>{compact ? shortProgress(stats) : progressLine(stats, collection.wording)}</Words>
            {compact || !next ? null : <Words face={font.barlow.bold} size={13} colour={RING.glow} leading={1.25}>{`Next: ${shortTitle(next)}`}</Words>}
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slab: { borderRadius: 4, overflow: 'hidden', backgroundColor: DRY.land },
  // The light along the top of the slab, and its own thickness.
  edge: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(255,252,244,0.85)' },
  water: { position: 'absolute', left: 0, right: 0 },
  float: { position: 'absolute', right: 8, top: -20 },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});

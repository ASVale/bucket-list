import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { DRY, WET } from '@/forms/water-map/palette';
import { font } from '@/theme/fonts';

import { Deep, Relief } from '../art/Relief';
import { Shade } from '../art/Shade';
import { artUnit, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/** How far the water comes up when the chart is held down. */
const TIDE = 9;

/** Swims: a slab of the stone chart, dry but for the seas that have been swum, standing in deep water. Held down, the tide comes in. */
export function WaterMapMiniature({ collection, stats, done = [], width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const name = setName(collection.title, { width: width - 20 * u, height: height * 0.42, ratio: 0.5, leading: 1, min: 12, max: 32 * u * k, lines: 2 });
  const water = Math.round(name.lines * name.size + 25 * u);
  const chart = height - water + 6;
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * -TIDE }] }));
  return (
    <View style={{ width, height }}>
      <Shade width={width} height={height} />
      <View style={[styles.slab, { width, height }]}>
        <Relief width={width} height={chart} done={done} share={stats && stats.total ? stats.done / stats.total : 0} buoy={height < 150 ? 13 : 19} />
        <View style={styles.edge} />
        <Animated.View style={[styles.water, { top: height - water }, rise]}>
          <Deep width={width} height={water + TIDE} wave={13 * u} />
          <View style={[styles.words, { top: 11 * u, height: water - 15 * u }]}>
            <Words face={font.barlow.bold} size={name.size} set colour={WET.cream} leading={1} lines={2} track={0.4} caps align="center">{name.text}</Words>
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
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
});

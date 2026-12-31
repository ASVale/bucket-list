import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { BrownParcel, WrappedGift } from '../art/Parcel';
import { useLettering, Words } from '../art/Words';
import { progressLine, setName, shortProgress, shortTitle } from '../format';
import type { MiniatureProps } from '../types';

/**
 * Presents: a parcel still in its brown paper with the list's name on the label,
 * and two that are wrapped sitting on it. Held down, it gets a shake.
 */
export function ParcelMiniature({ collection, stats, next, done = [], compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const giftH = compact ? 34 : 50;
  const boxTop = giftH - (compact ? 7 : 9);
  const boxH = height - boxTop;
  const labelW = width * (compact ? 0.88 : 0.83);
  const name = setName(collection.title, {
    width: labelW - (compact ? 24 : 32), height: (compact ? 32 : 46) * k, ratio: 0.5, leading: 1.02, min: compact ? 13 : 16, max: (compact ? 20 : 27) * k, lines: 2,
  });
  const labelH = Math.min(boxH - 18, name.lines * name.size * 1.02 + (compact ? 21 : 44) * k);
  const shake = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(press.get() * 9.42) * 2.2}deg` }] }));
  // Nothing wrapped yet, nothing on top: the pile says how it stands.
  const wrapped = Math.min(2, done.length);
  const cut = compact ? 9 : 12;
  const line = progressLine(stats, collection.wording);
  return (
    <Animated.View style={[{ width, height, transformOrigin: 'bottom' }, shake]}>
      <View style={{ position: 'absolute', left: 0, top: boxTop }}><BrownParcel width={width} height={boxH} side={compact ? 7 : 11} stringAt={0.86} /></View>
      {wrapped > 0 ? (
        <View style={{ position: 'absolute', left: width * 0.07, top: 6, transform: [{ rotate: '-2.5deg' }] }}>
          <WrappedGift width={width * 0.4} height={giftH - 5} paper={1} />
        </View>
      ) : null}
      {wrapped > 1 ? (
        <View style={{ position: 'absolute', left: width * 0.53, top: compact ? 10 : 15, transform: [{ rotate: '3deg' }] }}>
          <WrappedGift width={width * 0.27} height={giftH - (compact ? 10 : 14)} paper={2} />
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: width * 0.05, top: boxTop + (boxH - labelH) / 2 - (compact ? 0 : 1), width: labelW, height: labelH, transform: [{ rotate: '-1.8deg' }] }}>
        <Svg width={labelW + 5} height={labelH + 6} style={styles.art}>
          <Path d={`M${cut} 0H${labelW}V${labelH}H${cut}L0 ${labelH - cut}V${cut}Z`} fill="#2A1807" opacity={0.3} transform="translate(2 3)" />
          <Path d={`M${cut} 0H${labelW}V${labelH}H${cut}L0 ${labelH - cut}V${cut}Z`} fill="#F8F0DC" />
          <Path d={`M${cut + 1.5} 3H${labelW - 3}V${labelH - 3}H${cut + 1.5}L3 ${labelH - cut - 1.5}V${cut + 1.5}Z`} fill="none" stroke="#B3261E" strokeWidth={1.1} />
          <Circle cx={cut + 0.5} cy={labelH / 2} r={compact ? 3.4 : 4.2} fill="#D7A35A" stroke="#8D6635" strokeWidth={0.8} />
          <Circle cx={cut + 0.5} cy={labelH / 2} r={1.7} fill="#8D6635" />
        </Svg>
        <View style={[styles.words, { paddingLeft: cut + (compact ? 8 : 11) }]}>
          <Words face={font.gochi.regular} size={name.size} set colour="#2A1807" leading={1.02} lines={2}>{name.text}</Words>
          <Words face={font.mono.medium} size={compact ? 9.5 : 10.5} colour="#6B4A22" leading={1.35}>{compact || (k > 1 && line.length * 6.4 * k > labelW - cut - 20) ? shortProgress(stats) : line}</Words>
          {compact || !next ? null : <Words face={font.gochi.regular} size={Math.max(k > 1 ? 8 : 11, Math.min(14.5 * k, 280 / shortTitle(next).length, ...(k > 1 ? [(labelW - cut - 24) / (shortTitle(next).length * 0.44)] : [])))} set colour="#B3261E" leading={1.15}>{shortTitle(next)}</Words>}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  words: { flex: 1, justifyContent: 'center', paddingRight: 8 },
});

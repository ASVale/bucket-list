import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { BrownParcel, WrappedGift } from '../art/Parcel';
import { artUnit, useLettering, Words } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

/**
 * Presents: a parcel in its brown paper with the list's name on the label, and
 * two that are wrapped sitting on it. Held down, it gets a shake.
 */
export function ParcelMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const giftH = Math.min(height * 0.32, 38 * u);
  const boxTop = giftH - 7 * u;
  const boxH = height - boxTop;
  const labelW = width * 0.88;
  const cut = 9 * u;
  const name = setName(collection.title, { width: labelW - 27 * u, height: boxH - 38 * u, ratio: 0.5, leading: 1, min: 12, max: 36 * u * k, lines: 2, fewer: 0.88 });
  const labelH = Math.min(boxH - 16 * u, name.lines * name.size + 20 * u);
  const shake = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(press.get() * 9.42) * 2.2}deg` }] }));
  return (
    <Animated.View style={[{ width, height, transformOrigin: 'bottom' }, shake]}>
      <View style={{ position: 'absolute', left: 0, top: boxTop }}><BrownParcel width={width} height={boxH} side={8 * u} stringAt={0.86} /></View>
      <View style={{ position: 'absolute', left: width * 0.07, top: 4, transform: [{ rotate: '-2.5deg' }] }}>
        <WrappedGift width={width * 0.4} height={giftH - 3} paper={1} />
      </View>
      <View style={{ position: 'absolute', left: width * 0.53, top: giftH * 0.28, transform: [{ rotate: '3deg' }] }}>
        <WrappedGift width={width * 0.27} height={giftH * 0.74} paper={2} />
      </View>
      <View style={{ position: 'absolute', left: width * 0.05, top: boxTop + (boxH - labelH) / 2, width: labelW, height: labelH, transform: [{ rotate: '-1.8deg' }] }}>
        <Svg width={labelW + 5} height={labelH + 6} style={styles.art}>
          <Path d={`M${cut} 0H${labelW}V${labelH}H${cut}L0 ${labelH - cut}V${cut}Z`} fill="#2A1807" opacity={0.3} transform="translate(2 3)" />
          <Path d={`M${cut} 0H${labelW}V${labelH}H${cut}L0 ${labelH - cut}V${cut}Z`} fill={ours ? '#EFDDAF' : '#F8F0DC'} />
          <Path d={`M${cut + 1.5} 3H${labelW - 3}V${labelH - 3}H${cut + 1.5}L3 ${labelH - cut - 1.5}V${cut + 1.5}Z`} fill="none" stroke={ours ? '#2B4039' : '#B3261E'} strokeWidth={1.1} />
          <Circle cx={cut + 0.5} cy={labelH / 2} r={3.8} fill="#D7A35A" stroke="#8D6635" strokeWidth={0.8} />
          <Circle cx={cut + 0.5} cy={labelH / 2} r={1.7} fill="#8D6635" />
        </Svg>
        <View style={[styles.words, { paddingLeft: cut + 9 * u }]}>
          <Words face={font.gochi.regular} size={name.size} set colour="#2A1807" leading={1} lines={2}>{name.text}</Words>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  words: { flex: 1, justifyContent: 'center', paddingRight: 8 },
});

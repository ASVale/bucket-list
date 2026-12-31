import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { artUnit, useLettering } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

const PRINT = '#3A2A18';
const INK = '#5B3A8C';

/**
 * Books: the date-due slip standing in its manila pocket, the name of the list
 * at the head of it. Held down, the date stamp drops.
 */
export function DateSlipMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const slipW = width - 13 * u;
  const rowH = 17 * u;
  const rows = height < 150 ? 1 : 2;
  const pocketH = Math.round(height * 0.28);
  const headH = height - pocketH - rowH * rows - 6;
  const name = setName(collection.title, { width: slipW - 20, height: headH - 6, ratio: 0.43, leading: 1.04, min: 13, max: 38 * u * k, lines: 3, fewer: 0.88 });
  const stampW = 34 * u;

  const stamper = useAnimatedStyle(() => ({
    transform: [
      { translateX: -press.get() * 3 },
      { translateY: -7 + press.get() * 10 },
      { rotate: `${11 - press.get() * 14}deg` },
    ],
  }));
  const slip = useAnimatedStyle(() => ({ transform: [{ rotate: '-1.4deg' }, { translateY: -press.get() * 2 }] }));

  return (
    <View style={{ width, height }}>
      <Animated.View style={[styles.slip, { left: 6.5 * u, width: slipW, height: height - 12 }, slip]}>
        <View style={[styles.head, { height: headH }]}>
          <Text allowFontScaling={false} style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.04 }]} numberOfLines={3}>
            {name.text}
          </Text>
        </View>
        {Array.from({ length: rows }, (_, row) => (
          <View key={row} style={[styles.line, { height: rowH }]}><View style={[styles.cell, { width: slipW * 0.42 }]} /></View>
        ))}
      </Animated.View>

      <Svg width={width} height={pocketH + 6} style={{ position: 'absolute', left: 0, top: height - pocketH - 6 }}>
        <Path d={pocket(width, pocketH + 6, 3)} fill="#3C280A" opacity={0.18} />
        <Path d={pocket(width, pocketH + 6, 5.5)} fill={ours ? '#1F4A3A' : '#C9A262'} />
        <Path d={lip(width, 5.5)} fill="none" stroke={ours ? '#4C7A67' : '#F0DBAA'} strokeWidth={1.4} />
        <Path d={lip(width - 10, 10.5)} transform="translate(5 0)" fill="none" stroke={ours ? '#EBD59A' : '#7E5C24'} strokeWidth={1} strokeDasharray="4 3" opacity={0.7} />
      </Svg>
      <Animated.View style={[styles.stamper, { right: 9 * u, bottom: pocketH - 9 * u }, stamper]}>
        <Svg width={stampW} height={stampW * 1.4} viewBox="0 0 66 92">
          <Path d="M12 80H64L60 94H18Z" fill="#2A1804" opacity={0.25} />
          <Path d="M33 1.2C44.5 1.2 52 6.4 52 14.6C52 22 46 26.6 39.6 28.2C38.2 31.6 38.4 36.5 41.2 42.6H24.8C27.6 36.5 27.8 31.6 26.4 28.2C20 26.6 14 22 14 14.6C14 6.4 21.5 1.2 33 1.2Z" fill="#8E5122" />
          <Path d="M20 10Q25 5 33 4.6" fill="none" stroke="#E9B97F" strokeWidth={3} strokeLinecap="round" />
          <Rect x={20.5} y={41.6} width={25} height={7} rx={1.6} fill="#D8B75E" />
          <Rect x={10} y={48} width={46} height={30} rx={2.5} fill="#C3C9CE" />
          <Path d="M15 53h8v20h-8zM25 53h8v20h-8zM35 53h8v20h-8zM45 53h6v20h-6z" fill="#26262A" />
          <Path d="M14 60h38M14 66.5h38" stroke="#8A9096" strokeWidth={1.2} />
          <Rect x={5.5} y={77.6} width={55} height={9} rx={2.2} fill="#26262A" />
          <Rect x={8} y={86.4} width={50} height={4} rx={1} fill={INK} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** The top edge of the pocket, with its thumb notch. */
const lip = (w: number, y: number) =>
  `M0.7 ${y + 4}Q0.7 ${y} 5 ${y}H${w / 2 - 20}Q${w / 2} ${y + 15} ${w / 2 + 20} ${y}H${w - 5}Q${w - 0.7} ${y} ${w - 0.7} ${y + 4}`;
const pocket = (w: number, h: number, y: number) => `${lip(w, y)}V${h - 3}Q${w - 0.7} ${h} ${w - 4} ${h}H4Q0.7 ${h} 0.7 ${h - 3}Z`;

const styles = StyleSheet.create({
  slip: {
    position: 'absolute',
    top: 2,
    backgroundColor: '#F4EACA',
    boxShadow: '1px 5px 9px rgba(50,34,10,0.36)',
    transformOrigin: '50% 100%',
  },
  head: { justifyContent: 'center', paddingHorizontal: 9, borderBottomWidth: 1.6, borderColor: PRINT },
  title: { fontFamily: font.fell.italic, color: PRINT, letterSpacing: -0.2 },
  line: { flexDirection: 'row', justifyContent: 'flex-end', borderBottomWidth: 1, borderColor: '#A9BBC9' },
  cell: { borderLeftWidth: 1, borderColor: '#C9725F' },
  stamper: { position: 'absolute', transformOrigin: '50% 100%' },
});

import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import { artUnit, useLettering } from '../art/Words';
import { setName } from '../format';
import type { MiniatureProps } from '../types';

const CREAM = '#F6E9C9';
const STUB = '#F2B950';
const SECOND = '#9AD1D4';
const PRINT = '#2A1A10';
const NOTCH = 8;

/** The body of the ticket: rounded on the left, half-moon bites on the right. */
function bodyPath(w: number, h: number): string {
  return `M9 0H${w - NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${w} ${NOTCH}V${h - NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${w - NOTCH} ${h}H9Q0 ${h} 0 ${h - 9}V9Q0 0 9 0Z`;
}

/** The stub: bites on the left to match, a scalloped edge on the right. */
function stubPath(w: number, h: number): string {
  const teeth = Math.max(5, Math.round(h / 13));
  const step = (h - 2 * NOTCH) / teeth;
  let edge = '';
  for (let i = 0; i < teeth; i++) edge += `a${step / 2} ${step / 2} 0 0 0 0 ${step}`;
  return `M0 ${NOTCH}A${NOTCH} ${NOTCH} 0 0 0 ${NOTCH} 0H${w}V${NOTCH}${edge}V${h}H${NOTCH}A${NOTCH} ${NOTCH} 0 0 0 0 ${h - NOTCH}Z`;
}

/** The bars printed down the stub, thick and thin: [where, how thick] on a height of 100. */
const BARS = [[0, 5], [8, 2], [13, 8], [24, 3], [30, 2], [35, 6], [45, 9], [57, 2], [62, 4], [69, 8], [80, 2], [85, 3], [91, 9]] as const;

/** Films: a cinema ticket. Held down, the stub starts to tear away. */
export function TicketMiniature({ collection, ours, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const u = artUnit(width, height);
  const stubW = Math.round(width * 0.19);
  const bodyW = width - stubW;
  const lines = width / height > 1.8 ? 2 : 4;
  const name = setName(collection.title, { width: bodyW - 28, height: height - 34 * u, ratio: 0.48, leading: 1, min: 13, max: 46 * u * k, lines, fewer: 0.88 });
  const body = bodyPath(bodyW, height);
  const stub = stubPath(stubW, height);

  const stubStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: press.get() * 5 },
      { translateY: press.get() * 2 },
      { rotate: `${press.get() * 5}deg` },
    ],
  }));

  return (
    <View style={{ width, height, transform: [{ rotate: '-1.6deg' }] }}>
      <Svg width={bodyW + 10} height={height + 16} style={styles.art}>
        <Path d={body} fill="#3C2814" opacity={0.08} transform="translate(5 11)" />
        <Path d={body} fill="#3C2814" opacity={0.12} transform="translate(3 6)" />
        <Path d={body} fill="#3C2814" opacity={0.18} transform="translate(1 2)" />
        <Path d={body} fill={CREAM} />
        <Path d={`M10 7H${bodyW - 13}M10 ${height - 7}H${bodyW - 13}`} stroke="#A3162A" strokeWidth={1.5} />
        <Path
          d={`M${bodyW - 1} ${NOTCH + 5}V${height - NOTCH - 4}`}
          stroke={PRINT}
          strokeWidth={2}
          strokeDasharray="4 5"
        />
      </Svg>
      <View style={[styles.body, { width: bodyW, height }]}>
        <Text allowFontScaling={false} style={[styles.title, { fontSize: name.size, lineHeight: name.size }]} numberOfLines={lines}>
          {name.text}
        </Text>
      </View>
      <Animated.View style={[styles.stub, { width: stubW, height, left: bodyW }, stubStyle]}>
        <Svg width={stubW + 8} height={height + 14} style={styles.art}>
          <Path d={stub} fill="#3C2814" opacity={0.16} transform="translate(1.5 4)" />
          <Path d={stub} fill={ours ? SECOND : STUB} />
          <Path d={BARS.map(([at, thick]) => `M${stubW * 0.28} ${height * 0.2 + at * height * 0.006}H${stubW * 0.7}v${thick * height * 0.006}H${stubW * 0.28}Z`).join('')} fill={PRINT} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  body: { justifyContent: 'center', paddingLeft: 15, paddingRight: 11 },
  title: {
    fontFamily: font.barlow.bold,
    color: PRINT,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  stub: {
    position: 'absolute',
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
    transformOrigin: 'left bottom',
  },
});

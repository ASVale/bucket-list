import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useLettering } from '../art/Words';
import { BLANK, progressLine, setName, shortProgress } from '../format';
import type { MiniatureProps } from '../types';

const CREAM = '#F6E9C9';
const STUB = '#F2B950';
const PRINT = '#2A1A10';
const FADED = '#765A33';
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

/** What the stub says: how many are left, or that the show is over. */
const stubText = (left: number, todo: string) =>
  left === 0 ? 'The end' : todo ? `${left} ${todo}` : `${left} left`;

/** Films: a cinema ticket. Held down, the stub starts to tear away. */
export function TicketMiniature({ collection, stats, next, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const stubW = Math.round(width * (compact ? 0.17 : 0.2));
  const bodyW = width - stubW;
  const textW = bodyW - 30;
  const lines = compact && height > 84 && textW < 110 ? 3 : 2;
  const name = setName(collection.title, {
    width: textW, height: height - (compact ? 32 : 66) * k, ratio: 0.48, leading: 1.04, min: compact ? 14 : 18, max: (compact ? 27 : 40) * k, lines,
  });
  const line = progressLine(stats, collection.wording);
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
        {compact ? null : (
          <Text maxFontSizeMultiplier={PAINTED} style={styles.small} numberOfLines={1}>
            {collection.sharedWith ? 'Admit two' : 'Admit one'}
          </Text>
        )}
        <Text allowFontScaling={false}
          style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.04, marginBottom: compact ? 1 : -1 }]}
          numberOfLines={lines}>
          {name.text}
        </Text>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.small} numberOfLines={1}>
          {line.length * 7.1 * k > textW ? shortProgress(stats) : line}
        </Text>
        {compact ? null : (
          <Text maxFontSizeMultiplier={PAINTED} style={styles.next} numberOfLines={1}>
            {next ? `Next: ${next.title}` : BLANK}
          </Text>
        )}
      </View>
      <Animated.View style={[styles.stub, { width: stubW, height, left: bodyW }, stubStyle]}>
        <Svg width={stubW + 8} height={height + 14} style={styles.art}>
          <Path d={stub} fill="#3C2814" opacity={0.16} transform="translate(1.5 4)" />
          <Path d={stub} fill={STUB} />
        </Svg>
        <View style={[styles.stubText, { width: height }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.stubBig} numberOfLines={1}>
            {stats ? stubText(stats.todo, compact ? '' : collection.wording.todo) : BLANK}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', left: 0, top: 0, overflow: 'visible' },
  body: { justifyContent: 'center', paddingLeft: 16, paddingRight: 14 },
  small: { fontFamily: font.mono.medium, fontSize: 11.5, lineHeight: 16, color: FADED },
  title: {
    fontFamily: font.barlow.bold,
    color: PRINT,
    textTransform: 'uppercase',
    includeFontPadding: false,
    marginVertical: -1,
  },
  next: { fontFamily: font.barlow.bold, fontSize: 16, lineHeight: 20, color: PRINT, marginTop: 2 },
  stub: {
    position: 'absolute',
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
    transformOrigin: 'left bottom',
  },
  stubText: { alignItems: 'center', transform: [{ rotate: '90deg' }] },
  stubBig: {
    fontFamily: font.barlow.bold,
    fontSize: 17,
    letterSpacing: 0.8,
    color: PRINT,
    textTransform: 'uppercase',
  },
});

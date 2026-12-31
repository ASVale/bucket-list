import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';

import type { ItemView } from '@/core';
import { stamp } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useLettering } from '../art/Words';
import { BLANK, progressLine, setName, shortProgress } from '../format';
import type { MiniatureProps } from '../types';

const PRINT = '#3A2A18';
const LOAN = '#B3312B';
const INK = '#5B3A8C';

/**
 * Books: the date-due slip standing in its manila pocket, the last book back
 * stamped and the next one out on loan. Held down, the date stamp drops.
 */
export function DateSlipMiniature({ collection, stats, next, latest, compact, width, height, press }: MiniatureProps) {
  const k = useLettering();
  const slipW = width - (compact ? 12 : 16);
  const rowH = (compact ? 21 : 24) * k;
  const pocketH = Math.round(height * (compact ? 0.3 : 0.27));
  const dateW = Math.round(slipW * 0.4);
  // A long name on a small slip takes the room of the first ruled line as well.
  const setting = { width: slipW - 18, ratio: 0.43, leading: 1.12, min: compact ? 13 : 16, max: (compact ? 21 : 26) * k };
  const above = height - pocketH - rowH * 2 - (compact ? 0 : 7);
  const short = setName(collection.title, { ...setting, height: above - 4, lines: 2 });
  const long = compact && short.text !== collection.title;
  const headH = above + (long ? rowH : 0);
  const name = long ? setName(collection.title, { ...setting, height: headH - 4, lines: 3 }) : short;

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
      <Animated.View style={[styles.slip, { left: compact ? 6 : 8, width: slipW, height: height - 12 }, slip]}>
        <View style={[styles.head, { height: headH }]}>
          <Text allowFontScaling={false}
            style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.12 }]}
            numberOfLines={long ? 3 : 2}>
            {name.text}
          </Text>
        </View>
        {long ? null : <Line item={latest} height={rowH} dateW={dateW} compact={compact}>
          {latest ? <Text maxFontSizeMultiplier={PAINTED} style={[styles.date, compact && styles.smallDate]} numberOfLines={1}>{stamp(latest.doneAt) || 'RETURNED'}</Text> : null}
        </Line>}
        <Line item={next} height={rowH} dateW={dateW} compact={compact} marked>
          {next ? (
            <View style={styles.loan}>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.loanText, compact && styles.smallLoan]} numberOfLines={1}>ON LOAN</Text>
            </View>
          ) : null}
        </Line>
      </Animated.View>

      <Svg width={width} height={pocketH + 6} style={{ position: 'absolute', left: 0, top: height - pocketH - 6 }}>
        <Path d={pocket(width, pocketH + 6, 3)} fill="#3C280A" opacity={0.18} />
        <Path d={pocket(width, pocketH + 6, 5.5)} fill="#C9A262" />
        <Path d={lip(width, 5.5)} fill="none" stroke="#F0DBAA" strokeWidth={1.4} />
        <Path d={lip(width - 10, 10.5)} transform="translate(5 0)" fill="none" stroke="#7E5C24" strokeWidth={1} strokeDasharray="4 3" opacity={0.7} />
      </Svg>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.progress, { height: (compact ? 18 : 22) * k }]} numberOfLines={1}>
        {compact ? shortProgress(stats) : progressLine(stats, collection.wording)}
      </Text>

      {compact ? null : (
        <Animated.View style={[styles.stamper, { bottom: pocketH - 15 }, stamper]}>
          <Svg width={40} height={56} viewBox="0 0 66 92">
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
      )}
    </View>
  );
}

/** The top edge of the pocket, with its thumb notch. */
const lip = (w: number, y: number) =>
  `M0.7 ${y + 4}Q0.7 ${y} 5 ${y}H${w / 2 - 20}Q${w / 2} ${y + 15} ${w / 2 + 20} ${y}H${w - 5}Q${w - 0.7} ${y} ${w - 0.7} ${y + 4}`;
const pocket = (w: number, h: number, y: number) => `${lip(w, y)}V${h - 3}Q${w - 0.7} ${h} ${w - 4} ${h}H4Q0.7 ${h} 0.7 ${h - 3}Z`;

function Line({ item, height, dateW, compact, marked, children }: {
  item: ItemView | null;
  height: number;
  dateW: number;
  compact?: boolean;
  marked?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.line, { height }]}>
      <View style={[styles.name, marked && item ? styles.marked : null]}>
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.typed, compact && styles.smallTyped]} numberOfLines={1}>{item ? item.title : BLANK}</Text>
      </View>
      <View style={[styles.cell, { width: dateW }]}>{children}</View>
    </View>
  );
}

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
  line: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#A9BBC9' },
  name: { flex: 1, justifyContent: 'center', paddingLeft: 7, paddingRight: 3 },
  marked: { backgroundColor: 'rgba(255,225,77,0.45)' },
  typed: { fontFamily: font.elite.regular, fontSize: 12, lineHeight: 16, color: '#2B2620' },
  smallTyped: { fontSize: 10.5, lineHeight: 13 },
  cell: { alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderColor: '#C9725F' },
  date: { fontFamily: font.courier.bold, fontSize: 9.4, lineHeight: 13, letterSpacing: -0.5, color: INK, transform: [{ rotate: '-4deg' }] },
  smallDate: { fontSize: 7.4, lineHeight: 11 },
  loan: { borderWidth: 1.2, borderColor: LOAN, borderRadius: 2, paddingHorizontal: 3, transform: [{ rotate: '-4deg' }] },
  loanText: { fontFamily: font.courier.bold, fontSize: 8.4, lineHeight: 12, color: LOAN, letterSpacing: -0.2 },
  smallLoan: { fontSize: 6.8, lineHeight: 9.5 },
  progress: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: 3,
    textAlign: 'center',
    fontFamily: font.mono.medium,
    fontSize: 11,
    lineHeight: 16,
    color: '#4A3413',
  },
  stamper: { position: 'absolute', right: 5, transformOrigin: '50% 100%' },
});

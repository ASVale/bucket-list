import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Wording } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';
import { LiveView, useLive } from '@/ui/a11y/Live';
import { useStageDimensions } from '@/ui/shell/stage';
import { InkButton, PencilButton, TextButton } from '@/ui/sketch/buttons';
import { colors, minTouch, space, type } from '@/ui/tokens';

import type { RoundsInfo } from '../contract';
import { MAX_FONT_SCALE } from './metrics';
import { shortRoll } from './wording';

/* A checklist is ticked through, then started again. These are the pieces of
 * paper that come with that. */

interface RoundSlipProps {
  round: string;
  wording: Wording;
  done: number;
  left: number;
  /** What goes with the ticks, besides the ticks. */
  loses: RoundsInfo['loses'];
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before a round is ended, and says exactly what will happen. */
export function RoundSlip({ round, wording, done, left, loses, onConfirm, onCancel }: RoundSlipProps) {
  return (
    <LiveView style={styles.slip}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.question}>
        Start a new {round}?
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.text}>
        {done === 1 ? 'The one tick is' : `All ${done} ticks are`} rubbed out and everything is {wording.todo} again, in
        the same order. Notes stay.
        {loses.includes('due dates') ? ' Due dates on ticked lines go with the ticks.' : ''}
        {loses.includes('finish date') ? ' So does the finish date, now you’ve met it.' : ''}
        {left > 0 ? ` ${left} not ticked this time: the receipt will list ${left === 1 ? 'it' : 'them'}.` : ''}
      </Text>
      <View style={styles.actions}>
        <PencilButton label="Not yet" onPress={onCancel} style={styles.grow} />
        <InkButton label={`New ${round}`} onPress={onConfirm} style={styles.grow} />
      </View>
    </LiveView>
  );
}

export interface ReceiptProps {
  round: string;
  wording: Wording;
  listTitle: string;
  completed: number;
  finishedAt?: string;
  /** Ticked in that round. Known only just after it ended. */
  done?: number;
  notTicked: string[];
  onClose: () => void;
}

const TOOTH = 8;

/** The till receipt for a finished round: what was got, what was not ticked. */
export function Receipt(props: ReceiptProps) {
  const { round, wording, listTitle, completed, finishedAt, done, notTicked, onClose } = props;
  const reduced = useReducedMotion();
  const { height, fontScale } = useStageDimensions();
  const [width, setWidth] = useState(0);
  const teeth = Math.max(1, Math.round(width / (TOOTH * 2)));
  const step = width / teeth;
  let edge = `M0 ${TOOTH}`;
  for (let i = 0; i < teeth; i++) edge += `L${((i + 0.5) * step).toFixed(1)} 0L${((i + 1) * step).toFixed(1)} ${TOOTH}`;

  const total = `${round.charAt(0).toUpperCase() + round.slice(1)} ${completed} done.`;
  const left = notTicked.length > 0 ? `Not ticked last time: ${shortRoll(notTicked)}.` : 'Every line was ticked.';
  const live = useLive(`${total} ${left}`);

  const line = (label: string, value: string) => (
    <View style={styles.line} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.print}>
        {label}
      </Text>
      <View style={styles.dots} />
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.print}>
        {value}
      </Text>
    </View>
  );

  return (
    <Animated.View
      entering={reduced ? undefined : SlideInDown.duration(520)}
      exiting={reduced ? undefined : SlideOutDown.duration(220)}
      style={styles.till}
      pointerEvents="box-none"
      {...live}>
      <View style={styles.roll} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={TOOTH + 1} style={styles.edge}>
            <Path d={`${edge}V${TOOTH + 1}H0Z`} fill={RECEIPT} />
          </Svg>
        ) : null}
        <ScrollView style={[styles.long, { maxHeight: height * 0.78 }]} contentContainerStyle={styles.paper} bounces={false}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.shopName} numberOfLines={fontScale > 1.2 ? undefined : 1}>
            {listTitle}
          </Text>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} accessibilityRole="header" style={styles.total}>
            {total}
          </Text>
          <View style={styles.dashes} />
          {finishedAt ? line('last tick', dayMonthYear(finishedAt)) : null}
          {done !== undefined ? line(wording.done, String(done)) : null}
          {line('not ticked', String(notTicked.length))}
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.left}>
            {left}
          </Text>
          <View style={styles.dashes} />
          <TextButton label="Fold it away" onPress={onClose} style={styles.fold} />
        </ScrollView>
      </View>
    </Animated.View>
  );
}

/** For a few seconds after a tick: the way back, without hunting for the row. */
export function PutBack({ title, wording, onUndo }: { title: string; wording: Wording; onUndo: () => void }) {
  const { fontScale } = useStageDimensions();
  return (
    <LiveView style={styles.putBack}>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={fontScale > 1.2 ? undefined : 1} style={styles.putBackText}>
        {title} {wording.done}
      </Text>
      <TextButton label="Put it back" accessibilityLabel={`Put ${title} back on the list`} onPress={onUndo} />
    </LiveView>
  );
}

const RECEIPT = '#FFFFFF';

const styles = StyleSheet.create({
  slip: { padding: space.lg, paddingBottom: space.md },
  question: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  text: {
    fontFamily: font.inter.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.pencil,
    marginTop: space.xs,
  },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  grow: { flex: 1, minHeight: minTouch, paddingVertical: space.sm },
  till: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', zIndex: 5 },
  roll: { width: '84%', maxWidth: 330, filter: 'drop-shadow(0px -3px 10px rgba(60,48,24,0.25))' },
  long: { flexGrow: 0 },
  edge: { marginBottom: -1 },
  paper: { backgroundColor: RECEIPT, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.md },
  shopName: { fontFamily: font.mono.medium, fontSize: 12, color: colors.pencil, textAlign: 'center' },
  total: {
    fontFamily: font.mono.bold,
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: -1,
    color: colors.ink,
    textAlign: 'center',
  },
  dashes: { borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: colors.faint, marginVertical: space.sm },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 6, paddingVertical: 2 },
  dots: { flex: 1, borderBottomWidth: 1, borderStyle: 'dotted', borderColor: colors.faint },
  print: { fontFamily: font.mono.medium, fontSize: type.label, lineHeight: 19, color: colors.ink },
  left: {
    fontFamily: font.mono.regular,
    fontSize: type.label,
    lineHeight: 19,
    color: colors.ink,
    marginTop: space.sm,
  },
  fold: { alignSelf: 'center' },
  putBack: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    bottom: '100%',
    marginBottom: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.lg,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 3,
    boxShadow: '1px 4px 12px rgba(60,48,24,0.18)',
  },
  putBackText: { flex: 1, fontFamily: font.inter.medium, fontSize: 14, color: colors.ink },
});

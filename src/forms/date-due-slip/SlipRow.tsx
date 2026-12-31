import { memo, use } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { font } from '@/theme/fonts';

import type { Row } from '../engines/rows';
import { dayMonthYear, score as spokenScore } from '../shared/dates';
import { markerSheet, rulingSheet } from './draw/paper';
import { DateStamp, OnLoan, PenMark, type Face } from './Impression';
import type { SlipMetrics } from './metrics';
import { colour } from './palette';
import { SheetImage } from './SheetImage';
import { backBy, typedWidth, wobble, type BackBy } from './slip';
import { SlipWordsContext } from './wording';

/** A row that moved up to join the returned ones, and the rows it passed. */
export interface Filing {
  id: string;
  from: number;
  to: number;
}

export interface SlipRowProps {
  row: Row;
  index: number;
  metrics: SlipMetrics;
  face: Face;
  /** Set from the moment the stamp touches this row, before it is recorded. */
  stampedAt?: string;
  soak?: SharedValue<number>;
  deep: boolean;
  /** The stamp is being held over this row. */
  aimedAt: boolean;
  /** This row has only just become the one on loan. */
  fresh: boolean;
  filing: Filing | null;
  filed: SharedValue<number>;
  doneWord: string;
  onOpen(id: string): void;
  /** Bring the stamp down here. `held` keeps it down until `onRelease`. */
  onStamp(id: string, held: boolean): void;
  onRelease(): void;
}

/** The ruling of one line, used or not. */
export function Ruling({ index, metrics }: { index: number; metrics: SlipMetrics }) {
  return <SheetImage sheet={rulingSheet(metrics, index % 3)} x={metrics.bleed} />;
}

/** One line of the slip: title and author, the date it came back, the mark. */
export const SlipRow = memo(function SlipRow(props: SlipRowProps) {
  const { row, index, metrics, face, stampedAt, soak, deep, aimedAt, fresh, filing, filed, doneWord } = props;
  const { onOpen, onStamp, onRelease } = props;
  const { item } = row;
  const { rowHeight: h, columns, bleed, s } = metrics;
  const done = row.status === 'done';
  const next = row.status === 'next';
  const inked = done || stampedAt !== undefined;
  const words = use(SlipWordsContext);
  const due = inked ? null : backBy(item, words.by, words.today);

  const arrived = filing?.id === row.id;
  const pushed = filing !== null && !arrived && index > filing.to && index <= filing.from;
  const slide = useAnimatedStyle(() => ({
    opacity: arrived ? filed.get() : 1,
    transform: [{ translateY: pushed ? -h * (1 - filed.get()) : 0 }],
  }));

  const spoken = [
    item.subtitle ? `${item.title}, ${item.subtitle}` : item.title,
    done
      ? `${doneWord}${item.doneAt ? ` on ${dayMonthYear(item.doneAt)}` : ''}${item.score !== undefined ? `, ${spokenScore(item.score)} out of 10` : ''}`
      : next ? words.next.toLowerCase() : words.waiting,
    due?.text,
  ].filter(Boolean).join('. ');
  const stampIt = [{ name: 'stamp', label: `Stamp as ${doneWord}` }];

  return (
    <View style={{ height: h, paddingLeft: bleed }}>
      <Ruling index={index} metrics={metrics} />
      <Animated.View style={[styles.row, slide]}>
        {next && !inked ? <Marker metrics={metrics} /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={spoken}
          accessibilityHint="Opens its card"
          accessibilityActions={done ? undefined : stampIt}
          onAccessibilityAction={() => onStamp(row.id, false)}
          onPress={() => onOpen(row.id)}
          style={({ pressed }) => [styles.title, { width: columns.title, paddingLeft: 9 * s, opacity: pressed ? 0.55 : 1 }]}>
          <Typed row={row} due={due} metrics={metrics} />
        </Pressable>
        <Pressable
          // The one on loan has a button; elsewhere the row itself offers the stamp.
          accessible={next && !inked}
          accessibilityElementsHidden={!next || inked}
          importantForAccessibility={next && !inked ? 'yes' : 'no-hide-descendants'}
          aria-hidden={!next || inked}
          focusable={next && !inked}
          accessibilityRole="button"
          accessibilityLabel={`Stamp ${item.title} as ${doneWord}`}
          accessibilityHint="Marks it, and then asks how it was"
          delayLongPress={next ? 200 : 380}
          onPress={() => (next && !inked ? onStamp(row.id, false) : onOpen(row.id))}
          onLongPress={() => (inked ? undefined : onStamp(row.id, true))}
          onPressOut={onRelease}
          style={styles.cells}>
          <View style={[styles.cell, { width: columns.returned }]}>
            {aimedAt && !inked ? <View style={[styles.aim, { borderRadius: 3 * s }]} /> : null}
            {inked ? (
              <DateStamp face={face} id={row.id} iso={done ? item.doneAt : stampedAt} deep={deep} soak={soak} metrics={metrics} />
            ) : next ? (
              <OnLoan face={face} fresh={fresh} metrics={metrics} />
            ) : null}
          </View>
          <View style={[styles.cell, { width: columns.mark }]}>
            {done ? <PenMark score={item.score} metrics={metrics} /> : null}
            {next && !inked ? (
              <Svg width={28 * s} height={22 * s} viewBox="0 0 28 22" opacity={0.7}>
                <Ellipse cx={14} cy={11} rx={13} ry={10} fill="none" stroke={colour.loan} strokeWidth={1.2} strokeDasharray="3.4 2.6" />
              </Svg>
            ) : null}
          </View>
        </Pressable>
        {next && !inked ? <Clip metrics={metrics} /> : null}
      </Animated.View>
    </View>
  );
}, sameRow);

const SHOWN = ['title', 'subtitle', 'status', 'doneAt', 'score', 'dueOn', 'dueAt', 'due'] as const;

/**
 * Every tick hands the form a whole new set of items. Rows that read the same
 * are left alone, so that only the ones that changed are drawn as the stamp lifts.
 */
function sameRow(before: SlipRowProps, after: SlipRowProps): boolean {
  const { row: a, ...restA } = before;
  const { row: b, ...restB } = after;
  return (
    a.id === b.id &&
    a.status === b.status &&
    SHOWN.every((key) => a.item[key] === b.item[key]) &&
    (Object.keys(restB) as (keyof typeof restB)[]).every((key) => restA[key] === restB[key])
  );
}

/** Title and author, typed: a machine that never quite lines the paper up. */
function Typed({ row, due, metrics }: { row: Row; due: BackBy | null; metrics: SlipMetrics }) {
  const { item } = row;
  const { s, columns } = metrics;
  // A row is a whole number of points, and at the usual size its letters follow it exactly.
  const text = metrics.text > 1 ? metrics.text : metrics.rowHeight / (36 * s);
  const room = columns.title - 14 * s;
  const large = 13 * s * text;
  const long = typedWidth(item.title) * large > room;
  // Beside a pencilled date there is seldom room for more than the surname.
  const whole = item.subtitle ?? '';
  const by = due && typedWidth(whole) * 9.4 + due.text.length * 5.4 + 7 > room / (s * text) ? (whole.split(' ').pop() ?? whole) : whole;
  // One that goes on a single line at the usual size is not made much smaller for being on two.
  const size = long ? (typedWidth(item.title) * 13 * s > room ? 10.6 : 12) * s * text : large;
  return (
    <View style={{ transform: [{ translateX: wobble(row.id, 5) * 1.4 }, { rotate: `${wobble(row.id, 6) * 0.35}deg` }] }}>
      <Text
        allowFontScaling={false}
        numberOfLines={long ? 2 : 1}
        style={[styles.typed, { width: room, fontSize: size, lineHeight: size * (long ? 1.15 : 1.24) }]}>
        {item.title}
      </Text>
      {item.subtitle || due ? (
        <View style={[styles.second, { width: room, height: 11.6 * s * text }]}>
          {item.subtitle ? (
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.author, { fontSize: 9.4 * s * text, lineHeight: 11.6 * s * text }]}>
              {by}
            </Text>
          ) : null}
          {due ? (
            // In the margin of the title, where the stamp never rests on it.
            <Text allowFontScaling={false} numberOfLines={1} style={[styles.pencil, { fontSize: 12.6 * s * text, lineHeight: 17 * s * text }, due.late ? styles.late : null]}>
              {due.text}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Marker({ metrics }: { metrics: SlipMetrics }) {
  const sheet = markerSheet(metrics.columns.title - 9 * metrics.s, metrics.rowHeight - 5);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 5 * metrics.s, top: 2, width: sheet.w, height: sheet.h, transform: [{ rotate: '-0.4deg' }] }}>
      <SheetImage sheet={sheet} />
    </View>
  );
}

/** A paper clip over the edge of the slip, keeping the place. */
function Clip({ metrics }: { metrics: SlipMetrics }) {
  const { s } = metrics;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: -8 * s, top: 3 * s }}>
      <Svg width={16 * s} height={31 * s} viewBox="0 0 16 31">
        <Path d="M12 7.4v15a4 4 0 0 1-8 0V7.4a2.6 2.6 0 0 1 5.2 0v14" fill="none" stroke="#3C280A" strokeOpacity={0.3} strokeWidth={1.8} strokeLinecap="round" />
        <Path d="M11 6v15a4 4 0 0 1-8 0V6a2.6 2.6 0 0 1 5.2 0v14" fill="none" stroke="#737B84" strokeWidth={1.7} strokeLinecap="round" />
        <Path d="M10.6 6v15a3.6 3.6 0 0 1-7.2 0V6a2.2 2.2 0 0 1 4.4 0" fill="none" stroke="#DDE2E6" strokeWidth={0.6} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  title: { height: '100%', justifyContent: 'center' },
  cells: { flexDirection: 'row', height: '100%' },
  cell: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  typed: {
    fontFamily: font.elite.regular,
    color: colour.typed,
    // The ribbon's own bleed.
    textShadowColor: 'rgba(43,38,32,0.45)',
    textShadowOffset: { width: 0.35, height: 0.2 },
    textShadowRadius: 0.8,
  },
  second: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  author: { flexShrink: 1, fontFamily: font.elite.regular, color: colour.typedSoft },
  pencil: { flexShrink: 0, paddingRight: 4, fontFamily: font.caveat.bold, color: '#3F4A5C', transform: [{ rotate: '-2.5deg' }] },
  late: { color: colour.loan, textDecorationLine: 'underline' },
  aim: {
    position: 'absolute',
    left: 6,
    right: 5,
    top: 5,
    bottom: 5,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#5B3A8C',
    backgroundColor: 'rgba(91,58,140,0.10)',
  },
});

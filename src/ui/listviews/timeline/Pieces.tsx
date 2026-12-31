import { PLAIN } from '@/ui/a11y/textScale';
import { memo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { type CalendarDate, type ItemId, type ItemPicture, type ItemView, type Wording } from '@/core';
import { score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { LATE } from '../../sheets/CalendarStub';
import { dayOf, howFar, shortDay, spokenDay, weekdayName } from '../../sheets/futureDates';
import { Print } from '@/ui/pictures/Print';
import { Sketch } from '../../sketch/Sketch';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, space } from '../../tokens';
import { spokenTime } from '@/core/schedule/words';
import { dueWords, finishWords, foldWords, type Placed } from './strip';
import { Coil, Fold, Length, Tip, Twist, type Side } from './Tape';

export const MAX_SCALE = PLAIN;

export interface PieceActions {
  open(itemId: ItemId): void;
  editTarget(): void;
  toggleYear(year: string): void;
  /** A small map of what was done in a year, on a list that has places. */
  yearMap?(ids: readonly ItemId[], year: string): ReactNode;
}

interface PieceProps {
  placed: Placed;
  today: CalendarDate;
  wording: Wording;
  /** To-do items with no date, for the nudge when nothing is planned. */
  undated: number;
  actions: PieceActions;
}

/** One stretch of tape and what is written beside it. */
export const PieceRow = memo(function PieceRow({ placed, today, wording, undated, actions }: PieceProps) {
  const { piece, top, height } = placed;
  const { large } = useWordSize();
  const tape = (side: Side, print?: string, heavy?: boolean) => (
    <Length top={top} height={height} side={side} print={print} heavy={heavy} />
  );
  switch (piece.kind) {
    case 'tip':
      return <Tip height={height} />;
    case 'target':
      return (
        <Row tape={tape('ahead', piece.late ? undefined : String(dayOf(piece.on)))}>
          <Finish on={piece.on} late={piece.late} today={today} onPress={actions.editTarget} />
        </Row>
      );
    case 'month':
      return (
        <Row tape={tape(piece.ahead ? 'ahead' : 'behind', piece.title.slice(0, 3).toUpperCase(), true)}>
          <View style={[styles.month, large && styles.stack]}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_SCALE} style={styles.monthName}>
              {piece.title}
            </Text>
            <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.small}>
              {piece.count > 0 ? `${piece.count} ${piece.ahead ? 'due' : wording.done}` : ''}
            </Text>
          </View>
        </Row>
      );
    case 'fold':
      return (
        <Row tape={<Fold top={top} height={height} side={piece.ahead ? 'ahead' : 'behind'} />}>
          <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.small, styles.fold]}>
            {foldWords(piece.months)}, folded away
          </Text>
        </Row>
      );
    case 'due':
      return (
        <Row
          tape={tape('ahead', piece.showDay && piece.item.due !== 'overdue' ? String(dayOf(piece.on)) : undefined)}>
          <DueTag item={piece.item} on={piece.on} today={today} onPress={() => actions.open(piece.item.id)} />
        </Row>
      );
    case 'done':
      return (
        <Row tape={tape('behind', piece.showDay && piece.on ? String(dayOf(piece.on)) : undefined)}>
          <DoneLine
            item={piece.item}
            on={piece.on}
            today={today}
            doneWord={wording.done}
            nth={piece.again?.nth}
            note={piece.note}
            lines={piece.lines}
            picture={piece.picture}
            onPress={() => actions.open(piece.item.id)}
          />
        </Row>
      );
    case 'no-plans':
      return (
        <Row tape={tape('ahead')}>
          <View style={styles.note}>
            <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.noteText}>
              {undated > 0 ? 'Nothing has a date yet.' : 'Nothing left to plan.'}
            </Text>
          </View>
        </Row>
      );
    case 'today':
      return (
        <Row tape={<Twist height={height} />}>
          <View
            style={styles.today}
            accessible
            accessibilityRole="header"
            accessibilityLabel={`Today, ${spokenDay(today, today)}`}>
            <View style={styles.arrow} />
            <View style={large ? styles.stack : styles.along}>
              <View style={styles.todayWords}>
                <Sketch mark="swipe" color={colors.highlighter} seed={3} style={styles.todaySwipe} />
                <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.todayText}>
                  Today
                </Text>
              </View>
              <Text numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} style={[styles.small, large && styles.todayDate]}>
                {weekdayName(today).slice(0, 3)} {shortDay(today, today)}
              </Text>
            </View>
          </View>
        </Row>
      );
    case 'no-history':
      return (
        <Row tape={tape('behind')}>
          <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.noteText, styles.note]}>
            Nothing {wording.done} yet. The first one you tick is marked here.
          </Text>
        </Row>
      );
    case 'year': {
      const words = `${piece.count} ${wording.done}`;
      const map = piece.ids.length > 0 ? actions.yearMap?.(piece.ids, piece.year) : null;
      return (
        <Row tape={tape('behind', piece.year, true)}>
          <View style={styles.yearBlock}>
            {piece.folds ? (
              <Pressable
                accessibilityRole="button"
                aria-expanded={piece.open}
                accessibilityLabel={`${piece.year}, ${words}`}
                onPress={() => {
                  haptic.tap();
                  actions.toggleYear(piece.year);
                }}
                style={({ pressed }) => [styles.year, large && styles.yearLarge, { opacity: pressed ? 0.55 : 1 }]}>
                <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.yearName}>
                  {piece.year}
                </Text>
                <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.small, large ? null : styles.yearCount]}>
                  {words}
                </Text>
                <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.unroll}>
                  {piece.open ? 'Roll it up' : 'Unroll'}
                </Text>
              </Pressable>
            ) : (
              <View style={[styles.year, large && styles.yearLarge]}>
                <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_SCALE} style={styles.yearName}>
                  {piece.year}
                </Text>
                <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.small, large ? null : styles.yearCount]}>
                  {words}
                </Text>
              </View>
            )}
            {map ? <View style={styles.yearMap}>{map}</View> : null}
          </View>
        </Row>
      );
    }
    case 'undated':
      return (
        <Row tape={tape('behind', '?', true)}>
          <View style={[styles.month, large && styles.stack]}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_SCALE} style={styles.monthName}>
              Some time or other
            </Text>
            <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.small}>
              {piece.count} undated
            </Text>
          </View>
        </Row>
      );
    case 'coil':
      return <Coil height={height} />;
  }
});

function Row({ tape, children }: { tape: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.row}>
      {tape}
      <View style={styles.beside}>{children}</View>
    </View>
  );
}

interface DueTagProps {
  item: ItemView;
  on: CalendarDate;
  today: CalendarDate;
  onPress: () => void;
}

/** A luggage tag tied to the tape at the day something is due. */
function DueTag({ item, on, today, onPress }: DueTagProps) {
  const late = item.due === 'overdue';
  const now = item.due === 'today';
  const time = item.dueAt ? ` at ${spokenTime(item.dueAt)}` : '';
  const when = dueWords(item, on, today);
  const { large } = useWordSize();
  // The point of the tag is as tall as the words make its body.
  const [tall, setTall] = useState(58);
  const nose = large ? tall + 2 : 60;
  const drop = nose / 2 - 30;
  const line = late ? LATE : '#A3987D';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${late ? when : `Due ${spokenDay(on, today)}${time}`}`}
      accessibilityHint="Opens it"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tag, { transform: [{ translateX: pressed ? 4 : 0 }] }]}>
      <Svg width={40} height={nose} aria-hidden style={styles.nose}>
        <Path d={`M0 ${31 + drop}C7 ${24 + drop} 13 ${36 + drop} 27 ${30 + drop}`} stroke={line} strokeWidth={1.4} fill="none" />
        <Path d={`M40.5 1H34L18 ${16 + drop}V${44 + drop}L34 ${nose - 1}H40.5`} fill={colors.card} stroke={line} strokeWidth={1.3} />
        <Circle cx={27} cy={30 + drop} r={3.6} fill={colors.paper} stroke={line} strokeWidth={1.3} />
      </Svg>
      <View
        onLayout={(event) => setTall(event.nativeEvent.layout.height)}
        style={[styles.tagBody, large && styles.tagLarge, { borderColor: line }, item.picture && { paddingRight: 54 }]}>
        <Text numberOfLines={large ? undefined : 1} maxFontSizeMultiplier={MAX_SCALE} style={styles.title}>
          {item.title}
        </Text>
        <View style={styles.when}>
          {now ? <Sketch mark="swipe" color={colors.highlighter} seed={9} style={styles.whenSwipe} /> : null}
          <Text
            numberOfLines={large ? undefined : 1}
            maxFontSizeMultiplier={MAX_SCALE}
            style={[styles.small, late && styles.late, now && styles.now]}>
            {when}
          </Text>
        </View>
        {item.picture ? (
          <View style={styles.tagPrint}>
            <Print picture={item.picture} size={34} tilt={3} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

interface DoneLineProps {
  item: ItemView;
  on: CalendarDate | null;
  today: CalendarDate;
  doneWord: string;
  /** Which time this was, when it was not the first. */
  nth?: number;
  /** What was written of that time, and how many lines it is given. */
  note?: string;
  lines: number;
  picture?: ItemPicture;
  onPress: () => void;
}

const ORDINALS = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const timeWords = (nth: number) => `${ORDINALS[nth] ?? `${nth}th`} time`;

/** Something done, ticked off beside the tape: what, what was said of it, and the picture taken. */
function DoneLine({ item, on, today, doneWord, nth, note, lines, picture, onPress }: DoneLineProps) {
  const { large } = useWordSize();
  const print = picture ? (
    <View style={large ? styles.printUnder : styles.print}>
      <Print picture={picture} size={62} tilt={item.id.length % 2 ? 2.5 : -3} />
    </View>
  ) : null;
  const mark =
    item.score === undefined || nth ? null : (
      <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.score, large && styles.scoreUnder]}>
        {score(item.score)}
      </Text>
    );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        `${item.title}, ${doneWord}${nth ? `, the ${timeWords(nth).toLowerCase()}` : ''}${on ? ` ${spokenDay(on, today)}` : ''}` +
        (item.score === undefined || nth ? '' : `, scored ${score(item.score)}`) +
        (note ? `. ${note}` : '') +
        (picture ? '. Has a picture' : '')
      }
      accessibilityHint="Opens it"
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.done, { opacity: pressed ? 0.55 : 1 }]}>
      <Svg width={24} height={20} aria-hidden>
        <Path
          d="M4 10.5C6 12 7.500 14 9 17C11.500 11 15 6 21 2.500"
          stroke={colors.tickGreen}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
      <View style={styles.doneWords}>
        <View style={[styles.doneHead, large && styles.stack]}>
          <Text numberOfLines={large ? undefined : lines > 0 || nth ? 1 : 2} maxFontSizeMultiplier={MAX_SCALE} style={[styles.title, styles.doneTitle]}>
            {item.title}
          </Text>
          {nth ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE} style={styles.again}>
              {timeWords(nth).toUpperCase()}
            </Text>
          ) : null}
        </View>
        {large ? mark : null}
        {note ? (
          <Text numberOfLines={lines} maxFontSizeMultiplier={MAX_SCALE} style={styles.said}>
            {note}
          </Text>
        ) : null}
        {large ? print : null}
      </View>
      {large ? null : print}
      {large ? null : mark}
    </Pressable>
  );
}

/** The finish: a flag stuck in the tape. */
function Finish({ on, late, today, onPress }: { on: CalendarDate; late: boolean; today: CalendarDate; onPress: () => void }) {
  const { large } = useWordSize();
  const dark = late ? LATE : colors.ink;
  const squares = [];
  for (let row = 0; row < 4; row++) {
    for (let column = row % 2; column < 6; column += 2) squares.push([column, row]);
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Finish date, ${spokenDay(on, today)}, ${howFar(on, today)}. Change it`}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.finish, { opacity: pressed ? 0.6 : 1 }]}>
      <Svg width={74} height={76} aria-hidden style={styles.flag}>
        <Path d="M10 74L15 4" stroke="#8C7434" strokeWidth={3} strokeLinecap="round" />
        <Path d="M15 6C30 0 44 14 68 7L65 41C42 48 29 34 13 40Z" fill="#FFFFFF" stroke={dark} strokeWidth={1.4} />
        {squares.map(([column, row]) => (
          <Rect
            key={`${column}-${row}`}
            x={16 + column * 8.4}
            y={8 + row * 7.6 + Math.sin(column * 1.1) * 2.6}
            width={8.4}
            height={7.6}
            fill={dark}
          />
        ))}
        <Circle cx={15} cy={4} r={3} fill="#C9B070" stroke="#8C7434" />
      </Svg>
      <View style={styles.finishWords}>
        <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.finishTitle, late && { color: LATE }]}>
          {late ? 'Meant to finish' : 'Finish'}
        </Text>
        <Text numberOfLines={large ? undefined : 2} maxFontSizeMultiplier={MAX_SCALE} style={styles.small}>
          {finishWords(on, today)}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  beside: { flex: 1, justifyContent: 'center' },
  small: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 17, color: colors.pencil },
  month: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginLeft: space.md,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: colors.faint,
  },
  monthName: { fontFamily: font.inter.bold, fontSize: 15, lineHeight: 21, color: colors.ink },
  fold: { marginLeft: space.lg, fontFamily: font.mono.regular },
  note: { marginLeft: space.lg },
  noteText: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: colors.pencil },
  today: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  along: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // For words much bigger than usual: one under another.
  stack: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  todayDate: { paddingLeft: 8 },
  arrow: { width: 20, height: 2, backgroundColor: colors.margin, marginLeft: 2 },
  todayWords: { paddingHorizontal: 8 },
  todaySwipe: { top: 3, bottom: 1 },
  todayText: { fontFamily: font.inter.bold, fontSize: 22, lineHeight: 30, color: colors.ink },
  yearBlock: { flex: 1, marginLeft: space.md },
  year: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'baseline', paddingTop: 14, gap: space.md },
  yearName: { fontFamily: font.inter.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4, color: colors.ink },
  yearLarge: { flexDirection: 'column', alignItems: 'flex-start', gap: 0 },
  yearCount: { flex: 1 },
  yearMap: { paddingBottom: 12 },
  unroll: {
    fontFamily: font.inter.medium,
    fontSize: 14,
    color: colors.ink,
    textDecorationLine: 'underline',
    textDecorationColor: colors.faint,
  },
  tag: { flexDirection: 'row', alignItems: 'center' },
  nose: { marginLeft: -7, zIndex: 1 },
  tagBody: {
    flexShrink: 1,
    minWidth: 150,
    height: 58,
    justifyContent: 'center',
    paddingLeft: 2,
    paddingRight: space.lg,
    backgroundColor: colors.card,
    borderTopWidth: 1.3,
    borderBottomWidth: 1.3,
    borderRightWidth: 1.3,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    boxShadow: '3px 3px 6px rgba(60,48,24,0.13)',
  },
  tagLarge: { height: 'auto', paddingVertical: 6 },
  title: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  when: { alignSelf: 'flex-start', maxWidth: '100%' },
  whenSwipe: { left: -4, right: -5 },
  late: { fontFamily: font.mono.bold, color: LATE },
  now: { fontFamily: font.mono.bold, color: colors.ink },
  done: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: space.sm },
  print: { marginLeft: 10, marginRight: 6 },
  printUnder: { alignSelf: 'flex-start', marginTop: 6 },
  doneWords: { flex: 1, marginLeft: 6 },
  doneHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // Stamped beside it, not quite square, the way a date stamp lands.
  again: {
    fontFamily: font.mono.bold,
    fontSize: 9.5,
    lineHeight: 13,
    letterSpacing: 0.9,
    color: colors.margin,
    borderWidth: 1.2,
    borderColor: colors.margin,
    borderRadius: 2,
    paddingHorizontal: 5,
    paddingTop: 1,
    transform: [{ rotate: '-2.5deg' }],
  },
  said: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
  tagPrint: { position: 'absolute', right: 7, top: 6 },
  doneTitle: { flexShrink: 1, fontFamily: font.inter.medium },
  score: { fontFamily: font.mono.medium, fontSize: 15, color: colors.ink, paddingLeft: space.sm },
  scoreUnder: { paddingLeft: 0, lineHeight: 20 },
  finish: { flexDirection: 'row', alignItems: 'center' },
  flag: { marginLeft: -4 },
  finishWords: { flex: 1, paddingLeft: space.sm },
  finishTitle: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, color: colors.ink },
});

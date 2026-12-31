import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { dateIn, daysBetween, type CalendarDate } from '@/core';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { LATE } from '../../sheets/CalendarStub';
import { TextButton } from '../../sketch/buttons';
import { roughLine } from '../../sketch/paths';
import { Sketch } from '../../sketch/Sketch';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, space } from '../../tokens';
import { paceWords } from './paceWords';

interface PaceCardProps {
  list: ListState;
  lastDone: CalendarDate | null;
  onEdit: () => void;
}

/** The list's finish date and what it asks of you, written large. */
export function PaceCard({ list, lastDone, onEdit }: PaceCardProps) {
  const { tracker, pace, stats, collection } = list;
  const { target } = tracker;
  const today = dateIn(new Date());

  if (!target || !pace) {
    const finished = stats.total > 0 && stats.todo === 0;
    return (
      <View>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PLAIN} style={styles.open}>
          {finished ? `All ${stats.total} ${collection.wording.done}.` : 'No finish line.'}
        </Text>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>
          {finished
            ? 'The tape stops here, unless you add to the list.'
            : `${stats.todo} to go, whenever you like. Or pick a day to finish by and see what it takes.`}
        </Text>
        {finished ? null : <TextButton label="Set a finish date" onPress={onEdit} />}
      </View>
    );
  }

  const words = paceWords(pace, target, collection.wording.noun, today, lastDone);
  const trouble = pace.status === 'behind' || pace.status === 'late';
  return (
    <View>
      <View accessible accessibilityRole="header" accessibilityLabel={`${words.headline} ${words.rest}`}>
        <View style={styles.headlineBox}>
          {pace.status === 'late' ? null : (
            <Sketch mark="swipe" color={colors.highlighter} seed={7} style={styles.swipe} />
          )}
          <Text maxFontSizeMultiplier={PLAIN} style={styles.headline}>
            {words.headline}
          </Text>
        </View>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.rest}>
          {words.rest}
        </Text>
      </View>
      {pace.status === 'finished' || pace.status === 'late' ? null : (
        <Line
          done={pace.doneSince}
          total={pace.doneSince + pace.remaining}
          elapsed={
            daysBetween(target.setOn, today) / Math.max(1, daysBetween(target.setOn, target.finishBy) + 1)
          }
        />
      )}
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.standing, trouble && { color: LATE }]}>{words.standing}</Text>
      {words.forecast ? <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{words.forecast}</Text> : null}
      <TextButton
        label={pace.status === 'late' ? 'Pick a new date' : 'Change the finish date'}
        onPress={onEdit}
      />
    </View>
  );
}

/** Where you are against where a steady pace would have you, on one pencil line. */
function Line({ done, total, elapsed }: { done: number; total: number; elapsed: number }) {
  const [width, setWidth] = useState(0);
  const { scale } = useWordSize();
  const above = 14 * scale;
  const label = 110 * scale;
  const inner = width - 12;
  const you = 6 + (inner * done) / Math.max(1, total);
  const steady = 6 + inner * Math.min(1, Math.max(0, elapsed));
  let marks = '';
  if (total <= 60) for (let i = 0; i <= total; i++) marks += `M${(6 + (inner * i) / total).toFixed(1)} 26v5`;
  // Labels lean away from the ends so that they are never cut off.
  const place = (x: number) => ({ left: Math.min(Math.max(0, x - label / 2), Math.max(0, width - label)), width: label });
  const align = (x: number) => (x < label / 2 ? 'left' : x > width - label / 2 ? 'right' : 'center') as 'left';
  return (
    <View
      accessible
      accessibilityLabel={`${done} of ${total} done since the date was set. A steady pace would have you at ${Math.round(elapsed * total)}.`}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.line, { height: 38 + 2 * above }]}>
      {width > 0 ? (
        <>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.pin, { top: 0 }, place(steady), { textAlign: align(steady) }]}>
            steady pace
          </Text>
          <Svg width={width} height={34} style={[styles.drawing, { top: above }]}>
            <Path d={`M${steady} 8v14m-4 -5l4 5l4 -5`} stroke={colors.pencil} strokeWidth={1.4} fill="none" strokeLinecap="round" />
            <Path d={roughLine(4, 26, width - 4, 26, 5)} stroke={colors.ink} strokeWidth={1.4} fill="none" />
            <Path d={marks} stroke={colors.ink} strokeOpacity={0.5} strokeWidth={1} />
            <Path d={roughLine(6, 26, Math.max(7, you), 26, 8)} stroke={colors.tickGreen} strokeWidth={6} strokeLinecap="round" fill="none" />
          </Svg>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.pin, styles.you, { top: above + 36 }, place(you), { textAlign: align(you) }]}>
            you, {done} of {total}
          </Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  open: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6, color: colors.ink },
  headlineBox: { alignSelf: 'flex-start' },
  swipe: { left: -6, right: -10, top: 6, bottom: 4 },
  headline: { fontFamily: font.mono.bold, fontSize: 38, lineHeight: 48, letterSpacing: -2, color: colors.ink },
  rest: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  standing: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink, marginTop: space.sm },
  text: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: 2 },
  line: { marginTop: space.sm },
  drawing: { position: 'absolute', left: 0 },
  pin: { position: 'absolute', fontFamily: font.mono.regular, fontSize: 11, lineHeight: 14, color: colors.pencil },
  you: { fontFamily: font.mono.bold, color: colors.tickGreen },
});

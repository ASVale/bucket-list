import { useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { daysBetween, targetLine, type CalendarDate, type ProgressHistory, type Target } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { MONTHS } from '../../sheets/dateMaths';
import { dayOf, monthOf, shortDay } from '../../sheets/futureDates';
import { roughLine } from '../../sketch/paths';
import { useWordSize } from '../../sketch/useWordSize';
import { colors } from '../../tokens';

/** How tall the drawing is between its words. */
const DRAWN = 172;
/** How wide a letter of the labels is. */
const LETTER = 6.9;
const LEFT = 8;
const RIGHT = 14;

interface ProgressChartProps {
  progress: ProgressHistory;
  target?: Target;
  today: CalendarDate;
  doneWord: string;
  label: string;
}

/** The running total in pencil, against the line a finish date asks for. */
export function ProgressChart({ progress, target, today, doneWord, label }: ProgressChartProps) {
  const [width, setWidth] = useState(0);
  const [finger, setFinger] = useState<number | null>(null);
  const { points, total, done, undated } = progress;

  // The words above and below grow, and the drawing keeps its size between them.
  const { scale } = useWordSize();
  const TOP = 19 + 15 * scale;
  const FLOOR = TOP + DRAWN;
  const HEIGHT = FLOOR + 11 + 15 * scale;
  /** As big as asked, unless so many letters would then run into each other. */
  const fit = (letters: number) => Math.max(1, Math.min(scale, (width - LEFT - RIGHT) / (letters * LETTER)));

  const start = points[0].on;
  const aim = target ? targetLine(progress, target) : null;
  const end = aim && aim.to.on > today ? aim.to.on : today;
  const span = Math.max(1, daysBetween(start, end));
  const x = (on: CalendarDate) => LEFT + ((width - LEFT - RIGHT) * daysBetween(start, on)) / span;
  const y = (count: number) => FLOOR - ((FLOOR - TOP) * count) / Math.max(1, total);

  // Steps, because that is how it happened: nothing, nothing, then a tick.
  let line = `M${x(start)} ${y(undated)}`;
  for (const point of points) line += `H${x(point.on).toFixed(1)}V${y(point.count).toFixed(1)}`;
  line += `H${x(today).toFixed(1)}`;

  const pointAt = (at: number) => [...points].reverse().find((point) => x(point.on) <= at) ?? points[0];
  const held = finger === null ? null : pointAt(finger);
  const feel = (event: GestureResponderEvent) => {
    const at = event.nativeEvent.locationX;
    if (pointAt(at) !== held) haptic.tap();
    setFinger(at);
  };

  const day = (on: CalendarDate) =>
    span > 400 ? `${MONTHS[monthOf(on)]} ${on.slice(0, 4)}` : `${dayOf(on)} ${MONTHS[monthOf(on)]}`;
  const nowX = x(today);
  // Clear of the dashed line, which leaves the dot to the right.
  const nowLeft = nowX > 90 * scale && (aim !== null || nowX > width * 0.72);

  const finish = aim && end === aim.to.on ? `finish, ${shortDay(aim.to.on, today)}` : null;
  const last = end === today ? 'today' : day(end);
  const above = finish ? fit(`all ${total}  ${finish}`.length) : scale;
  const below = fit(`${day(start)}  ${last}`.length);
  const holding = Math.max(1, Math.min(scale, width / 180));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={feel}
      onResponderMove={feel}
      onResponderRelease={() => setFinger(null)}
      onResponderTerminate={() => setFinger(null)}
      style={{ height: HEIGHT }}>
      {width > 0 ? (
        <View style={styles.still}>
          <Svg width={width} height={HEIGHT}>
            <Path d={`M${LEFT} ${TOP}H${width - RIGHT}`} stroke={colors.pencil} strokeWidth={1} strokeDasharray="2 5" />
            <Path d={roughLine(2, FLOOR, width - 4, FLOOR, 4)} stroke={colors.ink} strokeWidth={1.5} fill="none" />
            {aim ? (
              <Path
                d={`M${x(aim.from.on < start ? start : aim.from.on)} ${y(aim.from.count)}L${x(aim.to.on)} ${y(aim.to.count)}`}
                stroke={colors.margin}
                strokeWidth={1.8}
                strokeDasharray="7 6"
                strokeLinecap="round"
              />
            ) : null}
            {/* Twice, a hair apart, the way a pencil goes over a line. */}
            <Path
              d={line}
              stroke={colors.ink}
              strokeOpacity={0.3}
              strokeWidth={1.3}
              fill="none"
              strokeLinejoin="round"
              transform="translate(0.9 1.2)"
            />
            <Path d={line} stroke={colors.ink} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {held ? (
              <>
                <Path d={`M${x(held.on)} ${TOP - 6}V${FLOOR}`} stroke={colors.pencil} strokeWidth={1} />
                <Circle
                  cx={x(held.on)}
                  cy={y(held.count)}
                  r={6}
                  fill={colors.highlighter}
                  stroke={colors.ink}
                  strokeWidth={1.6}
                />
              </>
            ) : (
              <Circle cx={nowX} cy={y(done)} r={5} fill={colors.ink} />
            )}
          </Svg>
          {held ? (
            <Text
              maxFontSizeMultiplier={holding}
              style={[
                styles.held,
                { width: 180 * holding, left: Math.min(Math.max(0, x(held.on) - 90 * holding), width - 180 * holding) },
              ]}>
              {shortDay(held.on, today)}: {held.count} {doneWord}
            </Text>
          ) : (
            <>
              <Text maxFontSizeMultiplier={above} style={[styles.label, { top: TOP - 4 - 15 * above, left: LEFT }]}>
                all {total}
              </Text>
              {done < total ? (
                <Text
                  maxFontSizeMultiplier={PLAIN}
                  style={[
                    styles.now,
                    { top: y(done) - (nowLeft ? 4 : 7) - 18 * scale },
                    nowLeft ? { right: width - nowX + 9, textAlign: 'right' } : { left: nowX - 3 },
                  ]}>
                  {done} now
                </Text>
              ) : null}
              {finish ? (
                <Text maxFontSizeMultiplier={above} style={[styles.finish, { top: TOP - 4 - 15 * above, right: RIGHT - 8 }]}>
                  {finish}
                </Text>
              ) : null}
            </>
          )}
          <Text maxFontSizeMultiplier={below} style={[styles.label, { top: FLOOR + 6, left: LEFT }]}>
            {day(start)}
          </Text>
          {nowX > 130 * scale && nowX < width - 100 * scale ? (
            <Text
              maxFontSizeMultiplier={below}
              style={[styles.label, styles.middle, { top: FLOOR + 6, width: 80 * scale, left: nowX - 40 * scale }]}>
              today
            </Text>
          ) : null}
          <Text maxFontSizeMultiplier={below} style={[styles.label, { top: FLOOR + 6, right: RIGHT - 8 }]}>
            {last}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  still: { pointerEvents: 'none' },
  label: { position: 'absolute', fontFamily: font.mono.regular, fontSize: 11, lineHeight: 15, color: colors.pencil },
  middle: { textAlign: 'center' },
  now: { position: 'absolute', fontFamily: font.mono.bold, fontSize: 14, lineHeight: 18, color: colors.ink },
  finish: { position: 'absolute', fontFamily: font.mono.medium, fontSize: 11, lineHeight: 15, color: colors.ink },
  held: {
    position: 'absolute',
    top: 2,
    textAlign: 'center',
    fontFamily: font.mono.bold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
  },
});

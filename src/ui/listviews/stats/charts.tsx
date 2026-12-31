import { useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

import type { Part, Period, ScoreColumn } from '@/core';
import { font } from '@/theme/fonts';

import { MONTHS } from '../../sheets/dateMaths';
import { TextButton } from '../../sketch/buttons';
import { roughLine } from '../../sketch/paths';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, space } from '../../tokens';
import { SCALE } from './Section';

const INITIALS = MONTHS.map((month) => month[0]);
const SHEET = '#FBFCF7';

/** Pencil shading, for filling a bar. */
function Hatch({ id }: { id: string }) {
  return (
    <Defs>
      <Pattern id={id} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(52)">
        <Path d="M0 1.3H5M0 3.7H5" stroke={colors.ink} strokeOpacity={0.62} strokeWidth={1.1} />
      </Pattern>
    </Defs>
  );
}

/** Pattern ids are shared by the whole page on web, so each drawing has its own. */
const useHatchId = () => useId().replace(/\W/g, '');

const BAR_FLOOR = 98;

/** One bar a month, each with its number on top. */
export function MonthBars({ periods, label }: { periods: Period[]; label: string }) {
  const [width, setWidth] = useState(0);
  const hatch = useHatchId();
  const most = Math.max(1, ...periods.map(({ done }) => done));
  const step = width / periods.length;
  const bar = Math.min(26, step - 7);
  // Figures grow as far as a month is wide; a year as far as the next one along.
  const { scale } = useWordSize();
  const figure = Math.max(1, Math.min(scale, step / 17));
  const january = periods.findIndex(({ key }, index) => index > 0 && key.endsWith('-01'));
  const yearly = Math.max(1, Math.min(scale, january > 0 ? (step * january) / 27 : scale));
  const height = BAR_FLOOR + 5 + 14 * scale + 13 * yearly + 2;
  const heightOf = (done: number) => ((BAR_FLOOR - 18 * figure) * done) / most;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ height }}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height} style={styles.over}>
            <Hatch id={hatch} />
            {periods.map(({ key, done }, index) => {
              if (done === 0) return null;
              const left = step * index + (step - bar) / 2;
              const top = BAR_FLOOR - heightOf(done);
              return (
                <Path
                  key={key}
                  d={`M${left} ${BAR_FLOOR}V${top}H${left + bar}V${BAR_FLOOR}Z`}
                  fill={`url(#${hatch})`}
                />
              );
            })}
            <Path
              d={periods
                .map(({ done }, index) => {
                  if (done === 0) return '';
                  const left = step * index + (step - bar) / 2;
                  const top = BAR_FLOOR - heightOf(done);
                  return (
                    roughLine(left, BAR_FLOOR, left, top, index + 1) +
                    roughLine(left - 1, top, left + bar + 1, top, index + 5) +
                    roughLine(left + bar, top, left + bar, BAR_FLOOR, index + 9)
                  );
                })
                .join('')}
              stroke={colors.ink}
              strokeWidth={1.5}
              strokeLinecap="round"
              fill="none"
            />
            <Path d={roughLine(0, BAR_FLOOR, width, BAR_FLOOR, 3)} stroke={colors.ink} strokeWidth={1.5} fill="none" />
          </Svg>
          {periods.map(({ key, done }, index) => {
            const month = Number(key.slice(5, 7)) - 1;
            return (
              <View key={key} style={[styles.column, { left: step * index, width: step }]}>
                {done > 0 ? (
                  <Text maxFontSizeMultiplier={figure} style={[styles.count, { top: BAR_FLOOR - heightOf(done) - 1 - 16 * figure }]}>
                    {done}
                  </Text>
                ) : null}
                <Text maxFontSizeMultiplier={SCALE} style={[styles.tick, styles.placed, { top: BAR_FLOOR + 5 }]}>
                  {INITIALS[month]}
                </Text>
                {index === 0 || month === 0 ? (
                  <Text
                    maxFontSizeMultiplier={yearly}
                    numberOfLines={yearly > 1.2 ? undefined : 1}
                    style={[
                      styles.year,
                      { top: BAR_FLOOR + 5 + 14 * scale },
                      yearly > 1.2 && (index === 0 ? styles.yearFirst : styles.yearWide),
                    ]}>
                    {key.slice(0, 4)}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </>
      ) : null}
    </View>
  );
}

/** Five-bar gates: the oldest chart there is. */
export function Tally({ name, count }: { name: string; count: number }) {
  const { scale } = useWordSize();
  const gates = Array.from({ length: Math.ceil(count / 5) }, (_, gate) => Math.min(5, count - gate * 5));
  return (
    <View accessible accessibilityLabel={`${name}: ${count}`} style={styles.tally}>
      <Text maxFontSizeMultiplier={SCALE} style={[styles.tallyName, { width: 78 + 58 * (scale - 1) }]}>
        {name}
      </Text>
      <View style={styles.gates}>
        {gates.map((marks, gate) => (
          <Svg key={gate} width={29} height={24} aria-hidden>
            <Path
              d={
                Array.from({ length: Math.min(4, marks) }, (_, i) =>
                  roughLine(5 + i * 5.4, 3, 4 + i * 5.4, 21, gate * 7 + i + 1),
                ).join('') + (marks === 5 ? roughLine(1, 18, 25, 5, gate + 3) : '')
              }
              stroke={colors.ink}
              strokeWidth={1.9}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        ))}
        {count === 0 ? (
          <Text maxFontSizeMultiplier={SCALE} style={styles.none}>
            none
          </Text>
        ) : null}
      </View>
      <Text maxFontSizeMultiplier={SCALE} style={styles.tallyCount}>
        {count}
      </Text>
    </View>
  );
}

/** A dot for every score, stacked where they agree. */
export function ScoreDots({ columns, average, label }: { columns: ScoreColumn[]; average: number; label: string }) {
  const [width, setWidth] = useState(0);
  const tallest = Math.max(...columns.map(({ items }) => items.length));
  const step = Math.min(12.5, 140 / tallest);
  const radius = Math.min(5.2, step / 2 - 0.5);
  const { scale } = useWordSize();
  const floor = tallest * step + 10 + 16 * scale;
  const x = (at: number) => 12 + ((width - 24) * at) / 10;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ height: floor + 8 + 14 * scale }}>
      {width > 0 ? (
        <>
          <Svg width={width} height={floor + 8}>
            <Path d={roughLine(4, floor, width - 4, floor, 6)} stroke={colors.ink} strokeWidth={1.5} fill="none" />
            <Path
              d={Array.from({ length: 11 }, (_, i) => `M${x(i)} ${floor}v${i % 5 ? 4 : 7}`).join('')}
              stroke={colors.ink}
              strokeWidth={1.2}
            />
            <Path d={`M${x(average)} ${2 + 16 * scale}V${floor}`} stroke={colors.margin} strokeWidth={1.6} strokeDasharray="5 4" />
            {columns.map(({ at, items }) =>
              items.map((item, index) => (
                <Circle
                  key={item.id}
                  cx={x(at)}
                  cy={floor - 2 - step * (index + 0.5)}
                  r={radius}
                  fill={colors.ink}
                  stroke={SHEET}
                  strokeWidth={0.8}
                />
              )),
            )}
          </Svg>
          <Text
            maxFontSizeMultiplier={SCALE}
            style={[
              styles.average,
              { width: 120 * scale, left: Math.min(Math.max(0, x(average) - 60 * scale), width - 120 * scale) },
            ]}>
            average {average.toFixed(1)}
          </Text>
          {[0, 5, 10].map((at) => (
            <Text
              key={at}
              maxFontSizeMultiplier={SCALE}
              style={[styles.tick, styles.axis, { top: floor + 7, left: x(at) - 15 }]}>
              {at}
            </Text>
          ))}
        </>
      ) : null}
    </View>
  );
}

const SHOWN = 8;

/** How far through each part of the list: a box per part, shaded as it fills. */
export function PartBars({ parts, doneWord, noun }: { parts: Part[]; doneWord: string; noun: string }) {
  const [all, setAll] = useState(false);
  const long = parts.length > SHOWN + 1;
  const shown = all || !long ? parts : parts.slice(0, SHOWN);
  return (
    <View>
      {shown.map((part, index) => (
        <PartBar key={part.name} part={part} seed={index + 1} doneWord={doneWord} />
      ))}
      {long ? (
        <TextButton
          label={all ? `Show the biggest ${SHOWN}` : `Show all ${parts.length} ${noun}`}
          onPress={() => setAll((open) => !open)}
        />
      ) : null}
    </View>
  );
}

function PartBar({ part: { name, done, total }, seed, doneWord }: { part: Part; seed: number; doneWord: string }) {
  const [width, setWidth] = useState(0);
  const hatch = useHatchId();
  const { large } = useWordSize();
  const whole = done === total;
  const fill = (width - 6) * (done / Math.max(1, total));
  return (
    <View accessible accessibilityLabel={`${name}: ${done} of ${total} ${doneWord}`} style={styles.part}>
      <View style={styles.partWords}>
        <Text numberOfLines={large ? undefined : 1} maxFontSizeMultiplier={SCALE} style={styles.partName}>
          {name}
        </Text>
        <Text maxFontSizeMultiplier={SCALE} style={[styles.partCount, whole && styles.whole]}>
          {whole ? `✓ all ${total}` : `${done} of ${total}`}
        </Text>
      </View>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.track}>
        {width > 0 ? (
          <Svg width={width} height={16} aria-hidden>
            <Hatch id={hatch} />
            <Path d={`M3 3H${width - 3}V13H3Z`} fill={SHEET} stroke={colors.pencil} strokeOpacity={0.7} strokeWidth={1} />
            {done > 0 ? (
              <>
                {whole ? <Rect x={3} y={3} width={fill} height={10} fill={colors.tickGreen} opacity={0.25} /> : null}
                <Rect x={3} y={3} width={fill} height={10} fill={`url(#${hatch})`} />
                <Path
                  d={roughLine(3 + fill, 0, 3 + fill, 16, seed)}
                  stroke={whole ? colors.tickGreen : colors.ink}
                  strokeWidth={2}
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            ) : null}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

export interface YearRow {
  year: string;
  /** Twelve counts; null for months that have not happened. */
  months: (number | null)[];
  total: number;
}

/** Every year as a row of months, the busier the darker, with the counts in. */
export function YearGrid({ rows, label }: { rows: YearRow[]; label: string }) {
  const most = Math.max(1, ...rows.flatMap(({ months }) => months.map((count) => count ?? 0)));
  const { scale, large } = useWordSize();
  const box = (count: number | null) => [
    styles.gridBox,
    count === null
      ? styles.gridAhead
      : { backgroundColor: count === 0 ? SHEET : `rgba(43,42,38,${(0.14 + (count / most) * 0.72).toFixed(2)})` },
  ];
  // Twelve across is too many for big figures: six to a row, each year under its own head.
  if (large) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.gridLarge}>
        {rows.map(({ year, months, total }) => (
          <View key={year}>
            <View style={styles.gridHead}>
              <Text maxFontSizeMultiplier={SCALE} style={styles.gridSum}>
                {year}
              </Text>
              <Text maxFontSizeMultiplier={SCALE} style={styles.gridSum}>
                {total} in all
              </Text>
            </View>
            <View style={styles.gridSix}>
              {months.map((count, index) => (
                <View key={index} style={styles.gridSixth}>
                  <Text maxFontSizeMultiplier={SCALE} style={styles.tick}>
                    {INITIALS[index]}
                  </Text>
                  <View style={[box(count), { height: 22 * scale }]}>
                    <Text maxFontSizeMultiplier={SCALE} style={[styles.gridCount, (count ?? 0) / most > 0.6 && styles.gridLight]}>
                      {count || ''}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.grid}>
      <View style={styles.gridRow}>
        <View style={styles.gridYear} />
        {INITIALS.map((initial, index) => (
          <Text key={index} maxFontSizeMultiplier={1.2} style={[styles.tick, styles.gridCell]}>
            {initial}
          </Text>
        ))}
        <Text maxFontSizeMultiplier={1.2} style={[styles.tick, styles.gridTotal]}>
          all
        </Text>
      </View>
      {rows.map(({ year, months, total }) => (
        <View key={year} style={styles.gridRow}>
          <Text maxFontSizeMultiplier={1.2} style={styles.gridYear}>
            {year}
          </Text>
          {months.map((count, index) => {
            const dark = (count ?? 0) / most;
            return (
              <View
                key={index}
                style={[styles.gridCell, box(count)]}>
                <Text maxFontSizeMultiplier={1.2} style={[styles.gridCount, dark > 0.6 && styles.gridLight]}>
                  {count || ''}
                </Text>
              </View>
            );
          })}
          <Text maxFontSizeMultiplier={1.2} style={[styles.gridTotal, styles.gridSum]}>
            {total}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  over: { position: 'absolute', overflow: 'visible' },
  placed: { position: 'absolute', left: 0, right: 0 },
  column: { position: 'absolute', top: 0, bottom: 0 },
  count: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: font.mono.bold,
    fontSize: 13,
    lineHeight: 16,
    color: colors.ink,
  },
  tick: { textAlign: 'center', fontFamily: font.mono.regular, fontSize: 11, lineHeight: 14, color: colors.pencil },
  year: {
    position: 'absolute',
    left: -6,
    right: -6,
    textAlign: 'center',
    fontFamily: font.mono.medium,
    fontSize: 10,
    lineHeight: 13,
    color: colors.ink,
  },
  yearFirst: { left: 0, right: 'auto', width: 60, textAlign: 'left' },
  yearWide: { left: -20, right: -20 },
  axis: { position: 'absolute', width: 30 },
  average: {
    position: 'absolute',
    top: 0,
    textAlign: 'center',
    fontFamily: font.mono.bold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
  },
  tally: { flexDirection: 'row', alignItems: 'center', minHeight: 36, gap: space.md },
  tallyName: { fontFamily: font.inter.medium, fontSize: 15, color: colors.ink },
  tallyCount: { minWidth: 28, textAlign: 'right', fontFamily: font.mono.bold, fontSize: 16, color: colors.ink },
  gates: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: 4, columnGap: 3 },
  none: { fontFamily: font.mono.regular, fontSize: 12, color: colors.pencil },
  part: { paddingVertical: 6 },
  partWords: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  partName: { flex: 1, fontFamily: font.inter.medium, fontSize: 15, lineHeight: 20, color: colors.ink },
  partCount: { fontFamily: font.mono.medium, fontSize: 13, color: colors.ink },
  whole: { fontFamily: font.mono.bold, color: colors.tickGreen },
  track: { height: 16, marginTop: 2 },
  grid: { gap: 4 },
  gridLarge: { gap: 20 },
  gridHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.md },
  gridSix: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 },
  gridSixth: { width: '16.66%', paddingHorizontal: 1 },
  gridRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  gridYear: { width: 38, fontFamily: font.mono.medium, fontSize: 12, color: colors.ink },
  gridCell: { flex: 1 },
  gridBox: { height: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#A9BDB4' },
  gridAhead: { borderStyle: 'dashed', borderColor: '#C9D6CF' },
  gridCount: { fontFamily: font.mono.medium, fontSize: 12, color: colors.ink },
  gridLight: { color: '#FFFFFF' },
  gridTotal: { width: 32, textAlign: 'right' },
  gridSum: { fontFamily: font.mono.bold, fontSize: 14, color: colors.ink },
});

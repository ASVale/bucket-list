import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import {
  cellsOf, columnLetter, dateClues, headingOf, IGNORE, readDate, readRating, rowsBelow, OFFERED, targetById, textOf,
  type Cell, type ColumnPlan, type Plan, type Scale, type Sheet,
} from '@/core/import';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { scrapText } from '../listsettings/scraps';
import { Chip } from '../sheets/Chip';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { Hatch } from './Ledger';
import { labelOf, useSheet } from './sheetStore';
import { Lined } from '../Lined';
import { LiveText } from '../a11y/Live';

const SCALES: readonly Scale[] = [5, 10, 100];
const DATES = ['doneOn', 'due', 'done'];

/** Every column with what it was taken for, any of which can be changed. */
export function ColumnsStep({ sheet, plan, onShow }: {
  sheet: Sheet;
  plan: Plan;
  /** Bring what is this far down the step into view. */
  onShow: (y: number) => void;
}) {
  const open = useSheet((state) => state.column);
  const tops = useRef(new Map<number, number>());
  const show = useRef(onShow);
  useEffect(() => {
    show.current = onShow;
  }, [onShow]);
  useEffect(() => {
    if (open === null) return;
    // Once the choices of the one open before have closed up.
    const timer = setTimeout(() => {
      const top = tops.current.get(open);
      if (top !== undefined) show.current(top);
    }, 80);
    return () => clearTimeout(timer);
  }, [open]);
  const named = plan.columns.some(({ target }) => target === 'title');
  return (
    <View>
      <Text style={styles.lead}>
        This is a guess, from the headings and what is under them. Press any that is wrong.
      </Text>
      {named ? null : (
        <LiveText style={[scrapText.problem, styles.problem]}>
          One column has to be the name. Press the one that says what each thing is called.
        </LiveText>
      )}
      {plan.columns.map((column, index) => (
        <View key={index} onLayout={({ nativeEvent: { layout } }) => tops.current.set(index, layout.y)}>
          <Column sheet={sheet} plan={plan} column={column} index={index} open={open === index} />
        </View>
      ))}
    </View>
  );
}

function Column({ sheet, plan, column, index, open }: {
  sheet: Sheet;
  plan: Plan;
  column: ColumnPlan;
  index: number;
  open: boolean;
}) {
  const reduced = useReducedMotion();
  const { openColumn, setTarget } = useSheet.getState();
  const below = useMemo(() => rowsBelow(sheet, plan.headings), [sheet, plan.headings]);
  const samples = useMemo(() => cellsOf(below, index, 3), [below, index]);
  const heading = headingOf(sheet, plan.headings, index);
  const letter = columnLetter(index);
  const { target } = column;
  const out = target === IGNORE;
  const big = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;
  // Nothing under it and nothing over it: there is no column here to speak of.
  if (samples.length === 0 && !heading) return null;

  return (
    <View style={[styles.column, open && styles.columnOpen]}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        accessibilityLabel={`Column ${letter}${heading ? `, ${heading}` : ''}: ${labelOf(target)}. ${open ? 'Close' : 'Change it'}`}
        onPress={() => {
          haptic.step();
          openColumn(open ? null : index);
        }}
        style={[styles.head, big && styles.stacked]}>
        <Text style={[styles.letter, big && { width: 48 }]} maxFontSizeMultiplier={PLAIN}>{letter}</Text>
        <View style={[styles.words, big && styles.across]}>
          <Lined style={styles.heading} numberOfLines={1}>{heading || `Column ${letter}`}</Lined>
          <Lined style={styles.samples} numberOfLines={1}>
            {samples.length > 0 ? samples.map((cell) => textOf(cell).replace(/\s+/g, ' ').slice(0, 40)).join(' · ') : 'Nothing under it'}
          </Lined>
        </View>
        {out ? <Hatch /> : null}
        <View style={[styles.target, big && styles.below]}>
          {out ? null : <Sketch key={target} mark="swipe" color={colors.highlighter} seed={index + 2} style={styles.swipe} />}
          <Lined style={[styles.targetText, out && { color: '#5F5A50' }]} numberOfLines={1}>{labelOf(target)}</Lined>
        </View>
      </Pressable>

      <Understood column={column} index={index} samples={samples} sheet={sheet} plan={plan} />

      {open ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(160)} style={styles.choices}>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={`What is column ${letter}?`}>
            {[...OFFERED.map(({ id }) => id), IGNORE].map((id) => (
              <Chip key={id} label={id === IGNORE ? 'Leave it out' : labelOf(id)} on={target === id} onPress={() => setTarget(index, id)} />
            ))}
          </View>
          <Text style={scrapText.quiet}>
            {targetById(target)?.hint ?? 'Nothing in this column will come in.'}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const longDate = (on: string) => {
  const [year, month, day] = on.split('-').map(Number);
  return `${day} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month - 1]} ${year}`;
};

/** For dates and ratings, which can be taken more than one way: how they were. */
function Understood({ column, index, samples, sheet, plan }: {
  column: ColumnPlan;
  index: number;
  samples: readonly Cell[];
  sheet: Sheet;
  plan: Plan;
}) {
  const { setScale, setMonthFirst } = useSheet.getState();
  const { target, scale, monthFirst } = column;
  const below = useMemo(() => rowsBelow(sheet, plan.headings), [sheet, plan.headings]);
  const clues = useMemo(() => (DATES.includes(target) ? dateClues(below, index) : null), [below, index, target]);

  if (target === 'rating') {
    const shown = samples.flatMap((cell) => {
      const score = readRating(cell, scale);
      return score === null ? [] : [`${textOf(cell).trim().slice(0, 12)} is ${score.toFixed(1)}`];
    });
    return (
      <View style={styles.understood}>
        <View style={styles.row}>
          {SCALES.map((one) => (
            <Chip key={one} label={`Out of ${one}`} accessibilityLabel={`Ratings are out of ${one}`} on={scale === one} onPress={() => setScale(index, one)} />
          ))}
        </View>
        <Text style={scrapText.quiet}>
          {shown.length > 0 ? `As a score out of 10, ${shown.join(', ')}.` : `Nothing here is a rating out of ${scale}.`}
        </Text>
      </View>
    );
  }

  if (!clues) return null;
  // One that could be either way round says most about how they are being read.
  const telling = clues.either > 0 ? cellsOf(below, index, below.length).find((cell) => readDate(cell)?.either) : samples.find((cell) => readDate(cell));
  const date = telling === undefined ? null : readDate(telling, { monthFirst, from1904: sheet.from1904 });
  if (!date || telling === undefined) return null;
  return (
    <View style={styles.understood}>
      <Text style={scrapText.quiet}>“{textOf(telling).trim().slice(0, 30)}” is read as {longDate(date.on)}.</Text>
      {clues.either > 0 ? (
        <>
          <View style={styles.row}>
            <Chip label="Day first" on={!monthFirst} onPress={() => setMonthFirst(index, false)} />
            <Chip label="Month first" on={monthFirst} onPress={() => setMonthFirst(index, true)} />
          </View>
          {clues.american > 0 && !monthFirst ? (
            <Text style={scrapText.problem}>
              Some here only make sense month first, as in America. If the sheet came from there, choose “Month first”.
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: colors.pencil, marginBottom: space.md },
  problem: { marginBottom: space.md },
  column: { borderTopWidth: 1, borderTopColor: colors.rule, paddingVertical: space.xs },
  columnOpen: { backgroundColor: '#FBFBF4' },
  // Larger words: what the column becomes goes under what is in it.
  stacked: { flexWrap: 'wrap' },
  across: { flexBasis: '70%' },
  below: { maxWidth: '100%', marginLeft: 42 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60 },
  letter: {
    width: 30,
    textAlign: 'center',
    fontFamily: font.mono.medium,
    fontSize: 13,
    color: '#5F7D68',
  },
  words: { flex: 1, minWidth: 0 },
  heading: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  samples: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
  target: { minHeight: minTouch, maxWidth: 150, justifyContent: 'center', paddingHorizontal: space.sm },
  swipe: { top: 9, bottom: 9 },
  targetText: { fontFamily: font.inter.semibold, fontSize: 15, color: colors.ink },
  understood: { paddingLeft: 42, paddingBottom: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  choices: { paddingLeft: 34, paddingRight: space.sm, paddingBottom: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
});

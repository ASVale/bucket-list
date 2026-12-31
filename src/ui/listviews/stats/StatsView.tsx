import { useRouter } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flags } from '@/config/flags';
import {
  byGroup,
  byTag,
  dateIn,
  datedDone,
  extremes,
  factSummaries,
  milestonesOf,
  MIN_FOR_PROGRESS,
  MIN_FOR_SPREAD,
  perMonth,
  perYear,
  progressOf,
  ratingSpread,
  scoreColumns,
  type DatedItem,
  type ItemId,
} from '@/core';
import { countOf, pluralOf } from '@/core/schedule/words';
import { roundNoun } from '@/forms/plain/wording';
import { useCan } from '@/state/entitlements';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../../layout';
import { MemberOnly } from '../../premium';
import { shortDay } from '../../sheets/futureDates';
import { InkButton } from '../../sketch/buttons';
import { Sketch } from '../../sketch/Sketch';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, space } from '../../tokens';
import { ExampleNote } from '../ExampleNote';
import { ViewFrame } from '../ViewFrame';
import { MonthBars, PartBars, ScoreDots, Tally, YearGrid, type YearRow } from './charts';
import { GraphPaper } from './GraphPaper';
import { FactPair, ItemLine, PlainLine, Scores } from './lines';
import { ProgressChart } from './ProgressChart';
import { NotYet, SCALE, Section } from './Section';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December',
];
/** "2026-12" → "December 2026" */
const monthName = (key: string) => `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;

export function StatsView({ listId }: { listId: string }) {
  return (
    <ViewFrame listId={listId} view="stats" paper={<GraphPaper />}>
      {(list) => (list.stats.total === 0 ? <Blank listId={listId} /> : <Stats list={list} />)}
    </ViewFrame>
  );
}

function Blank({ listId }: { listId: string }) {
  const router = useRouter();
  return (
    <View style={styles.blank}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.blankTitle}>Nothing to count</Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.says}>
        There is nothing on this list yet, so there is nothing to draw. Write something on it first.
      </Text>
      <InkButton label="Go to the list" onPress={() => router.dismissTo(`/list/${listId}?side=back`)} />
    </View>
  );
}

function yearRows(dated: readonly DatedItem[], now: Date): YearRow[] {
  const thisMonth = dateIn(now).slice(0, 7);
  const counts = new Map<string, number>();
  for (const { on } of dated) counts.set(on.slice(0, 7), (counts.get(on.slice(0, 7)) ?? 0) + 1);
  return perYear(dated, now)
    .map(({ key, done }) => ({
      year: key,
      total: done,
      months: Array.from({ length: 12 }, (_, index) => {
        const month = `${key}-${String(index + 1).padStart(2, '0')}`;
        return counts.get(month) ?? (month > thisMonth ? null : 0);
      }),
    }))
    .reverse();
}

function Stats({ list }: { list: ListState }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size, gutter } = useLayout();
  const { collection, tracker, items, stats } = list;
  const { wording } = collection;
  const checklist = collection.kind === 'checklist';
  const today = dateIn(new Date());

  const sums = useMemo(() => {
    const now = new Date();
    const dated = datedDone(items);
    return {
      dated,
      progress: progressOf(items),
      months: perMonth(dated, now),
      years: yearRows(dated, now),
      milestones: milestonesOf(dated),
      spread: ratingSpread(items),
      columns: scoreColumns(items),
      best: extremes(items),
      groups: byGroup(items),
      tags: byTag(items),
      facts: factSummaries(items),
    };
  }, [items]);
  const { dated, progress, months, years, milestones, spread, columns, best, groups, tags, facts } = sums;

  const open = (itemId: ItemId) => router.push(`/list/${collection.id}/item/${itemId}`);
  const left: ReactNode[] = [];
  const right: ReactNode[] = [];

  // ---- progress ----

  if (!checklist) {
    const days = new Set(dated.map(({ on }) => on)).size;
    const target = flags.dueDates ? tracker.target : undefined;
    left.push(
      progress ? (
        <Section
          key="progress"
          title="How it has gone"
          says={
            `${stats.done} ${wording.done} since ${shortDay(progress.points[0].on, today)}.` +
            (target ? ` The dashed line is a steady pace to finish by ${shortDay(target.finishBy, today)}.` : '') +
            (progress.undated > 0 ? ` ${progress.undated} with no date are counted from the start.` : '')
          }>
          <ProgressChart
            progress={progress}
            target={target}
            today={today}
            doneWord={wording.done}
            label={`${stats.done} of ${stats.total} ${wording.done}, since ${shortDay(progress.points[0].on, today)}`}
          />
        </Section>
      ) : (
        <Section key="progress" title="How it has gone">
          <NotYet
            ghost="line"
            text={`A line needs ${MIN_FOR_PROGRESS} different days with something ${wording.done}. So far there ${days === 1 ? 'is 1' : `are ${days}`}.`}
          />
        </Section>
      ),
    );

    // ---- months ----

    const lately = months.reduce((sum, { done }) => sum + done, 0);
    const busiest = months.reduce((most, month) => (month.done > most.done ? month : most), months[0]);
    const latest = milestones ? (milestones.latest ?? milestones.first) : null;
    left.push(
      <Section
        key="months"
        title="The last 12 months"
        says={
          lately === 0
            ? undefined
            : `${lately} ${wording.done}. ` +
              (busiest.done > 1
                ? `The most was ${busiest.done}, in ${monthName(busiest.key)}.`
                : 'Never more than one in a month.')
        }>
        {lately > 0 ? (
          <MonthBars
            periods={months}
            label={months
              .filter(({ done }) => done > 0)
              .map(({ key, done }) => `${monthName(key)}: ${done}`)
              .join(', ')}
          />
        ) : (
          <NotYet
            ghost="bars"
            text={
              latest
                ? `Nothing ${wording.done} in a year. The last was ${latest.item.title}, ${shortDay(latest.on, today)}.`
                : `Nothing ${wording.done} with a date yet. Each one you tick puts a mark in its month.`
            }
          />
        )}
      </Section>,
    );
  }

  // ---- firsts and lasts, or the rounds of a checklist ----

  if (checklist) {
    const { rounds } = tracker;
    const round = roundNoun(collection.title);
    left.push(
      <Section key="rounds" title={`Every ${round}`}>
        {rounds?.completed ? (
          <View>
            <PlainLine lead="So far" title={`Finished ${pluralOf(round)}`} value={String(rounds.completed)} />
            {rounds.lastFinishedAt ? (
              <PlainLine
                lead="The last one"
                title={rounds.left.length === 0 ? 'Everything ticked' : `${rounds.left.length} not ticked`}
                value={shortDay(dateIn(new Date(rounds.lastFinishedAt)), today)}
              />
            ) : null}
          </View>
        ) : (
          <NotYet
            ghost="bars"
            text={`When this one is done, start a new ${round} from the list. Each one you finish is counted here.`}
          />
        )}
      </Section>,
    );
  } else if (milestones?.latest) {
    const { first, latest, longestGap, bestMonth } = milestones;
    left.push(
      <Section key="milestones" title="Firsts and lasts">
        <View>
          <ItemLine lead="First" item={first.item} value={shortDay(first.on, today)} open={open} />
          <ItemLine lead="Latest" item={latest.item} value={shortDay(latest.on, today)} open={open} />
          {bestMonth ? (
            <PlainLine
              lead={bestMonth.alsoCount > 0 ? `Best month (level with ${bestMonth.alsoCount} more)` : 'Best month'}
              title={monthName(bestMonth.month)}
              value={String(bestMonth.done)}
            />
          ) : null}
          {longestGap ? (
            <PlainLine
              lead="Longest gap"
              title={`${shortDay(longestGap.from.on, today)} to ${shortDay(longestGap.to.on, today)}`}
              value={`${longestGap.days} days`}
            />
          ) : null}
        </View>
      </Section>,
    );
  }

  // ---- ratings ----

  if (!checklist) {
    const scores = items.flatMap((item) => (item.status === 'done' && item.score !== undefined ? [item.score] : []));
    const average = scores.reduce((sum, value) => sum + value, 0) / Math.max(1, scores.length);
    right.push(
      <Section
        key="ratings"
        title="What you made of them"
        says={
          spread && spread.unrated > 0
            ? `${spread.rated} rated. ${spread.unrated} ${wording.done} without a rating.`
            : undefined
        }>
        {spread ? (
          <>
            <View>
              <Tally name="Loved it" count={spread.counts.loved} />
              <Tally name="Liked it" count={spread.counts.liked} />
              <Tally name="So-so" count={spread.counts.meh} />
            </View>
            {columns.length > 0 ? (
              <ScoreDots
                columns={columns}
                average={average}
                label={`Average ${average.toFixed(1)}. ${columns.map((column) => `${column.items.length} at ${column.at}`).join(', ')}`}
              />
            ) : (
              <NotYet ghost="dots" text={`Rate ${MIN_FOR_SPREAD - spread.rated} more to see how your scores spread.`} />
            )}
            {best ? <Scores heading="Best" items={best.top} open={open} /> : null}
            {best && best.bottom.length > 0 ? (
              <Scores heading="Bottom of the pile" items={best.bottom} open={open} />
            ) : null}
          </>
        ) : (
          <NotYet ghost="dots" text="Nothing rated yet. Say what you thought when you tick something, and it is tallied here." />
        )}
      </Section>,
    );
  }

  // ---- parts and facts: only for lists that have them ----

  if (groups.length > 0) {
    const whole = groups.filter(({ done, total }) => done === total).length;
    right.push(
      <Section
        key="groups"
        title="Section by section"
        says={whole > 0 ? `${whole} of ${groups.length} finished.` : undefined}>
        <PartBars parts={groups} doneWord={wording.done} noun="sections" />
      </Section>,
    );
  }
  if (tags.length > 0) {
    right.push(
      <Section key="tags" title="By tag">
        <PartBars parts={tags} doneWord={wording.done} noun="tags" />
      </Section>,
    );
  }
  if (facts.length > 0) {
    right.push(
      <Section key="facts" title="For the record" says={`Out of the ${pluralOf(wording.noun)} you have ${wording.done}.`}>
        <View>
          {facts.map((fact) => (
            <FactPair key={fact.key} fact={fact} doneWord={wording.done} open={open} />
          ))}
        </View>
      </Section>,
    );
  }

  // ---- the long view ----

  if (!checklist) {
    left.push(
      <Section
        key="years"
        title="Year by year"
        says={years.length > 1 ? 'The darker the square, the more that month.' : undefined}>
        {years.length > 1 ? (
          <LongView rows={years} />
        ) : (
          <NotYet ghost="bars" text="This needs two different years before there is anything to compare." />
        )}
      </Section>,
    );
  }

  const { large } = useWordSize();
  const twoColumns = size === 'regular';
  return (
    <ScrollView
      contentContainerStyle={[
        styles.page,
        { paddingHorizontal: gutter, paddingBottom: insets.bottom + 56, maxWidth: twoColumns ? 1080 : 600 },
      ]}>
      {large ? <ExampleNote tracker={tracker} onPage /> : null}
      <Headline list={list} />
      {twoColumns ? (
        <View style={styles.columns}>
          <View style={styles.column}>{left}</View>
          <View style={styles.column}>{right}</View>
        </View>
      ) : (
        <View style={styles.sections}>
          {left}
          {right}
        </View>
      )}
    </ScrollView>
  );
}

/** What the long view looks like, for people who do not have it. Not their list. */
const EXAMPLE: YearRow[] = [
  { year: '2026', months: [2, 1, 4, 3, 5, 2, 6, 8, 3, 2, null, null], total: 36 },
  { year: '2025', months: [1, 0, 2, 2, 3, 4, 5, 3, 2, 1, 0, 2], total: 25 },
  { year: '2024', months: [0, 0, 1, 0, 2, 3, 2, 4, 1, 0, 1, 0], total: 14 },
];

/** Members see their own years; everyone else a made-up example, marked as one. */
function LongView({ rows }: { rows: YearRow[] }) {
  const allowed = useCan('stats.trends');
  const { scale } = useWordSize();
  return (
    <MemberOnly capability="stats.trends" name="Every year, side by side">
      {allowed ? (
        <YearGrid rows={rows} label={rows.map(({ year, total }) => `${year}: ${total}`).join(', ')} />
      ) : (
        <View style={[styles.exampleRoom, { paddingTop: 36 + 28 * (scale - 1) }]}>
          <YearGrid rows={EXAMPLE} label="An example" />
          <Text maxFontSizeMultiplier={SCALE} style={styles.example}>
            An example, not your list.
          </Text>
        </View>
      )}
    </MemberOnly>
  );
}

/** "7 of 22 jobs done", as big as it deserves. */
function Headline({ list }: { list: ListState }) {
  const { stats, collection } = list;
  const { wording } = collection;
  const { large } = useWordSize();
  const finished = stats.todo === 0;
  const things = countOf(stats.total, wording.noun).replace(/^\S+/, String(stats.total));
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`${stats.done} of ${things} ${wording.done}, ${stats.percent} per cent`}
      style={[styles.headline, large && styles.headlineLarge]}>
      <View>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.big}>
          {stats.done}
        </Text>
        {finished ? (
          <Sketch mark="ring" color={colors.tickGreen} strokeWidth={2.6} seed={4} style={styles.ring} />
        ) : null}
      </View>
      <View style={[styles.headWords, large && styles.headBelow]}>
        <Text maxFontSizeMultiplier={SCALE} style={styles.of}>
          of {things} {wording.done}
        </Text>
        <Text maxFontSizeMultiplier={SCALE} style={styles.says}>
          {finished ? 'Every last one.' : `${stats.percent}%, with ${stats.todo} to go`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { width: '100%', alignSelf: 'center', paddingTop: space.sm },
  headline: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.xl },
  big: {
    fontFamily: font.mono.bold,
    fontSize: 72,
    lineHeight: 84,
    letterSpacing: -5,
    color: colors.ink,
    paddingRight: 5,
  },
  ring: { left: -10, right: -10, top: 2, bottom: 2 },
  headWords: { flex: 1 },
  headlineLarge: { flexWrap: 'wrap', rowGap: 0 },
  headBelow: { flexGrow: 1, flexShrink: 1, flexBasis: 220 },
  of: { fontFamily: font.inter.bold, fontSize: 21, lineHeight: 27, color: colors.ink },
  says: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.pencil },
  sections: { gap: 40 },
  columns: { flexDirection: 'row', gap: 56 },
  column: { flex: 1, gap: 44 },
  exampleRoom: {},
  example: {
    fontFamily: font.inter.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.pencil,
    marginTop: space.sm,
  },
  blank: { flex: 1, justifyContent: 'center', alignSelf: 'center', maxWidth: 420, padding: space.xl, gap: space.md },
  blankTitle: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 34, color: colors.ink },
});

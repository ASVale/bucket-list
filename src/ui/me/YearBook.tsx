import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { FlatList, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { scoreOf } from '@/core/rating';
import { allItems } from '@/core/tracker';
import { useCan, useEntitlements } from '@/state/entitlements';
import { myTrackers, useMyTrackers } from '@/state/rewards';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { monthName } from '../rewards/words';
import { PencilButton } from '../sketch/buttons';
import { BackButton, useBack } from '../social/bits';
import { useLarger } from '../shell/larger';
import { colors, space } from '../tokens';
import { YearCover } from './YearCover';
import { yearFromAddress } from './yearText';
import { BucketScreen } from '../brand/BucketLoad';

interface Line { key: string; at: number; month: number; day: number; title: string; list: string; score?: number; note?: string }
interface Heading { key: string; heading: number; done: number }

/** Everything done in a year, in order, notes and all: only its owner ever sees it. */
function linesOf(year: number): (Heading | Line)[] {
  const { lists, trackers: all } = useStore.getState();
  const trackers = myTrackers(all);
  const lines: Line[] = [];
  for (const collection of Object.values(lists)) {
    const tracker = trackers[collection.id];
    if (!tracker || collection.kind === 'checklist') continue;
    for (const { id, title } of allItems(collection, tracker)) {
      const entry = tracker.entries[id];
      if (entry?.status !== 'done' || !entry.doneAt) continue;
      const when = new Date(entry.doneAt);
      if (when.getFullYear() !== year) continue;
      lines.push({
        key: `${collection.id}/${id}`, at: when.getTime(), month: when.getMonth() + 1, day: when.getDate(),
        title, list: collection.title, score: scoreOf(tracker.ratings, id) ?? undefined, note: entry.note,
      });
    }
  }
  lines.sort((a, b) => a.at - b.at);
  return lines.flatMap((line, index) =>
    lines[index - 1]?.month === line.month
      ? [line]
      : [{ key: `month${line.month}`, heading: line.month, done: lines.filter(({ month }) => month === line.month).length }, line],
  );
}

/** The year laid out as pages to keep, and in a browser to print. */
export function YearBook() {
  const { year: asked } = useLocalSearchParams<{ year?: string }>();
  const router = useRouter();
  const { k } = useLarger();
  const insets = useSafeAreaInsets();
  const { width: screen, gutter } = useLayout();
  const hydrated = useStore((state) => state.hydrated);
  const trackers = useMyTrackers(useStore((state) => state.trackers));
  const known = useEntitlements((state) => state.hydrated);
  const allowed = useCan('year.book');
  const year = hydrated ? yearFromAddress(asked, allowed) : new Date().getFullYear();
  const back = useBack('/me' as Href);
  const rows = useMemo(() => (hydrated && trackers ? linesOf(year) : []), [hydrated, trackers, year]);
  const width = Math.min(screen - insets.left - insets.right - gutter * 2, 640);

  // Reached by its address without being a member: the free summary instead.
  useEffect(() => {
    if (hydrated && known && !allowed) router.replace('/me/year' as Href);
  }, [hydrated, known, allowed, router]);
  if (!hydrated || !allowed) return <BucketScreen label="Opening your year book" quiet style={styles.fill} />;

  return (
    <View style={styles.fill}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        // A printed copy needs every page, not only those in view.
        initialNumToRender={Platform.OS === 'web' ? Math.max(1, rows.length) : 16}
        contentContainerStyle={{ alignItems: 'center', paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + space.xxxl }}
        ListHeaderComponent={
          <View style={{ width }}>
            <BackButton onPress={back} />
            <View style={styles.cover}><YearCover year={year} width={Math.min(210, width * 0.5)} /></View>
            {Platform.OS === 'web' && rows.length > 0 ? <PencilButton label="Print it" onPress={() => window.print()} style={styles.print} /> : null}
            {rows.length === 0 ? <Text style={styles.empty}>Nothing from {year} is written down yet.</Text> : null}
          </View>
        }
        renderItem={({ item }) =>
          'heading' in item ? (
            <View style={[styles.month, { width }]}>
              <Text style={styles.monthName} accessibilityRole="header">{monthName(item.heading)}</Text>
              <Text style={styles.monthCount}>{item.done}</Text>
            </View>
          ) : (
            <View style={[styles.line, { width }]}>
              <Text style={[styles.day, { width: 28 * k }]} maxFontSizeMultiplier={PLAIN}>{item.day}</Text>
              <View style={styles.text}>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.list}>{item.list}</Text>
                {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
              </View>
              {item.score === undefined ? null : <Text style={styles.score} maxFontSizeMultiplier={PLAIN}>{item.score.toFixed(1)}</Text>}
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#FBF6E8' },
  cover: { alignItems: 'center', marginTop: space.xl, marginBottom: space.lg },
  print: { alignSelf: 'center' },
  empty: { fontFamily: font.inter.regular, fontSize: 17, lineHeight: 25, color: colors.pencil, textAlign: 'center' },
  month: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', borderBottomWidth: 2, borderBottomColor: colors.ink, marginTop: 40, paddingBottom: 4 },
  monthName: { fontFamily: font.inter.bold, fontSize: 28, lineHeight: 35, letterSpacing: -0.7, color: colors.ink },
  monthCount: { fontFamily: font.mono.medium, fontSize: 15, color: colors.pencil },
  line: { flexDirection: 'row', gap: space.md, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#DFD6BE' },
  day: { fontFamily: font.mono.bold, fontSize: 16, lineHeight: 23, color: '#A33A2E' },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 23, color: colors.ink },
  list: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  note: { fontFamily: font.caveat.semibold, fontSize: 21, lineHeight: 26, color: '#1F3F7A', marginTop: 4 },
  score: { fontFamily: font.mono.bold, fontSize: 17, lineHeight: 23, color: colors.ink },
});

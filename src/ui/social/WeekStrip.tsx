import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Activity } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { useMyActivity } from '@/state/social';
import { font } from '@/theme/fonts';

import { roughLine } from '../sketch/paths';
import { colors, space } from '../tokens';
import { Stuck } from './bits';
import { daysAgo, firstName } from './words';
import { Lined } from '../Lined';

export interface WeekLine { id: string; name: string; count: number }

/** Who ticked something in the last seven days, by name: never by number. */
export function weekOf(feed: readonly Activity[], now: Date): WeekLine[] {
  const people = new Map<string, WeekLine>();
  for (const entry of feed) {
    if (entry.kind !== 'ticked' || daysAgo(entry.at, now) >= 7) continue;
    const line = people.get(entry.person.id) ?? { id: entry.person.id, name: firstName(entry.person.displayName), count: 0 };
    line.count += 1;
    people.set(entry.person.id, line);
  }
  return [...people.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
}

/** Pencil tally marks, in fives. More than fifteen end in "and more". */
function Tally({ count: n }: { count: number }) {
  const shown = Math.min(n, 15);
  let d = '';
  let x = 4;
  for (let i = 0; i < shown; i++) {
    if (i % 5 === 4) {
      d += roughLine(x - 30, 19, x - 4, 5, i + 3);
      x += 6;
    } else {
      d += roughLine(x, 3, x + 1.5, 21, i + n);
      x += 7;
    }
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Svg width={x + 4} height={24}><Path d={d} stroke={colors.ink} strokeWidth={1.8} fill="none" strokeLinecap="round" /></Svg>
      {n > shown ? <Text style={styles.more}>and more</Text> : null}
    </View>
  );
}

/** "This week": a strip off a jotter with a tally for each person. No winner. */
export function WeekStrip({ feed }: { feed: readonly Activity[] }) {
  const mine = useMyActivity();
  const shares = useSession((state) => state.profile?.shareActivity ?? false);
  const lines = useMemo(() => {
    const now = new Date();
    const friends = weekOf(feed, now);
    const me = weekOf(mine.items, now)[0];
    return me ? [...friends, { ...me, id: 'me', name: 'You' }] : friends;
  }, [feed, mine.items]);
  if (lines.length === 0) return null;
  const all = lines.reduce((sum, line) => sum + line.count, 0);
  return (
    <Stuck tilt={-0.6} style={styles.strip}>
      <Text style={styles.title} accessibilityRole="header">
        {all === 1 ? 'One thing ticked this week' : `${all} things ticked this week`}
      </Text>
      {lines.map((line) => (
        <View key={line.id} style={styles.line} accessible accessibilityLabel={`${line.name}, ${line.count}`}>
          <Lined style={styles.name} numberOfLines={1}>{line.name}</Lined>
          <Tally count={line.count} />
        </View>
      ))}
      {!shares && lines.some((line) => line.id === 'me') ? (
        <Text style={styles.note}>Your line here is only for you. Sharing what you do is off, in Settings.</Text>
      ) : null}
    </Stuck>
  );
}

const styles = StyleSheet.create({
  strip: { paddingVertical: space.md, marginTop: 6 },
  title: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink, marginBottom: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, borderTopColor: colors.rule, minHeight: 32 },
  name: { width: 84, fontFamily: font.inter.medium, fontSize: 14.5, color: colors.ink },
  more: { fontFamily: font.inter.regular, fontSize: 13, color: colors.pencil },
  note: { fontFamily: font.inter.regular, fontSize: 12.5, lineHeight: 17, color: colors.pencil, borderTopWidth: 1, borderTopColor: colors.rule, paddingTop: 6 },
});

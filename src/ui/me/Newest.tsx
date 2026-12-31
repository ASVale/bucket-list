import { useRouter, type Href } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { badgeById, nextUp, toAnnounce } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Badge } from '../rewards/art';
import { CellLabel } from '../rewards/BadgeCell';
import { shortDate, trophyPath } from '../rewards/words';
import { useLarger } from '../shell/larger';
import { space } from '../tokens';
import { FIRST_BADGE } from './FirstBadge';
import { sage } from './look';

/** The last few badges earned. */
export function Newest({ width }: { width: number }) {
  const router = useRouter();
  const state = useRewards();
  const { unlocks } = state;
  const { k, big } = useLarger();
  const across = Math.max(big ? 2 : 3, Math.min(6, Math.floor(width / (104 * k))));
  // Larger, there is room for fewer in a row, so they go in two.
  const most = big ? across * 2 : across;
  const newest = useMemo(
    () =>
      toAnnounce(unlocks.filter(({ kind }) => kind === 'badge'))
        .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
        .slice(0, most),
    [unlocks, most],
  );
  // Before the first one: those that are easiest to get.
  const waiting = useMemo(
    () =>
      newest.length > 0
        ? []
        : nextUp(state, most * 3)
            .filter(({ kind, refId }) => kind === 'badge' && refId !== FIRST_BADGE)
            .slice(0, most),
    [newest, state, most],
  );
  const cell = width / across;
  const size = Math.min(92, cell - 16);
  if (newest.length === 0) {
    return (
      <Rows of={waiting} across={across}>
        {(step) => (
          <Pressable
            key={step.refId}
            accessibilityRole="button"
            accessibilityLabel={`${step.name}. ${step.how} Not yet`}
            onPress={() => {
              haptic.tap();
              router.push(trophyPath(step.refId) as Href);
            }}
            style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.75 : 1 }]}>
            <Badge id={step.refId} tier={1} size={size} state="blind" />
            <CellLabel room={cell - 8} muted>{badgeById(step.refId)?.name ?? ''}</CellLabel>
            <Text style={styles.how} maxFontSizeMultiplier={PLAIN}>{step.how}</Text>
          </Pressable>
        )}
      </Rows>
    );
  }
  return (
    <Rows of={newest} across={across}>
      {(unlock) => (
        <Pressable
          key={unlock.id}
          accessibilityRole="button"
          accessibilityLabel={`${unlock.name}. ${unlock.how}${unlock.at ? ` ${shortDate(unlock.at)}` : ''}`}
          onPress={() => {
            haptic.tap();
            router.push(trophyPath(unlock.refId) as Href);
          }}
          style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.75 : 1 }]}>
          <Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} />
          <CellLabel room={cell - 8} note={unlock.at ? shortDate(unlock.at) : undefined}>{badgeById(unlock.refId)?.name ?? ''}</CellLabel>
        </Pressable>
      )}
    </Rows>
  );
}

/** So many to a row. */
function Rows<T>({ of, across, children }: { of: readonly T[]; across: number; children: (one: T) => ReactNode }) {
  const rows = Array.from({ length: Math.ceil(of.length / across) }, (_, row) => of.slice(row * across, (row + 1) * across));
  return rows.map((row, at) => (
    <View key={at} style={styles.row}>
      {row.map((one) => children(one))}
      {/* A short row starts from the left, like a full one. */}
      {Array.from({ length: across - row.length }, (_, empty) => <View key={`empty${empty}`} style={styles.cell} />)}
    </View>
  ));
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  cell: { flex: 1, minWidth: 0, alignItems: 'center', paddingTop: space.sm, paddingBottom: space.sm, paddingHorizontal: 4 },
  how: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 17, color: sage.pencil, textAlign: 'center' },
});

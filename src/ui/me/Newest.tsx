import { useRouter, type Href } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { badgeById, nextUp, toAnnounce } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Badge } from '../rewards/art';
import { CellLabel, FELT, Tray } from '../rewards/Tray';
import { shortDate, trophyPath } from '../rewards/words';
import { useLarger } from '../shell/larger';
import { space } from '../tokens';
import { FIRST_BADGE } from './FirstBadge';

/** The last few badges, in the top drawer of the cabinet. */
export function Newest({ width }: { width: number }) {
  const router = useRouter();
  const state = useRewards();
  const { unlocks } = state;
  const { k, big } = useLarger();
  const across = Math.max(big ? 2 : 3, Math.min(6, Math.floor((width - 20) / (100 * k))));
  // Larger, there is room for fewer in a row, so they go in two.
  const most = big ? across * 2 : across;
  const newest = useMemo(
    () =>
      toAnnounce(unlocks.filter(({ kind }) => kind === 'badge'))
        .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
        .slice(0, most),
    [unlocks, most],
  );
  // Before the first one: the places of those that are easiest to get.
  const waiting = useMemo(
    () =>
      newest.length > 0
        ? []
        : nextUp(state, most * 3)
            .filter(({ kind, refId }) => kind === 'badge' && refId !== FIRST_BADGE)
            .slice(0, most),
    [newest, state, most],
  );
  const cell = (width - 20) / across;
  const size = Math.min(84, cell - 16);
  if (newest.length === 0) {
    return (
      <Rows of={waiting} across={across}>
        {(step, index, below) => (
          <Pressable
            key={step.refId}
            accessibilityRole="button"
            accessibilityLabel={`${step.name}. ${step.how} Not yet`}
            onPress={() => {
              haptic.tap();
              router.push(trophyPath(step.refId) as Href);
            }}
            style={({ pressed }) => [styles.cell, index > 0 && styles.divider, below && styles.shelf, { opacity: pressed ? 0.75 : 1 }]}>
            <Badge id={step.refId} tier={1} size={size} state="blind" />
            <CellLabel room={cell - 12}>{badgeById(step.refId)?.name ?? ''}</CellLabel>
            <Text style={styles.how} maxFontSizeMultiplier={PLAIN}>{step.how}</Text>
          </Pressable>
        )}
      </Rows>
    );
  }
  return (
    <Rows of={newest} across={across}>
      {(unlock, index, below) => (
        <Pressable
          key={unlock.id}
          accessibilityRole="button"
          accessibilityLabel={`${unlock.name}. ${unlock.how}${unlock.at ? ` ${shortDate(unlock.at)}` : ''}`}
          onPress={() => {
            haptic.tap();
            router.push(trophyPath(unlock.refId) as Href);
          }}
          style={({ pressed }) => [styles.cell, index > 0 && styles.divider, below && styles.shelf, { opacity: pressed ? 0.75 : 1 }]}>
          <Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} />
          <CellLabel room={cell - 12} note={unlock.at ? shortDate(unlock.at) : undefined}>{badgeById(unlock.refId)?.name ?? ''}</CellLabel>
        </Pressable>
      )}
    </Rows>
  );
}

/** A drawer with so many to a row. */
function Rows<T>({ of, across, children }: { of: readonly T[]; across: number; children: (one: T, index: number, below: boolean) => ReactNode }) {
  const rows = Array.from({ length: Math.ceil(of.length / across) }, (_, row) => of.slice(row * across, (row + 1) * across));
  return rows.map((row, at) => (
    <Tray key={at} felt={FELT.doing} first={at === 0} last={at === rows.length - 1}>
      {row.map((one, index) => children(one, index, at > 0))}
    </Tray>
  ));
}

const styles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center', paddingTop: space.md, paddingBottom: 10, paddingHorizontal: 4 },
  divider: { borderLeftWidth: 4, borderLeftColor: '#8A5C33' },
  shelf: { borderTopWidth: 5, borderTopColor: '#8A5C33' },
  how: { fontFamily: font.inter.medium, fontSize: 12.5, lineHeight: 16, color: '#F4EFE0', textAlign: 'center', marginTop: 7 },
});

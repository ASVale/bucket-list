import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { badgeById, nextUp, toAnnounce } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useRewards } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { Badge } from '../rewards/art';
import { CellLabel, FELT, Tray } from '../rewards/Tray';
import { shortDate, trophyPath } from '../rewards/words';
import { space } from '../tokens';
import { FIRST_BADGE } from './FirstBadge';

/** The last few badges, in the top drawer of the cabinet. */
export function Newest({ width }: { width: number }) {
  const router = useRouter();
  const state = useRewards();
  const { unlocks } = state;
  const across = Math.max(3, Math.min(6, Math.floor((width - 20) / 100)));
  const newest = useMemo(
    () =>
      toAnnounce(unlocks.filter(({ kind }) => kind === 'badge'))
        .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
        .slice(0, across),
    [unlocks, across],
  );
  // Before the first one: the places of those that are easiest to get.
  const waiting = useMemo(
    () =>
      newest.length > 0
        ? []
        : nextUp(state, across * 3)
            .filter(({ kind, refId }) => kind === 'badge' && refId !== FIRST_BADGE)
            .slice(0, across),
    [newest, state, across],
  );
  const size = Math.min(84, (width - 20) / across - 16);
  if (newest.length === 0) {
    return (
      <Tray felt={FELT.doing}>
        {waiting.map((step, index) => (
          <Pressable
            key={step.refId}
            accessibilityRole="button"
            accessibilityLabel={`${step.name}. ${step.how} Not yet`}
            onPress={() => {
              haptic.tap();
              router.push(trophyPath(step.refId) as Href);
            }}
            style={({ pressed }) => [styles.cell, index > 0 && styles.divider, { opacity: pressed ? 0.75 : 1 }]}>
            <Badge id={step.refId} tier={1} size={size} state="blind" />
            <CellLabel>{badgeById(step.refId)?.name ?? ''}</CellLabel>
            <Text style={styles.how} maxFontSizeMultiplier={1.12}>{step.how}</Text>
          </Pressable>
        ))}
      </Tray>
    );
  }
  return (
    <Tray felt={FELT.doing}>
      {newest.map((unlock, index) => (
        <Pressable
          key={unlock.id}
          accessibilityRole="button"
          accessibilityLabel={`${unlock.name}. ${unlock.how}${unlock.at ? ` ${shortDate(unlock.at)}` : ''}`}
          onPress={() => {
            haptic.tap();
            router.push(trophyPath(unlock.refId) as Href);
          }}
          style={({ pressed }) => [styles.cell, index > 0 && styles.divider, { opacity: pressed ? 0.75 : 1 }]}>
          <Badge id={unlock.refId} tier={unlock.tier ?? 1} size={size} />
          <CellLabel note={unlock.at ? shortDate(unlock.at) : undefined}>{badgeById(unlock.refId)?.name ?? ''}</CellLabel>
        </Pressable>
      ))}
    </Tray>
  );
}

const styles = StyleSheet.create({
  cell: { flex: 1, alignItems: 'center', paddingTop: space.md, paddingBottom: 10, paddingHorizontal: 4 },
  divider: { borderLeftWidth: 4, borderLeftColor: '#8A5C33' },
  how: { fontFamily: font.inter.medium, fontSize: 12.5, lineHeight: 16, color: '#F4EFE0', textAlign: 'center', marginTop: 7 },
});

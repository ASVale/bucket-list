import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CollectionId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { groupListActions, useGroups, useLinkable, useSharing } from '@/state/social';
import { useStore } from '@/state/store';
import { useCollection, useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';

import { LiveText } from '../../a11y/Live';
import { PLAIN } from '../../a11y/textScale';
import { TextButton } from '../../sketch/buttons';
import { colors, minTouch, space } from '../../tokens';
import { ProblemLine, useAct } from '../bits';
import { TickBox } from './pieces';
import { linkedTo, NO_OWN, NOT_SHOWN, shownBy, SHOWN, stoppedFor } from './words';

function Switch({ label, on, busy, onChange }: { label: string; on: boolean; busy: boolean; onChange: (on: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch" aria-checked={on} aria-disabled={busy} accessibilityLabel={label} disabled={busy}
      onPress={() => {
        haptic.step();
        onChange(!on);
      }}
      style={({ pressed }) => [styles.switch, { opacity: pressed || busy ? 0.55 : 1 }]}>
      <TickBox ticked={on} />
      <Text maxFontSizeMultiplier={PLAIN} style={styles.switchText}>{label}</Text>
    </Pressable>
  );
}

/**
 * Whether a group's list goes with one of the person's own, what the group sees of
 * that, and the way to stop it: in the list's menu and in its settings.
 */
export function LinkCard({ groupId, listId }: { groupId: string; listId: CollectionId }) {
  const personalId = useListMeta(listId)?.personalId;
  const mine = useCollection(personalId ?? undefined);
  const linkable = useLinkable(mine ? undefined : groupId, listId);
  const others = linkable.data ?? [];
  const none = others.length === 0 && (linkable.status === 'empty' || linkable.status === 'ready');
  const { busy, problem, run } = useAct();
  const link = (to: CollectionId | null) => void run(() => groupListActions.link(groupId, listId, to));

  if (mine) {
    return (
      <View>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{linkedTo(mine.title)}</Text>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{SHOWN}</Text>
        <Switch label={`Keep it linked to my ${mine.title}`} on busy={busy} onChange={() => link(null)} />
        <ProblemLine error={problem} />
      </View>
    );
  }
  return (
    <View>
      <LiveText arrives={false} style={styles.text}>{none ? NO_OWN : NOT_SHOWN}</LiveText>
      {others.map((one) => (
        <Switch key={one.listId} label={`Link it to my ${one.title}`} on={false} busy={busy} onChange={() => link(one.listId)} />
      ))}
      {none ? (
        <TextButton label={busy ? 'Making it…' : 'Keep a list of my own'} onPress={() => void run(() => groupListActions.keepCopy(groupId, listId))} />
      ) : null}
      <ProblemLine error={problem} />
    </View>
  );
}

/** On a list of one's own: each group that has one like it, what they see, and the way to stop. Nothing when there is none. */
export function LinkedGroups({ listId }: { listId: CollectionId }) {
  const inGroups = useSharing(listId).data?.inGroups;
  const groups = useGroups().data;
  // Stays, saying so, once it has been stopped.
  const [stopped, setStopped] = useState<{ listId: string; name: string }[]>([]);
  const { busy, problem, run } = useAct();
  const nameOf = (id: string) => groups?.find((one) => one.id === id)?.name ?? 'the group';
  if (!inGroups?.length && stopped.length === 0) return null;
  return (
    <View style={styles.linked}>
      <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.head}>What a group sees</Text>
      {inGroups?.map((one) => (
        <View key={one.listId}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{shownBy(nameOf(one.groupId))}</Text>
          <Switch
            label={`Keep it linked to ${nameOf(one.groupId)}`} on busy={busy}
            onChange={() => void run(() => groupListActions.link(one.groupId, one.listId, null)).then((result) => {
              if (result?.ok) setStopped((was) => [...was, { listId: one.listId, name: nameOf(one.groupId) }]);
            })}
          />
        </View>
      ))}
      {stopped.filter((one) => !inGroups?.some((still) => still.listId === one.listId)).map((one) => (
        <LiveText key={one.listId} style={styles.text}>{stoppedFor(one.name)}</LiveText>
      ))}
      <ProblemLine error={problem} />
    </View>
  );
}

/** The name of the group whose list this is, or null when it is gone. */
export function useGroupOf(groupListId: CollectionId | undefined): string | null {
  const groupId = useStore((state) => (groupListId ? state.meta[groupListId]?.groupId : undefined));
  const { data } = useGroups();
  return data?.find((one) => one.id === groupId)?.name ?? null;
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: '#55514A', marginBottom: 6 },
  switch: { minHeight: Math.max(minTouch, 48), flexDirection: 'row', alignItems: 'center', gap: space.md },
  switchText: { flex: 1, fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink },
  linked: { marginTop: space.lg },
  head: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 23, letterSpacing: -0.3, color: colors.ink, marginBottom: 4 },
});

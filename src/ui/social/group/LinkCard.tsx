import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { CollectionId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { groupListActions, useGroups, useLinkable, useSharing } from '@/state/social';
import { useStore } from '@/state/store';
import { useCollection, useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';

import { LiveText } from '../../a11y/Live';
import { PLAIN } from '../../a11y/textScale';
import { Faces } from '../../home/Faces';
import { TextButton } from '../../sketch/buttons';
import { colors, minTouch, space } from '../../tokens';
import { ProblemLine, useAct } from '../bits';
import { usePeople } from './people';
import { Mark } from './pieces';
import { linkedTo, NO_OWN, NOT_SHOWN, OWN_PRIVATE, SHOWN, shownThere } from './words';

/**
 * Which of the person's own lists a group's goes with, and what the group sees of it.
 * There is no switch: whether they see anything is that list's own "Who can see it".
 */
export function LinkCard({ groupId, listId, onLeave }: { groupId: string; listId: CollectionId; onLeave?: () => void }) {
  const router = useRouter();
  const personalId = useListMeta(listId)?.personalId;
  const mine = useCollection(personalId ?? undefined);
  const isPrivate = useListMeta(mine?.id)?.visibility === 'private';
  const linkable = useLinkable(mine ? undefined : groupId, listId);
  const others = linkable.data ?? [];
  const none = others.length === 0 && (linkable.status === 'empty' || linkable.status === 'ready');
  const { busy, problem, run } = useAct();

  if (mine) {
    return (
      <View>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{linkedTo(mine.title)}</Text>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{isPrivate ? OWN_PRIVATE : SHOWN}</Text>
        <TextButton
          label="Change who can see it"
          onPress={() => {
            onLeave?.();
            router.push(`/list/${mine.id}/settings`);
          }}
        />
      </View>
    );
  }
  return (
    <View>
      <LiveText arrives={false} style={styles.text}>{none ? NO_OWN : NOT_SHOWN}</LiveText>
      {others.map((one) => (
        <TextButton key={one.listId} label={`Link it to my ${one.title}`} onPress={() => { if (!busy) void run(() => groupListActions.link(groupId, listId, one.listId)); }} />
      ))}
      {none ? (
        <TextButton label={busy ? 'Making it…' : 'Keep a list of my own'} onPress={() => { if (!busy) void run(() => groupListActions.keepCopy(groupId, listId)); }} />
      ) : null}
      <ProblemLine error={problem} />
    </View>
  );
}

/** On a list of one's own: the groups that have one like it, and what they see of this one. Nothing when there is none. */
export function InGroups({ listId, isPrivate }: { listId: CollectionId; isPrivate: boolean }) {
  const inGroups = useSharing(listId).data?.inGroups;
  const groups = useGroups().data;
  if (!inGroups?.length) return null;
  return (
    <View>
      {inGroups.map((one) => (
        <InGroup key={one.listId} listId={one.listId} groupId={one.groupId} name={groups?.find(({ id }) => id === one.groupId)?.name ?? 'The group'} />
      ))}
      <LiveText arrives={false} style={[styles.text, { marginTop: 4 }]}>{shownThere(isPrivate)}</LiveText>
    </View>
  );
}

function InGroup({ listId, groupId, name }: { listId: CollectionId; groupId: string; name: string }) {
  const router = useRouter();
  const people = usePeople(groupId);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${name}. ${people.line}. Open its list`}
      onPress={() => {
        haptic.tap();
        router.push(`/list/${listId}`);
      }}
      style={({ pressed }) => [styles.inGroup, { opacity: pressed ? 0.55 : 1 }]}>
      {people.company ? <Faces company={people.company} size={28} /> : null}
      <Text maxFontSizeMultiplier={PLAIN} style={styles.name}>{name}</Text>
      <Mark name="on" size={18} colour={colors.pencil} />
    </Pressable>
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
  inGroup: { minHeight: Math.max(minTouch, 50), flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  name: { flex: 1, fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 21, color: colors.ink },
});

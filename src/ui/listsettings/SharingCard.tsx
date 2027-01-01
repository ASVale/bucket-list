import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Visibility } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError } from '@/services/backend/types';
import { groupActions, useGroups, useSharing } from '@/state/social';
import type { ListMeta } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { LiveText, LiveView } from '../a11y/Live';
import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { TextButton } from '../sketch/buttons';
import { InGroups, LinkCard } from '../social/group/LinkCard';
import { takenBack } from '../social/group/words';
import { colors, minTouch, space } from '../tokens';
import { Scrap, scrapText } from './scraps';
import { SHARING, sharingProblem } from './words';
import { BucketLine, BucketMark } from '../brand/BucketLoad';

/**
 * Who can see this list: the one setting for it. Under it are the groups that have the
 * same list, which it decides for as well, and the way to put it in one.
 */
export function SharingCard({ listId, meta }: { listId: string; meta: ListMeta }) {
  const router = useRouter();
  const { tried } = useLocalSearchParams<{ tried?: string }>();
  const [choosingGroup, setChoosingGroup] = useState(false);
  const [busy, setBusy] = useState<Visibility | null>(null);
  const [error, setError] = useState<BackendError | null>(null);
  const [gone, setGone] = useState<string[] | null>(null);
  const shown = busy && busy !== 'group' ? busy : meta.visibility;
  const inGroups = useSharing(listId).data?.inGroups.map((one) => one.groupId) ?? [];
  const groups = useGroups().data;
  const names = inGroups.flatMap((id) => groups?.find((group) => group.id === id)?.name ?? []);

  const share = async (visibility: Visibility, groupId?: string) => {
    setBusy(visibility);
    setError(null);
    setGone(null);
    const result = await groupActions.setVisibility(listId, visibility, groupId);
    setBusy(null);
    if (result.ok) {
      setChoosingGroup(false);
      if (visibility === 'private' && names.length) setGone(names);
      haptic.thud();
    } else {
      haptic.warned();
      setError(result.error);
    }
  };
  // It was chosen while the list was being made, and could not be done: say why, where it can be put right.
  const again = useRef<Visibility | null>(tried === 'friends' || tried === 'public' ? tried : null);
  useEffect(() => {
    const visibility = again.current;
    again.current = null;
    if (visibility) void share(visibility);
  });

  if (meta.visibility === 'group') {
    return (
      <Scrap title="Who can see it">
        <Text maxFontSizeMultiplier={PLAIN} style={scrapText.quiet}>
          This is a group’s list. Everyone in the group can see it, change it and tick things, and each tick says who made it. They see each other’s ratings and notes too. Your pictures are never shown to them.
        </Text>
        <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={[scrapText.strong, styles.after]}>Your own list</Text>
        {meta.groupId ? <LinkCard groupId={meta.groupId} listId={listId} /> : null}
        <TextButton label="Open the group" onPress={() => router.push(`/group/${meta.groupId}` as never)} />
      </Scrap>
    );
  }
  return (
    <Scrap title="Who can see it">
      <View style={styles.topRule} />
      <View accessibilityRole="radiogroup" accessibilityLabel="Who can see this list">
        {SHARING.map(({ visibility, title, who }) => {
          const on = shown === visibility;
          return (
            <View key={visibility} style={styles.row}>
              <Pressable
                accessibilityRole="radio"
                aria-checked={on}
                aria-disabled={busy !== null}
                accessibilityLabel={`${title}. ${who}`}
                disabled={busy !== null}
                onPress={() => {
                  haptic.step();
                  setError(null);
                  if (visibility !== meta.visibility) void share(visibility);
                }}
                style={styles.press}>
                <View style={styles.box}>
                  <Sketch mark="ring" color={on ? colors.ink : colors.faint} strokeWidth={1.5} seed={title.length + 1} />
                  {busy === visibility ? (
                    <BucketMark size={24} />
                  ) : on ? (
                    <View style={styles.dot} />
                  ) : null}
                </View>
                <View style={styles.words}>
                  <View style={styles.name}>
                    {on ? <Sketch mark="swipe" color={colors.highlighter} seed={title.length} style={styles.swipe} /> : null}
                    <Text maxFontSizeMultiplier={PLAIN} style={scrapText.strong}>{title}</Text>
                  </View>
                  <Text maxFontSizeMultiplier={PLAIN} style={scrapText.quiet}>{who}</Text>
                </View>
              </Pressable>
            </View>
          );
        })}
      </View>
      {error ? (
        <LiveView style={styles.after}>
          <Text maxFontSizeMultiplier={PLAIN} style={scrapText.problem}>{sharingProblem(error)}</Text>
          {error.kind === 'not-signed-in' || (error.kind === 'not-allowed' && error.reason === 'finish-sign-up') ? (
            <TextButton label="Make an account" onPress={() => router.push('/(onboarding)/welcome' as never)} />
          ) : null}
        </LiveView>
      ) : null}
      {gone && meta.visibility === 'private' ? <LiveText style={[scrapText.quiet, styles.after]}>{takenBack(gone)}</LiveText> : null}
      <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.quiet, styles.after]}>
        Your pictures are never shown to anyone, whichever you choose, nor when you went again.
      </Text>
      <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={[scrapText.strong, styles.groupsHead]}>Groups with this list</Text>
      {inGroups.length ? <InGroups listId={listId} isPrivate={meta.visibility === 'private'} /> : (
        <Text maxFontSizeMultiplier={PLAIN} style={scrapText.quiet}>None yet. A group gets a list of its own like this one, with nothing ticked, and yours stays as it is.</Text>
      )}
      {choosingGroup ? (
        <GroupChoice current={inGroups} busy={busy !== null} onChoose={(id) => void share('group', id)} />
      ) : (
        <TextButton label={inGroups.length ? 'Put it in another group' : 'Put it in a group'} onPress={() => setChoosingGroup(true)} />
      )}
      <TextButton
        label="Share with the community"
        accessibilityLabel="Share with the community: put a copy where anyone can find it"
        onPress={() => router.push(`/community/publish/${listId}` as never)}
      />
    </Scrap>
  );
}

function GroupChoice({
  current,
  busy,
  onChoose,
}: {
  /** Those that have one like it already. */
  current: readonly string[];
  busy: boolean;
  onChoose: (groupId: string) => void;
}) {
  const router = useRouter();
  const { large } = useWordSize();
  const groups = useGroups();
  const mine = (groups.data ?? []).filter((group) => group.myRole !== 'invited');
  if (groups.status === 'loading') {
    return <BucketLine label="Looking up your groups" style={styles.groups} />;
  }
  if (groups.status === 'error') {
    return (
      <View style={styles.groups}>
        <Text maxFontSizeMultiplier={PLAIN} style={scrapText.problem}>
          {groups.error?.kind === 'not-signed-in'
            ? sharingProblem(groups.error)
            : 'Your groups could not be fetched.'}
        </Text>
        {groups.error?.kind === 'not-signed-in' ? (
          <TextButton label="Make an account" onPress={() => router.push('/(onboarding)/welcome' as never)} />
        ) : (
          <TextButton label="Try again" onPress={() => void groups.refresh()} />
        )}
      </View>
    );
  }
  return (
    <View style={styles.groups}>
      <Text maxFontSizeMultiplier={PLAIN} style={scrapText.quiet}>
        {mine.length === 0 ? 'You are not in a group yet. Start one and invite your friends to it.' : 'Which one?'}
      </Text>
      {mine.map((group) => (
        <Pressable
          key={group.id}
          accessibilityRole="radio"
          aria-checked={current.includes(group.id)}
          aria-disabled={busy}
          accessibilityLabel={`${group.name}, ${group.memberCount} people`}
          disabled={busy}
          onPress={() => {
            haptic.step();
            if (!current.includes(group.id)) onChoose(group.id);
          }}
          style={styles.group}>
          {current.includes(group.id) ? (
            <Sketch mark="box" color={colors.ink} strokeWidth={1.6} seed={group.name.length} />
          ) : null}
          <Text maxFontSizeMultiplier={PLAIN} style={styles.groupName} numberOfLines={large ? undefined : 1}>
            {group.name}
          </Text>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.count}>{group.memberCount}</Text>
        </Pressable>
      ))}
      <TextButton label="Start a new group" onPress={() => router.push('/group/new' as never)} />
    </View>
  );
}

const styles = StyleSheet.create({
  topRule: { height: 2, backgroundColor: colors.margin, marginTop: space.xs, marginHorizontal: -space.lg },
  row: { borderBottomWidth: 1, borderBottomColor: colors.rule },
  press: { flexDirection: 'row', gap: space.md, paddingVertical: space.md },
  box: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink },
  words: { flex: 1 },
  name: { alignSelf: 'flex-start' },
  swipe: { left: -5, right: -6 },
  after: { marginTop: space.md },
  groupsHead: { marginTop: space.lg },
  groups: { paddingBottom: space.sm },
  group: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, gap: space.md },
  groupName: { flex: 1, fontFamily: font.inter.medium, fontSize: 15, color: colors.ink },
  count: { fontFamily: font.mono.medium, fontSize: 13, color: colors.pencil },
});

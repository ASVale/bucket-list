import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { FormId } from '@/core';
import { catalogue } from '@/forms/catalogue';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError, CommunityListDetail, GroupSummary } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { communityActions, groupActions, useGroups } from '@/state/social';
import { useStore } from '@/state/store';
import { useCollection, useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';

import { AccountPrompt } from '../onboarding/AccountPrompt';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Done, ProblemLine, ProblemSlip } from '../social/bits';
import { useCanMeet } from '../social/Guest';
import { colors, minTouch, space } from '../tokens';
import { publishHref } from './published';
import { Lined } from '../Lined';

/** Taking a list home: to keep alone, or with a group. */
export function TakeHome({ list, formId, onStyle }: {
  list: CommunityListDetail;
  /** The style it will be taken in. */
  formId: FormId;
  onStyle: () => void;
}) {
  const router = useRouter();
  const myId = useSession((state) => state.profile?.id);
  const mine = list.author !== null && list.author.id === myId;
  const have = useCollection(list.id) !== undefined;
  const putAway = useListMeta(list.id)?.archived ?? false;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<BackendError | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [together, setTogether] = useState(false);

  /** The id of your copy, made now in the chosen style if there is none. */
  const take = async (): Promise<string | null> => {
    setProblem(null);
    setSaid(null);
    const result = await communityActions.saveCopy(list.id, formId);
    if (!result.ok) {
      haptic.warned();
      setProblem(result.error);
      return null;
    }
    return result.value.listId;
  };
  const during = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    await work();
    setBusy(false);
  };
  const add = () => during(async () => {
    if (!(await take())) return;
    haptic.slam();
    setSaid('It’s on your desk, and private to you.');
  });
  const open = () => during(async () => {
    // Your own published list lives on your desk under another id.
    const listId = mine ? list.listId : list.id;
    if (!listId) return;
    if (putAway) useStore.getState().unarchiveList(listId);
    router.push(`/list/${listId}` as Href);
  });
  const change = () => {
    if (list.listId) router.push(publishHref(list.listId));
  };
  const share = (group: GroupSummary) => during(async () => {
    const listId = await take();
    if (!listId) return;
    const result = await groupActions.setVisibility(listId, 'group', group.id);
    if (!result.ok) {
      haptic.warned();
      setProblem(result.error);
      return;
    }
    haptic.slam();
    setTogether(false);
    setSaid(`Shared with “${group.name}”. Anyone in it can tick things off.`);
  });

  if (mine) {
    return (
      <View style={styles.all}>
        <Text style={styles.quiet}>This one is yours. Other people see it just like this.</Text>
        <InkButton label="Open my list" onPress={() => void open()} />
        <PencilButton label="Update it or take it down" onPress={change} />
        <ProblemLine error={problem} />
      </View>
    );
  }
  return (
    <View style={styles.all}>
      {said ? null : have ? (
        <Text style={styles.quiet}>{putAway ? 'You have this already, put away in your drawer.' : 'You already have this on your desk.'}</Text>
      ) : (
        <View style={styles.style}>
          <Text style={styles.styleText}>
            Comes as <Text style={styles.strong}>{catalogue[formId].name}</Text>
          </Text>
          <TextButton label="Change the style" onPress={onStyle} />
        </View>
      )}
      {said ? <Done>{said}</Done> : null}
      <InkButton
        label={have ? 'Open my copy' : busy && !together ? 'Wrapping it up…' : 'Add to my lists'}
        onPress={() => void (have ? open() : add())}
      />
      {together ? null : (
        <PencilButton
          label={have ? 'Keep it with a group' : 'Add it and keep it together'}
          onPress={() => {
            setSaid(null);
            setTogether(true);
          }}
        />
      )}
      {together ? <Groups listId={list.id} have={have} busy={busy} onChoose={(group) => void share(group)} onClose={() => setTogether(false)} /> : null}
      <ProblemLine error={problem} />
    </View>
  );
}

/** Which group to keep it with, and what that means for what you have done. */
function Groups({ listId, have, busy, onChoose, onClose }: {
  listId: string; have: boolean; busy: boolean; onChoose: (group: GroupSummary) => void; onClose: () => void;
}) {
  const router = useRouter();
  const can = useCanMeet();
  const groups = useGroups();
  const meta = useListMeta(listId);
  const [asking, setAsking] = useState<GroupSummary | null>(null);
  if (!can) return <AccountPrompt reason="Make an account to keep a list with other people." />;
  if (asking) {
    const moving = meta?.visibility === 'group' && meta.groupId !== asking.id;
    return (
      <ConfirmSlip
        tone="offer"
        question={`Share your copy with “${asking.name}”?`}
        consequence={`Everyone in the group will see what you have ticked on it, and anyone can tick or un-tick.${moving ? ' It stops being shared with the group it is with now.' : ''} Your notes stay yours.`}
        confirmLabel={busy ? 'Sharing…' : 'Share it'} cancelLabel="Not now"
        onCancel={() => setAsking(null)} onConfirm={() => onChoose(asking)}
      />
    );
  }
  const inside = (groups.data ?? []).filter((group) => group.myRole !== 'invited');
  return (
    <View style={styles.groups}>
      <Text style={styles.strongLine} accessibilityRole="header">Who with?</Text>
      {groups.status === 'loading' ? <Text style={styles.quiet}>Looking up your groups…</Text> : null}
      {groups.status === 'error' && groups.error ? <ProblemSlip error={groups.error} onAgain={() => void groups.refresh()} /> : null}
      {groups.data && inside.length === 0 ? <Text style={styles.quiet}>You aren’t in a group yet. Start one, invite a friend, then come back for this.</Text> : null}
      {inside.map((group) => {
        const here = meta?.visibility === 'group' && meta.groupId === group.id;
        return (
          <Pressable
            key={group.id}
            accessibilityRole="button"
            aria-disabled={here || busy}
            accessibilityLabel={here ? `${group.name} already keeps this` : `Keep it with ${group.name}`}
            disabled={here || busy}
            onPress={() => {
              haptic.step();
              if (have) setAsking(group);
              else onChoose(group);
            }}
            style={({ pressed }) => [styles.group, pressed && { backgroundColor: '#FFF3A8' }]}>
            <Lined style={styles.groupName} numberOfLines={1}>{group.name}</Lined>
            {busy ? <ActivityIndicator size="small" color={colors.pencil} /> : <Text style={styles.quiet}>{here ? 'has it already' : `${group.memberCount} people`}</Text>}
          </Pressable>
        );
      })}
      <View style={styles.links}>
        <TextButton label="Start a new group" onPress={() => router.push('/group/new' as Href)} />
        <TextButton label="Never mind" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: space.sm },
  style: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  styleText: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: colors.pencil },
  strong: { fontFamily: font.inter.semibold, color: colors.ink },
  strongLine: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  quiet: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil },
  groups: { borderLeftWidth: 2, borderLeftColor: colors.margin, paddingLeft: space.md, marginVertical: space.sm },
  group: { minHeight: minTouch + 4, flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  groupName: { flex: 1, fontFamily: font.inter.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
});

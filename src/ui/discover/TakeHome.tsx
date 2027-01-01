import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { originOf, personalCopyOf, type FormId } from '@/core';
import { catalogue } from '@/forms/catalogue';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError, CommunityListDetail, GroupSummary } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { communityActions, groupListActions, useGroups, useSharing } from '@/state/social';
import { useStore } from '@/state/store';
import { useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';

import { AccountPrompt } from '../onboarding/AccountPrompt';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Done, ProblemLine, ProblemSlip } from '../social/bits';
import { OWN_PRIVATE, SHOWN } from '../social/group/words';
import { useCanMeet } from '../social/Guest';
import { count } from '../social/words';
import { BucketLine, BucketMark } from '../brand/BucketLoad';
import { colors, minTouch, space } from '../tokens';
import { publishHref } from './published';
import { Lined } from '../Lined';

/** Adding a list to your own, or to a group. */
export function TakeHome({ list, formId, onStyle }: {
  list: CommunityListDetail;
  /** The style it will be taken in. */
  formId: FormId;
  onStyle: () => void;
}) {
  const router = useRouter();
  const myId = useSession((state) => state.profile?.id);
  const mine = list.author !== null && list.author.id === myId;
  // Never a group's list under the same id, which is what some older lists are.
  const ownId = useStore((state) => personalCopyOf(state, list.id));
  const have = ownId !== null;
  const putAway = useListMeta(ownId ?? '')?.archived ?? false;
  const can = useCanMeet();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<BackendError | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [together, setTogether] = useState(false);
  /** The group's list it was just made into. */
  const [inGroup, setIn] = useState<string | null>(null);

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
    setSaid(can ? 'Added to your lists. Everyone can see it, until you change that in its settings.' : 'Added to your lists.');
  });
  const open = () => during(async () => {
    // Your own published list is among your lists under another id.
    const listId = mine ? list.listId : ownId;
    if (!listId) return;
    if (putAway) useStore.getState().unarchiveList(listId);
    router.push(`/list/${listId}` as Href);
  });
  const change = () => {
    if (list.listId) router.push(publishHref(list.listId));
  };
  const share = (group: GroupSummary) => during(async () => {
    setProblem(null);
    const result = await groupListActions.addReadyMade(group.id, list.id, formId);
    if (!result.ok) {
      haptic.warned();
      setProblem(result.error);
      return;
    }
    haptic.slam();
    setTogether(false);
    setSaid(`${group.name} has it now, with nothing ticked.`);
    setIn(result.value.listId);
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
        <Text style={styles.quiet}>{putAway ? 'You already have this one. It’s in your archive.' : 'You already have this one in your lists.'}</Text>
      ) : (
        <View style={styles.style}>
          <Text style={styles.styleText}>
            Comes as <Text style={styles.strong}>{catalogue[formId].name}</Text>
          </Text>
          <TextButton label="Change the style" onPress={onStyle} />
        </View>
      )}
      {said ? <Done>{said}</Done> : null}
      {said && inGroup ? <TextButton label="Open the group’s list" onPress={() => router.push(`/list/${inGroup}` as Href)} /> : null}
      <InkButton
        label={have ? 'Open mine' : busy && !together ? 'Adding it…' : 'Add to my lists'}
        onPress={() => void (have ? open() : add())}
      />
      {together ? null : (
        <PencilButton
          label="Add it to a group"
          onPress={() => {
            setSaid(null);
            setIn(null);
            setTogether(true);
          }}
        />
      )}
      {together ? <Groups listId={list.id} ownId={ownId} looksBack={list.kind !== 'checklist'} busy={busy} onChoose={(group) => void share(group)} onClose={() => setTogether(false)} /> : null}
      <ProblemLine error={problem} />
    </View>
  );
}

/** Which group to add it to, and what that means for what you have done. */
function Groups({ listId, ownId, looksBack, busy, onChoose, onClose }: {
  listId: string; ownId: string | null; looksBack: boolean; busy: boolean; onChoose: (group: GroupSummary) => void; onClose: () => void;
}) {
  const router = useRouter();
  const can = useCanMeet();
  const groups = useGroups();
  const linked = useSharing(ownId ?? '').data?.inGroups ?? [];
  const meta = useStore((state) => state.meta);
  const [asking, setAsking] = useState<GroupSummary | null>(null);
  if (!can) return <AccountPrompt reason="Make an account to keep a list with other people." />;
  if (asking) {
    return (
      <ConfirmSlip
        tone="offer"
        question={`Add it to ${asking.name}?`}
        consequence={`The group gets a list of its own, with nothing ticked. ${looksBack ? 'One tick there is for everyone. ' : ''}${ownId ? `It’s linked to yours, which stays as it is. ${meta[ownId]?.visibility === 'private' ? OWN_PRIVATE : SHOWN}` : 'It doesn’t go in your own lists.'}`}
        confirmLabel={busy ? 'Adding it…' : 'Add it'} cancelLabel="Not now"
        onCancel={() => setAsking(null)} onConfirm={() => onChoose(asking)}
      />
    );
  }
  const inside = (groups.data ?? []).filter((group) => group.myRole !== 'invited');
  return (
    <View style={styles.groups}>
      <Text style={styles.strongLine} accessibilityRole="header">Which group?</Text>
      {groups.status === 'loading' ? <BucketLine label="Looking up your groups" /> : null}
      {groups.status === 'error' && groups.error ? <ProblemSlip error={groups.error} onAgain={() => void groups.refresh()} /> : null}
      {groups.data && inside.length === 0 ? <Text style={styles.quiet}>You aren’t in a group yet. Start one, then add this to it.</Text> : null}
      {inside.map((group) => {
        // One linked to yours, or one made from this that is not.
        const here = linked.some((one) => one.groupId === group.id)
          || group.lists.some((one) => meta[one.listId]?.visibility === 'group' && originOf(meta, one.listId) === listId);
        return (
          <Pressable
            key={group.id}
            accessibilityRole="button"
            aria-disabled={here || busy}
            accessibilityLabel={here ? `${group.name} has this already` : `Add it to ${group.name}`}
            disabled={here || busy}
            onPress={() => {
              haptic.step();
              setAsking(group);
            }}
            style={({ pressed }) => [styles.group, pressed && { backgroundColor: '#FFF3A8' }]}>
            <Lined style={styles.groupName} numberOfLines={1}>{group.name}</Lined>
            {busy ? <BucketMark size={24} /> : <Text style={styles.quiet}>{here ? 'has it already' : count(group.memberCount, 'person', 'people')}</Text>}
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

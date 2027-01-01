import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LIMITS, validateGroupName } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { MAX_GROUP_MEMBERS, type BackendError, type GroupMember, type GroupSummary, type PersonCard } from '@/services/backend/types';
import { groupActions, useFriends, useGroupMembers } from '@/state/social';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { Avatar } from '../../avatars/Avatar';
import { BucketLine } from '../../brand/BucketLoad';
import { UNEVEN } from '../../home/look';
import { Lined } from '../../Lined';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { InkButton, PencilButton, TextButton } from '../../sketch/buttons';
import { PencilField } from '../../sketch/PencilField';
import { colors, space } from '../../tokens';
import { ProblemLine, SmallButton, useAct } from '../bits';
import { canInvite, InviteLink } from '../invite/InviteLink';
import { firstName, sentenceList } from '../words';
import { useFace, usePeople } from './people';
import { Rise, WideButton } from './pieces';

type Doing = 'rename' | 'invite' | 'leave' | { remove: GroupMember } | null;

/** Who is in a group, and everything about the group itself: asking somebody in, its name, leaving. */
export function PeoplePanel({ group, onClose, onPerson, onGone, inviting = false }: {
  group: GroupSummary; onClose: () => void; onPerson: (person: PersonCard) => void; onGone: () => void;
  /** Open at asking somebody in. */
  inviting?: boolean;
}) {
  const { myId, others } = usePeople(group.id);
  const members = useGroupMembers(group.id);
  const [doing, setDoing] = useState<Doing>(inviting ? 'invite' : null);
  const { busy, problem, run, clear } = useAct();
  const everyone = members.data ?? [];
  const owner = group.myRole === 'owner';
  const start = (what: Doing) => {
    clear();
    setDoing(what);
  };
  const stop = () => setDoing(null);
  const leaving = others.length === 0
    ? 'You’re the only one here, so the group and its lists will be gone.'
    : `${sentenceList(others.slice(0, 3))}${others.length > 3 ? ' and the rest' : ''} will carry on without you${owner && others.length > 1 ? ', and whoever has been here longest takes over' : ''}.`;

  if (doing === 'leave') {
    return (
      <Rise title={group.name} onClose={onClose}>
        <ConfirmSlip
          question={`Leave ${group.name}?`}
          consequence={`${leaving} Your own lists stay, with everything ticked so far. Any list here you have none of your own for stays with you as a private one.`}
          confirmLabel={busy ? 'Leaving…' : 'Leave'} cancelLabel="Stay" onCancel={stop}
          onConfirm={() => void run(() => groupActions.leave(group.id)).then((result) => {
            if (!result?.ok) return;
            onClose();
            onGone();
          })}
        />
        <ProblemLine error={problem} />
      </Rise>
    );
  }
  if (doing === 'invite') return <Invite group={group} members={everyone} onClose={onClose} onBack={stop} />;
  return (
    <Rise title={doing === 'rename' ? 'Rename it' : group.name} onClose={onClose} onBack={doing === 'rename' ? stop : undefined}>
      {doing === 'rename' ? <Rename group={group} onDone={stop} /> : (
        <>
          {members.status === 'loading' ? <BucketLine label="Finding everyone" /> : null}
          {members.error && !members.data ? <><ProblemLine error={members.error} /><TextButton label="Try again" onPress={() => void members.refresh()} /></> : null}
          {everyone.map((member) => (
            <Member
              key={member.person.id} member={member} you={member.person.id === myId} mayRemove={owner && member.person.id !== myId}
              onOpen={() => {
                onClose();
                onPerson(member.person);
              }}
              asking={doing !== null && typeof doing === 'object' && doing.remove.person.id === member.person.id}
              groupName={group.name} onAsk={() => start({ remove: member })} onStop={stop}
              onRemove={() => {
                stop();
                void run(() => groupActions.removeMember(group.id, member.person.id));
              }}
            />
          ))}
          <View style={{ height: space.lg }} />
          {everyone.length < MAX_GROUP_MEMBERS ? <WideButton label="Ask a friend in" onPress={() => start('invite')} />
            : <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>The group is full: {MAX_GROUP_MEMBERS} is the most it can hold.</Text>}
          <ProblemLine error={problem} />
          <View style={styles.quiet}>
            {owner ? <TextButton label="Rename" accessibilityLabel="Rename the group" onPress={() => start('rename')} /> : null}
            <TextButton label="Leave the group" destructive onPress={() => start('leave')} />
          </View>
        </>
      )}
    </Rise>
  );
}

function Member({ member, you, mayRemove, asking, groupName, onOpen, onAsk, onStop, onRemove }: {
  member: GroupMember; you: boolean; mayRemove: boolean; asking: boolean; groupName: string;
  onOpen: () => void; onAsk: () => void; onStop: () => void; onRemove: () => void;
}) {
  const { person, role } = member;
  const face = useFace(person);
  const asked = role === 'invited';
  const name = you ? 'You' : person.displayName;
  const under = asked ? 'Asked, not joined yet' : role === 'owner' ? `@${person.username} · started it` : `@${person.username}`;
  const who = `${firstName(person.displayName)} (@${person.username})`;
  return (
    <View style={styles.member}>
      <View style={styles.memberRow}>
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${name}. ${under}`} accessibilityHint="Opens their page" onPress={() => { haptic.tap(); onOpen(); }}
          style={({ pressed }) => [styles.who, { opacity: pressed ? 0.6 : 1 }]}>
          <View style={asked && { opacity: 0.5 }}><Avatar id={face} size={42} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Lined style={styles.name} numberOfLines={2}>{name}</Lined>
            <Lined style={styles.small} numberOfLines={2}>{under}</Lined>
          </View>
        </Pressable>
        {mayRemove && !asking ? (
          <TextButton label={asked ? 'Withdraw' : 'Remove'} destructive onPress={onAsk} accessibilityLabel={asked ? `Withdraw ${person.displayName}’s invitation` : `Remove ${person.displayName} from the group`} />
        ) : null}
      </View>
      {asking ? (
        <View style={{ marginBottom: space.md }}>
          <ConfirmSlip
            question={asked ? `Withdraw the invitation to ${who}?` : `Take ${who} out of ${groupName}?`}
            consequence={asked ? 'They won’t be able to join unless they are asked again.' : 'They will no longer see its lists. What they ticked stays ticked, without their name.'}
            confirmLabel={asked ? 'Withdraw' : 'Remove'} cancelLabel={asked ? 'Leave it' : 'Keep them'} onCancel={onStop} onConfirm={onRemove}
          />
        </View>
      ) : null}
    </View>
  );
}

/** What is wrong with a name, or null: checked before anything is sent. */
export function nameProblem(name: string): BackendError | null {
  const checked = validateGroupName(name);
  return checked.ok ? null : { kind: 'invalid', fields: { name: checked.reason } };
}

export function NameField({ value, onChange, onSubmit, placeholder }: { value: string; onChange: (text: string) => void; onSubmit?: () => void; placeholder: string }) {
  return (
    <PencilField
      accessibilityLabel="Name of the group" value={value} onChangeText={onChange} onSubmitEditing={onSubmit} maxLength={LIMITS.groupName}
      placeholder={placeholder} placeholderTextColor={colors.pencil} returnKeyType="done" style={styles.input} focusStyle={styles.writing}
    />
  );
}

function Rename({ group, onDone }: { group: GroupSummary; onDone: () => void }) {
  const [name, setName] = useState(group.name);
  const [wrong, setWrong] = useState<BackendError | null>(null);
  const { busy, problem, run } = useAct();
  const save = async () => {
    const found = nameProblem(name);
    setWrong(found);
    if (found) return;
    if ((await run(() => groupActions.rename(group.id, name)))?.ok) onDone();
  };
  return (
    <View>
      <NameField value={name} onChange={setName} onSubmit={() => void save()} placeholder="Rachel and me" />
      <Text maxFontSizeMultiplier={PLAIN} style={[styles.text, { marginTop: space.sm }]}>It changes for everyone in it.</Text>
      <ProblemLine error={wrong ?? problem} />
      <View style={styles.buttons}>
        <PencilButton label="Cancel" onPress={onDone} style={styles.grow} />
        <InkButton label={busy ? 'Saving…' : 'Save'} onPress={() => void save()} style={styles.grow} />
      </View>
    </View>
  );
}

function Invite({ group, members, onClose, onBack }: { group: GroupSummary; members: readonly GroupMember[]; onClose: () => void; onBack: () => void }) {
  const router = useRouter();
  const friends = useFriends();
  const { busy, problem, run } = useAct();
  const [asking, setAsking] = useState<string | null>(null);
  const roles = new Map(members.map((one) => [one.person.id, one.role]));
  const all = friends.data ?? [];
  const free = all.filter((friend) => !roles.has(friend.id));
  const waiting = members.filter((one) => one.role === 'invited');
  return (
    <Rise title="Ask a friend in" onClose={onClose} onBack={onBack}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>They choose for themselves. Once in, they see every list in the group and can tick things off, add to them and comment.</Text>
      {friends.status === 'loading' ? <BucketLine label="Finding your friends" /> : null}
      {free.map((friend) => (
        <View key={friend.id} style={[styles.member, styles.memberRow]}>
          <View style={styles.who}>
            <Avatar id={friend.avatarId} size={42} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Lined style={styles.name} numberOfLines={2}>{friend.displayName}</Lined>
              <Lined style={styles.small} numberOfLines={1}>@{friend.username}</Lined>
            </View>
          </View>
          <SmallButton
            label={busy && asking === friend.id ? 'Asking…' : 'Ask'} disabled={busy} accessibilityLabel={`Ask ${friend.displayName} into the group`}
            onPress={() => {
              setAsking(friend.id);
              void run(() => groupActions.invite(group.id, friend.id)).then((result) => result?.ok && haptic.thud());
            }}
          />
        </View>
      ))}
      {friends.data && free.length === 0 ? (
        <Text maxFontSizeMultiplier={PLAIN} style={[styles.text, { marginTop: space.md }]}>
          {all.length === 0 ? (canInvite() ? 'You have no friends here yet.' : 'You have no friends here yet. Add one, and then you can ask them in.') : 'Every friend you have is in, or has been asked.'}
        </Text>
      ) : null}
      {waiting.length ? <Text maxFontSizeMultiplier={PLAIN} style={[styles.text, { marginTop: space.md }]}>Waiting to hear from {sentenceList(waiting.map(({ person }) => firstName(person.displayName)))}.</Text> : null}
      <ProblemLine error={problem ?? (friends.data ? null : friends.error)} />
      {canInvite() ? (
        <View style={{ marginTop: space.lg }}>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.name, { marginBottom: space.xs }]} accessibilityRole="header">Not on Bucket List yet?</Text>
          <InviteLink group={group} />
        </View>
      ) : <TextButton label="Add a friend" onPress={() => { onClose(); router.push('/friends/add' as Href); }} style={{ marginTop: space.sm }} />}
    </Rise>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: '#55514A' },
  member: { borderBottomWidth: 1, borderBottomColor: colors.rule },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 },
  who: { flex: 1, minWidth: 0, minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 8 },
  name: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, marginTop: space.md },
  input: { minHeight: 52, borderWidth: 1.8, borderColor: colors.ink, paddingHorizontal: 13, fontFamily: font.inter.semibold, fontSize: 18, color: colors.ink, backgroundColor: '#FFFFFF', ...UNEVEN },
  writing: { boxShadow: `0px 0px 0px 3px ${colors.highlighter}` },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.lg },
  grow: { flexGrow: 1 },
});

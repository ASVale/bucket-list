import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LIMITS, validateGroupName } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { MAX_GROUP_MEMBERS, type BackendError, type GroupMember, type GroupSummary } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { groupActions, useFriends, useGroupMembers, useGroups } from '@/state/social';
import { useStore } from '@/state/store';
import { useCollections } from '@/state/useList';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, minTouch, space, type as size } from '../tokens';
import { BackButton, Done, Heading, Pencilled, ProblemLine, ProblemSlip, SmallButton, Stuck, SugarPaper, useAct } from './bits';
import { MiniChain } from './Chain';
import { GroupListRow } from './GroupListRow';
import { GroupYear } from './GroupYear';
import { page } from './look';
import type { PageProps } from './PersonPage';
import { InviteCard } from './Requests';
import { count, firstName, sentenceList } from './words';
import { Lined } from '../Lined';
import { BucketLine } from '../brand/BucketLoad';

/** A group: who is in it, the lists it keeps, and everything you can do about it. */
export function GroupPage({ id, onBack, onPerson, onGone }: PageProps & { id: string; onGone: () => void }) {
  const insets = useSafeAreaInsets();
  const groups = useGroups();
  const group = groups.data?.find((one) => one.id === id);
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 96 }]}>
        <View style={styles.column}>
          {onBack ? <BackButton onPress={onBack} /> : null}
          {group?.myRole === 'invited' ? <View style={{ marginTop: space.lg }}><InviteCard group={group} /></View>
            : group ? <Inside key={id} group={group} onPerson={onPerson} onGone={onGone} />
            : groups.status === 'loading' ? <View style={{ marginTop: space.xl }}><Pencilled label="Finding the group" rows={4} /></View>
            : <View style={{ marginTop: space.xl }}><ProblemSlip error={groups.error ?? { kind: 'not-found' }} onAgain={() => void groups.refresh()} /></View>}
        </View>
      </ScrollView>
    </View>
  );
}

type Doing = 'rename' | 'invite' | 'add' | 'leave' | { remove: GroupMember } | null;

function Inside({ group, onPerson, onGone }: { group: GroupSummary; onPerson: PageProps['onPerson']; onGone: () => void }) {
  const myId = useSession((state) => state.profile?.id) ?? '';
  const members = useGroupMembers(group.id);
  const [doing, setDoing] = useState<Doing>(null);
  const [said, setSaid] = useState<string | null>(null);
  const { problem, run, clear } = useAct();
  const people = members.data ?? [];
  const joined = people.filter((one) => one.role !== 'invited');
  const others = joined.filter((one) => one.person.id !== myId).map((one) => firstName(one.person.displayName));
  const owner = group.myRole === 'owner';
  const start = (what: Doing) => {
    clear();
    setSaid(null);
    setDoing(what);
  };
  const stop = () => setDoing(null);
  const leaving = others.length === 0
    ? 'You’re the only one here, so the group will be gone.'
    : `${sentenceList(others.slice(0, 3))}${others.length > 3 ? ' and the rest' : ''} will carry on without you${owner ? ', and whoever has been here longest takes over' : ''}.`;

  return (
    <>
      <View style={styles.people}>
        <MiniChain width={people.length > 4 ? 62 : 92} most={5} people={people.map((one) => ({ person: one.person, asked: one.role === 'invited' }))} />
      </View>
      {doing === 'rename' ? (
        <Rename group={group} onDone={() => { stop(); setSaid('Renamed for everyone.'); }} onCancel={stop} />
      ) : (
        <>
          <Text style={styles.name} accessibilityRole="header">{group.name}</Text>
          <Text style={styles.under}>
            {others.length === 0 ? 'Just you so far' : sentenceList(['You', ...(others.length > 3 ? [...others.slice(0, 2), `${others.length - 2} more`] : others)])}
          </Text>
        </>
      )}
      {said ? <Done>{said}</Done> : null}
      <ProblemLine error={problem} />

      <GroupYear group={group} where="over" />

      <View style={styles.block}>
        <Heading note={group.lists.length ? count(group.lists.length, 'list') : undefined}>What you keep together</Heading>
        {group.lists.length > 0 ? (
          <View style={styles.sheet}>
            {group.lists.map((list, index) => <GroupListRow key={list.listId} groupId={group.id} list={list} last={index === group.lists.length - 1} />)}
          </View>
        ) : (
          <Stuck tilt={-0.7}>
            <Text style={styles.emptyTitle}>An empty folder</Text>
            <Text style={styles.text}>Put one of your lists in and everyone here can tick it off with you.</Text>
          </Stuck>
        )}
        {doing === 'add' ? (
          <AddList group={group} onCancel={stop} onAdded={(title) => { stop(); setSaid(`${title} is now shared with ${group.name}.`); }} />
        ) : (
          <PencilButton label="Put one of my lists in" onPress={() => start('add')} style={{ marginTop: space.lg }} />
        )}
      </View>

      <GroupYear group={group} where="under" />

      <View style={styles.block}>
        <Heading note={count(joined.length, 'person', 'people')}>Who’s in it</Heading>
        <View style={styles.sheet}>
          {members.status === 'loading' ? <BucketLine label="Finding everyone" /> : null}
          {members.error && !members.data ? <ProblemLine error={members.error} /> : null}
          {people.map((member, index) => {
            const you = member.person.id === myId;
            const role = member.role === 'owner' ? 'Runs the group' : member.role === 'invited' ? 'Asked, not joined yet' : '';
            const asked = member.role === 'invited';
            return (
              <View key={member.person.id} style={index < people.length - 1 && styles.ruled}>
                <View style={styles.member}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${you ? 'You' : member.person.displayName}, @${member.person.username}. ${role}`}
                    onPress={() => onPerson(member.person)}
                    style={({ pressed }) => [styles.memberWho, { opacity: pressed ? 0.6 : 1 }]}>
                    <Avatar id={member.person.avatarId} size={42} style={{ opacity: asked ? 0.5 : 1 }} />
                    <View style={{ flex: 1 }}>
                      <Lined style={styles.memberName} numberOfLines={1}>{you ? 'You' : member.person.displayName}</Lined>
                      <Lined style={styles.small} numberOfLines={1}>@{member.person.username}</Lined>
                      {role ? <Text style={styles.small}>{role}</Text> : null}
                    </View>
                  </Pressable>
                  {owner && !you ? (
                    <TextButton
                      label={asked ? 'Withdraw' : 'Remove'} destructive
                      accessibilityLabel={asked ? `Withdraw ${member.person.displayName}’s invitation` : `Remove ${member.person.displayName} from the group`}
                      onPress={() => start({ remove: member })}
                    />
                  ) : null}
                </View>
                {doing && typeof doing === 'object' && doing.remove.person.id === member.person.id ? (
                  <View style={{ marginBottom: space.md }}>
                    <ConfirmSlip
                      question={asked ? `Withdraw the invitation to ${firstName(member.person.displayName)} (@${member.person.username})?` : `Take ${firstName(member.person.displayName)} (@${member.person.username}) out of ${group.name}?`}
                      consequence={asked ? 'They won’t be able to join unless they are asked again.' : 'They will no longer see its lists. What they ticked stays ticked, without their name.'}
                      confirmLabel={asked ? 'Withdraw' : 'Remove'} cancelLabel={asked ? 'Leave it' : 'Keep them'} onCancel={stop}
                      onConfirm={() => {
                        stop();
                        void run(() => groupActions.removeMember(group.id, member.person.id));
                      }}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
        {doing === 'invite' ? <Invite group={group} members={people} onClose={stop} /> : people.length < MAX_GROUP_MEMBERS ? (
          <PencilButton label="Ask a friend in" onPress={() => start('invite')} style={{ marginTop: space.lg }} />
        ) : <Text style={[styles.text, { marginTop: space.md }]}>The group is full: {MAX_GROUP_MEMBERS} is the most it can hold.</Text>}
      </View>

      <View style={styles.block}>
        {doing === 'leave' ? (
          <ConfirmSlip
            question={`Leave ${group.name}?`}
            consequence={`${leaving} You keep your own copy of its lists, private again, with everything ticked so far.`}
            confirmLabel="Leave" cancelLabel="Stay" onCancel={stop}
            onConfirm={() => {
              stop();
              void run(() => groupActions.leave(group.id)).then((result) => result?.ok && onGone());
            }}
          />
        ) : (
          <View style={styles.quiet}>
            {owner ? <TextButton label="Rename" accessibilityLabel="Rename the group" onPress={() => start('rename')} /> : null}
            <TextButton label="Leave the group" destructive onPress={() => start('leave')} />
          </View>
        )}
      </View>
    </>
  );
}

/** What is wrong with a name, or null: checked before anything is sent. */
export function nameProblem(name: string): BackendError | null {
  const checked = validateGroupName(name);
  return checked.ok ? null : { kind: 'invalid', fields: { name: checked.reason } };
}

export function NameField({ value, onChange, onSubmit, label }: { value: string; onChange: (text: string) => void; onSubmit?: () => void; label: string }) {
  return (
    <PencilField
      accessibilityLabel={label}
      value={value}
      onChangeText={onChange}
      onSubmitEditing={onSubmit}
      maxLength={LIMITS.groupName}
      placeholder="Sunday walkers"
      placeholderTextColor={colors.pencil}
      returnKeyType="done"
      style={styles.nameInput}
    />
  );
}

function Rename({ group, onDone, onCancel }: { group: GroupSummary; onDone: () => void; onCancel: () => void }) {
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
    <Stuck style={{ marginTop: space.lg }}>
      <NameField value={name} onChange={setName} onSubmit={() => void save()} label="Name of the group" />
      <ProblemLine error={wrong ?? problem} />
      <View style={styles.row}>
        <PencilButton label="Never mind" onPress={onCancel} style={styles.grow} />
        <InkButton label={busy ? 'Saving…' : 'Save name'} onPress={() => void save()} style={styles.grow} />
      </View>
    </Stuck>
  );
}

function Invite({ group, members, onClose }: { group: GroupSummary; members: readonly GroupMember[]; onClose: () => void }) {
  const router = useRouter();
  const friends = useFriends();
  const { busy, problem, run } = useAct();
  const [asking, setAsking] = useState<string | null>(null);
  const inside = new Set(members.map((one) => one.person.id));
  const free = (friends.data ?? []).filter((friend) => !inside.has(friend.id));
  return (
    <Stuck style={{ marginTop: space.xl }}>
      <Text style={styles.emptyTitle} accessibilityRole="header">Who should come in?</Text>
      <Text style={styles.text}>They get an invitation and choose for themselves. Once in, they see every list in the group and can tick things off.</Text>
      {friends.status === 'loading' ? <BucketLine label="Finding your friends" /> : null}
      {free.map((friend) => (
        <View key={friend.id} style={[styles.member, styles.topRuled]}>
          <Avatar id={friend.avatarId} size={38} />
          <View style={{ flex: 1 }}>
            <Lined style={styles.memberName} numberOfLines={1}>{friend.displayName}</Lined>
            <Lined style={styles.small} numberOfLines={1}>@{friend.username}</Lined>
          </View>
          <SmallButton
            label={busy && asking === friend.id ? 'Asking…' : 'Ask in'} disabled={busy} accessibilityLabel={`Ask ${friend.displayName} into the group`}
            onPress={() => {
              setAsking(friend.id);
              void run(() => groupActions.invite(group.id, friend.id)).then((result) => result?.ok && haptic.thud());
            }}
          />
        </View>
      ))}
      {friends.data && free.length === 0 ? (
        <>
          <Text style={[styles.text, { marginTop: space.md }]}>Every friend you have is already in, or has been asked.</Text>
          <TextButton label="Add more friends" onPress={() => router.push('/friends/add' as Href)} />
        </>
      ) : null}
      <ProblemLine error={problem ?? (friends.data ? null : friends.error)} />
      <TextButton label="Done" onPress={onClose} />
    </Stuck>
  );
}

const NOW = { private: 'Only you can see it now', friends: 'Friends can see it now', public: 'Anyone can see it now', group: 'In another group now' } as const;

/** Choose one of your lists, then hear exactly what sharing it means. */
function AddList({ group, onCancel, onAdded }: { group: GroupSummary; onCancel: () => void; onAdded: (title: string) => void }) {
  const lists = useCollections();
  const meta = useStore((state) => state.meta);
  const [chosen, setChosen] = useState<string | null>(null);
  const { busy, problem, run } = useAct();
  const free = lists.filter((list) => !(meta[list.id]?.visibility === 'group' && meta[list.id]?.groupId === group.id));
  const list = free.find((one) => one.id === chosen);
  if (list) {
    const now = meta[list.id]?.visibility ?? 'private';
    const already = group.lists.some((one) => one.listId === list.id);
    const before = now === 'group' ? ' It leaves the group it is in now, along with what you ticked there.' : now === 'friends' || now === 'public' ? ` It was shared with ${now === 'friends' ? 'all your friends' : 'anyone'}; now only the group will see it.` : '';
    return (
      <View style={{ marginTop: space.lg }}>
        <ConfirmSlip
          tone="offer"
          question={already ? `Join your ${list.title} to the group’s?` : `Share ${list.title} with ${group.name}?`}
          consequence={`Everyone in the group can see it, tick things off and undo ticks, and each tick says who made it. What you have already ticked is counted in.${already ? ' What the group has ticked is added to yours.' : ''}${before} Your notes and ratings stay yours alone.`}
          confirmLabel={busy ? 'Sharing…' : 'Share it'} cancelLabel="Choose another"
          onCancel={() => setChosen(null)}
          onConfirm={() => void run(() => groupActions.setVisibility(list.id, 'group', group.id)).then((result) => {
            if (!result?.ok) return;
            haptic.thud();
            onAdded(list.title);
          })}
        />
        <ProblemLine error={problem} />
      </View>
    );
  }
  return (
    <Stuck style={{ marginTop: space.xl }}>
      <Text style={styles.emptyTitle} accessibilityRole="header">Which list?</Text>
      {free.length === 0 ? <Text style={styles.text}>Every list you have is in here already.</Text> : null}
      {free.map((one) => (
        <Pressable
          key={one.id} accessibilityRole="button" accessibilityLabel={`${one.title}. ${NOW[meta[one.id]?.visibility ?? 'private']}`}
          onPress={() => { haptic.tap(); setChosen(one.id); }}
          style={({ pressed }) => [styles.pick, styles.topRuled, { backgroundColor: pressed ? '#FFF3A8' : 'transparent' }]}>
          <Lined style={styles.memberName} numberOfLines={1}>{one.title}</Lined>
          <Text style={styles.small}>{NOW[meta[one.id]?.visibility ?? 'private']}</Text>
        </Pressable>
      ))}
      <TextButton label="Never mind" onPress={onCancel} />
    </Stuck>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  content: { alignItems: 'center', paddingHorizontal: 20 },
  column: { width: '100%', maxWidth: 560 },
  people: { alignItems: 'center', marginTop: space.sm, minHeight: 82 },
  name: { fontFamily: font.inter.bold, fontSize: size.title, lineHeight: 34, letterSpacing: -0.8, color: colors.ink, textAlign: 'center', marginTop: space.md },
  under: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: page.pencil, textAlign: 'center' },
  block: { marginTop: space.xxl },
  sheet: { backgroundColor: colors.card, borderRadius: 2, paddingHorizontal: space.md, paddingVertical: space.xs, boxShadow: `2px 5px 10px ${page.shadow}` },
  ruled: { borderBottomWidth: 1, borderBottomColor: colors.rule },
  topRuled: { borderTopWidth: 1, borderTopColor: colors.rule },
  member: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60 },
  memberWho: { paddingVertical: space.sm, flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60 },
  memberName: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 18.5, color: page.pencil },
  emptyTitle: { fontFamily: font.inter.semibold, fontSize: 17.5, lineHeight: 24, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil, marginTop: 2, marginBottom: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  grow: { flexGrow: 1, flexShrink: 1 },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xl, justifyContent: 'center' },
  pick: { minHeight: Math.max(minTouch, 58), justifyContent: 'center' },
  nameInput: { minHeight: 48, fontFamily: font.inter.semibold, fontSize: 20, color: colors.ink, borderBottomWidth: 2, borderBottomColor: colors.ink, paddingVertical: 6 },
});

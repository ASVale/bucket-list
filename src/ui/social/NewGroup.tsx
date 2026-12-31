import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { MAX_GROUP_MEMBERS, type BackendError } from '@/services/backend/types';
import { groupActions, useFriends } from '@/state/social';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { useLayout } from '../layout';
import { Entry, Sheet } from '../sheets/Sheet';
import { InkButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { PencilTick, ProblemLine, useAct, useBack } from './bits';
import { MiniChain, useMe } from './Chain';
import { NameField, nameProblem } from './GroupPage';
import { GuestCard, useCanMeet } from './Guest';
import { groupPath, useShowInTab } from './paths';
import { count, firstName, sentenceList } from './words';
import { Lined } from '../Lined';
import { BucketLine } from '../brand/BucketLoad';

/** Start a group: what it is called, and who to ask in. */
export function NewGroup() {
  const close = useBack();
  const can = useCanMeet();
  return (
    <Sheet eyebrow="Friends" title="Start a group" closeLabel="Close" onClose={close}>
      {can ? <Form /> : <Entry><GuestCard /></Entry>}
    </Sheet>
  );
}

function Form() {
  const router = useRouter();
  const regular = useLayout().size === 'regular';
  const show = useShowInTab();
  const open = (id: string) => (regular ? show({ group: id }) : router.replace(groupPath(id)));
  const me = useMe();
  const friends = useFriends();
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [wrong, setWrong] = useState<BackendError | null>(null);
  const [made, setMade] = useState<{ id: string; missed: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const { problem, run } = useAct();
  const picked = (friends.data ?? []).filter((friend) => chosen.includes(friend.id));

  const make = async () => {
    const found = nameProblem(name);
    setWrong(found);
    if (found || busy) return;
    setBusy(true);
    const group = await run(() => groupActions.create(name));
    if (group?.ok) {
      const missed: string[] = [];
      for (const friend of picked) {
        if (!(await groupActions.invite(group.value.id, friend.id)).ok) missed.push(firstName(friend.displayName));
      }
      haptic.thud();
      if (missed.length === 0) open(group.value.id);
      else setMade({ id: group.value.id, missed });
    }
    setBusy(false);
  };

  if (made) {
    return (
      <Entry mark="done" label={`${name.trim()} is made`}>
        <Text style={styles.text}>But {sentenceList(made.missed)} couldn’t be asked just now. You can try again from the group.</Text>
        <InkButton label="Open the group" onPress={() => open(made.id)} style={{ marginTop: space.lg }} />
      </Entry>
    );
  }
  return (
    <>
      <Entry label="What shall it be called?">
        <NameField value={name} onChange={(text) => { setName(text); setWrong(null); }} label="Name of the group" />
        <ProblemLine error={wrong} />
      </Entry>
      <Entry label="Who’s in it?">
        {friends.status === 'loading' ? <BucketLine label="Finding your friends" /> : null}
        {friends.status === 'error' ? <><ProblemLine error={friends.error} /><TextButton label="Try again" onPress={() => void friends.refresh()} /></> : null}
        {friends.status === 'empty' ? (
          <>
            <Text style={styles.text}>You can start it by yourself and ask people in once you have added some friends.</Text>
            <TextButton label="Add a friend" onPress={() => router.push('/friends/add' as Href)} />
          </>
        ) : null}
        {friends.data?.map((friend, index) => {
          const on = chosen.includes(friend.id);
          const full = !on && chosen.length >= MAX_GROUP_MEMBERS - 1;
          return (
            <Pressable
              key={friend.id} accessibilityRole="checkbox" aria-disabled={full} aria-checked={on}
              accessibilityLabel={`${friend.displayName}, @${friend.username}`} disabled={full}
              onPress={() => { haptic.step(); setChosen(on ? chosen.filter((id) => id !== friend.id) : [...chosen, friend.id]); }}
              style={({ pressed }) => [styles.friend, { opacity: pressed || full ? 0.55 : 1 }]}>
              <Avatar id={friend.avatarId} size={40} />
              <View style={{ flex: 1 }}>
                <Lined style={styles.name} numberOfLines={1}>{friend.displayName}</Lined>
                <Lined style={styles.username} numberOfLines={1}>@{friend.username}</Lined>
              </View>
              <View style={styles.box}><Sketch mark="box" color={colors.ink} seed={index + 1} />{on ? <PencilTick size={24} /> : null}</View>
            </Pressable>
          );
        })}
      </Entry>
      <Entry>
        <View style={{ alignItems: 'center', minHeight: 80 }}>
          {me ? <MiniChain width={58} people={[{ person: me }, ...picked.map((person) => ({ person, asked: true }))]} most={5} /> : null}
        </View>
        <InkButton
          label={busy ? 'Making it…' : picked.length > 0 ? `Start it and ask ${count(picked.length, 'friend')} in` : 'Start the group'}
          onPress={() => void make()} style={{ marginTop: space.md }}
        />
        <ProblemLine error={problem} />
        <Text style={styles.text}>Next you choose which of your lists to put in. Nothing is shared until you do.</Text>
      </Entry>
    </>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil, marginTop: space.sm },
  friend: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, borderBottomWidth: 1, borderBottomColor: colors.rule },
  username: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 18.5, color: colors.pencil },
  name: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  box: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});

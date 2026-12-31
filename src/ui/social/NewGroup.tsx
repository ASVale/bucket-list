import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { MAX_GROUP_MEMBERS, type BackendError } from '@/services/backend/types';
import { groupActions, useFriends } from '@/state/social';
import { font } from '@/theme/fonts';

import { PLAIN } from '../a11y/textScale';
import { Avatar } from '../avatars/Avatar';
import { BucketLine } from '../brand/BucketLoad';
import { Lined } from '../Lined';
import { Entry, Sheet } from '../sheets/Sheet';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { ProblemLine, useAct, useBack } from './bits';
import { NameField, nameProblem } from './group/PeoplePanel';
import { TickBox, WideButton } from './group/pieces';
import { suggestedName } from './group/words';
import { GuestCard, useCanMeet } from './Guest';
import { useOpenGroup } from './paths';
import { firstName, sentenceList } from './words';

/** Start a group: what it is called, and who to ask in. Its first list comes next. */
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
  const open = useOpenGroup();
  const friends = useFriends();
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [wrong, setWrong] = useState<BackendError | null>(null);
  const [made, setMade] = useState<{ id: string; missed: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const { problem, run } = useAct();
  const picked = (friends.data ?? []).filter((friend) => chosen.includes(friend.id));
  // Offered in the empty field, and used if it is left empty.
  const offered = suggestedName(picked.map((friend) => firstName(friend.displayName)));

  const make = async () => {
    const called = name.trim() || offered || '';
    const found = nameProblem(called);
    setWrong(found);
    if (found || busy) return;
    setBusy(true);
    const group = await run(() => groupActions.create(called));
    if (group?.ok) {
      const missed: string[] = [];
      for (const friend of picked) {
        if (!(await groupActions.invite(group.value.id, friend.id)).ok) missed.push(firstName(friend.displayName));
      }
      haptic.thud();
      if (missed.length === 0) open(group.value.id, true);
      else setMade({ id: group.value.id, missed });
    }
    setBusy(false);
  };

  if (made) {
    return (
      <Entry mark="done" label="The group is made">
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>But {sentenceList(made.missed)} couldn’t be asked just now. You can try again from the group.</Text>
        <View style={{ height: space.lg }} />
        <WideButton label="Open the group" onPress={() => open(made.id, true)} />
      </Entry>
    );
  }
  return (
    <>
      <Entry label="What’s it called?">
        <NameField value={name} onChange={(text) => { setName(text); setWrong(null); }} onSubmit={() => void make()} placeholder={offered ?? 'Rachel and me'} />
        <ProblemLine error={wrong} />
      </Entry>
      <Entry label="Who’s in it?">
        {friends.status === 'loading' ? <BucketLine label="Finding your friends" /> : null}
        {friends.status === 'error' ? <><ProblemLine error={friends.error} /><TextButton label="Try again" onPress={() => void friends.refresh()} /></> : null}
        {friends.status === 'empty' ? (
          <>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Just you for now. Start it by yourself, put your lists in, and ask people in once you’ve added some friends.</Text>
            <TextButton label="Add a friend" onPress={() => router.push('/friends/add' as Href)} />
          </>
        ) : null}
        {friends.data?.map((friend) => {
          const on = chosen.includes(friend.id);
          const full = !on && chosen.length >= MAX_GROUP_MEMBERS - 1;
          return (
            <Pressable
              key={friend.id} accessibilityRole="checkbox" aria-disabled={full} aria-checked={on}
              accessibilityLabel={`${friend.displayName}, @${friend.username}`} disabled={full}
              onPress={() => { haptic.step(); setChosen(on ? chosen.filter((id) => id !== friend.id) : [...chosen, friend.id]); }}
              style={({ pressed }) => [styles.friend, { opacity: pressed || full ? 0.55 : 1 }]}>
              <Avatar id={friend.avatarId} size={42} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Lined style={styles.name} numberOfLines={2}>{friend.displayName}</Lined>
                <Lined style={styles.username} numberOfLines={1}>@{friend.username}</Lined>
              </View>
              <TickBox ticked={on} size={30} />
            </Pressable>
          );
        })}
        {picked.length ? <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{sentenceList(picked.map((friend) => firstName(friend.displayName)))} will be asked, and can say no.</Text> : null}
      </Entry>
      <Entry>
        <WideButton label={busy ? 'Starting it…' : 'Start the group'} busy={busy} onPress={() => void make()} />
        <ProblemLine error={problem} />
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Next you add its first list. Nothing of yours is shared until you do.</Text>
      </Entry>
    </>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil, marginTop: space.sm },
  friend: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 62, borderBottomWidth: 1, borderBottomColor: colors.rule },
  username: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  name: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, color: colors.ink },
});

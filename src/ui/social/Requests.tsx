import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { titleById } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import type { FriendRequest, GroupSummary, PersonCard } from '@/services/backend/types';
import { friendActions, groupActions } from '@/state/social';
import { font } from '@/theme/fonts';

import { PLAIN } from '../a11y/textScale';
import { Avatar } from '../avatars/Avatar';
import { colors, space } from '../tokens';
import { ProblemLine, SmallButton, useAct } from './bits';
import { WideButton } from './group/pieces';
import { ON_JOINING } from './group/words';
import { page } from './look';
import { ago, count, firstName } from './words';
import { Lined } from '../Lined';

/** Something waiting for an answer: a line like any other person's, with the two answers under it. */
function Waiting({ children, answers }: { children: React.ReactNode; answers: React.ReactNode }) {
  const [width, setWidth] = useState(0);
  return (
    <Animated.View
      layout={LinearTransition.duration(220).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(180).reduceMotion(ReduceMotion.System)}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.card}>
      {children}
      {/* Under the words, or from the edge where the two would not fit side by side there. */}
      <View style={[styles.buttons, width > 0 && width < 300 && { marginLeft: 0 }]}>{answers}</View>
    </Animated.View>
  );
}

/** Someone would like to be friends. */
export function RequestCard({ request, onPerson }: { request: FriendRequest; onPerson: (person: PersonCard) => void }) {
  const { person, sentAt } = request;
  const { busy, problem, run } = useAct();
  const name = firstName(person.displayName);
  return (
    <Waiting
      answers={(
        <>
          <SmallButton
            label="Yes, friends" ink disabled={busy} accessibilityLabel={`Accept ${name}’s request`}
            onPress={() => void run(() => friendActions.accept(person)).then((result) => result?.ok && haptic.ticked())}
          />
          <SmallButton
            label="No thanks" disabled={busy} accessibilityLabel={`Decline ${name}’s request. They are not told`}
            onPress={() => void run(() => friendActions.decline(person.id))}
          />
        </>
      )}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${person.displayName}, @${person.username}, would like to be friends. Open their page`}
        onPress={() => onPerson(person)}
        style={styles.who}>
        <Avatar id={person.avatarId} size={44} />
        <View style={styles.text}>
          <Lined style={styles.title} numberOfLines={3}>{person.displayName} would like to be friends</Lined>
          <Lined style={styles.small} numberOfLines={2}>
            @{person.username}{titleById(person.titleId ?? '') ? `, ${titleById(person.titleId ?? '')?.name}` : ''}. Asked {ago(sentAt, new Date())}
          </Lined>
        </View>
      </Pressable>
      <ProblemLine error={problem} />
    </Waiting>
  );
}

/** The two answers to being asked into a group. */
function useAnswer(group: GroupSummary) {
  const act = useAct();
  return {
    ...act,
    join: () => void act.run(() => groupActions.accept(group.id)).then((result) => result?.ok && haptic.ticked()),
    decline: () => void act.run(() => groupActions.leave(group.id)),
  };
}

/** Someone would like you in their group: a line among your groups, which opens to say what joining means. */
export function InviteCard({ group, onOpen }: { group: GroupSummary; onOpen: () => void }) {
  const { busy, problem, decline } = useAnswer(group);
  const by = group.invitedBy;
  return (
    <Waiting
      answers={(
        <>
          <SmallButton label="Have a look" ink disabled={busy} accessibilityLabel={`Have a look at ${group.name}, and join`} onPress={onOpen} />
          <SmallButton label="No thanks" disabled={busy} accessibilityLabel={`Turn down ${group.name}`} onPress={decline} />
        </>
      )}>
      <View style={styles.who}>
        {by ? <Avatar id={by.avatarId} size={44} /> : null}
        <View style={styles.text}>
          <Lined style={styles.title} numberOfLines={3}>
            {by ? `${firstName(by.displayName)} has asked you into ` : 'You’ve been asked into '}{group.name}
          </Lined>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.small}>
            {by ? `@${by.username}. ` : ''}{count(group.memberCount, 'person', 'people')} so far
          </Text>
        </View>
      </View>
      <ProblemLine error={problem} />
    </Waiting>
  );
}

/** The page of a group you have been asked into: who asked, and what joining it means. */
export function Invitation({ group, onDeclined }: { group: GroupSummary; onDeclined: () => void }) {
  const { busy, problem, join, run } = useAnswer(group);
  const by = group.invitedBy;
  return (
    <View>
      <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.name}>{group.name}</Text>
      <View style={[styles.who, { marginTop: space.lg }]}>
        {by ? <Avatar id={by.avatarId} size={56} /> : null}
        <View style={styles.text}>
          <Lined style={styles.title} numberOfLines={3}>{by ? `${by.displayName} has asked you in` : 'You’ve been asked in'}</Lined>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.small}>{by ? `@${by.username}. ` : ''}{count(group.memberCount, 'person', 'people')} so far</Text>
        </View>
      </View>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.means}>Once you’re in you see its lists, and can tick things off for everyone, add to them and leave comments.</Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.means}>{ON_JOINING}</Text>
      <View style={{ gap: 10, marginTop: space.xl }}>
        <WideButton label={busy ? 'Joining…' : `Join ${group.name}`} busy={busy} onPress={join} />
        <WideButton label="No thanks" outline disabled={busy} onPress={() => void run(() => groupActions.leave(group.id)).then((result) => result?.ok && onDeclined())} />
      </View>
      <ProblemLine error={problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 9, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: page.rule },
  who: { flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 44 },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21.5, letterSpacing: -0.2, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: page.pencil },
  name: { fontFamily: font.inter.bold, fontSize: 26, lineHeight: 32, letterSpacing: -1, color: colors.ink, marginTop: space.sm },
  means: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: '#55514A', marginTop: space.md },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm, marginLeft: 57 },
});

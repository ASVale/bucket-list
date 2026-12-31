import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { titleById } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import type { FriendRequest, GroupSummary, PersonCard } from '@/services/backend/types';
import { friendActions, groupActions } from '@/state/social';
import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import { ProblemLine, SmallButton, useAct } from './bits';
import { page, tiltOf } from './look';
import { DOLL_RATIO, PaperDoll } from './PaperDoll';
import { ago, count, firstName } from './words';
import { Lined } from '../Lined';

const ENVELOPE = '#FBF3DF';

/** An opened envelope, its flap up behind whoever is standing in it. */
function Envelope({ children, tilt }: { children: React.ReactNode; tilt: number }) {
  const [width, setWidth] = useState(0);
  return (
    <Animated.View
      layout={LinearTransition.duration(220).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(180).reduceMotion(ReduceMotion.System)}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.envelope, { transform: [{ rotate: `${tilt}deg` }] }]}>
      {width > 0 ? (
        <Svg width={width} height={46} style={styles.flap}>
          <Path d={`M0 46L${width / 2 - 14} 5Q${width / 2} -3 ${width / 2 + 14} 5L${width} 46Z`} fill="#EADBB8" />
          <Path d={`M0 46L${width / 2 - 14} 5Q${width / 2} -3 ${width / 2 + 14} 5L${width} 46`} fill="none" stroke="#CDB98C" strokeWidth={1} />
        </Svg>
      ) : null}
      <View style={styles.body}>
        <View style={styles.airmail} aria-hidden>
          {Array.from({ length: 40 }, (_, i) => (
            <View key={i} style={[styles.dash, { backgroundColor: i % 2 ? '#C93A3F' : '#2F5D9B' }]} />
          ))}
        </View>
        {children}
      </View>
    </Animated.View>
  );
}

/** Someone would like to be friends. */
export function RequestCard({ request, onPerson }: { request: FriendRequest; onPerson: (person: PersonCard) => void }) {
  const { person, sentAt } = request;
  const { busy, problem, run } = useAct();
  const name = firstName(person.displayName);
  return (
    <Envelope tilt={tiltOf(person.id, 0.9)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${person.displayName}, @${person.username}, would like to be friends. Open their page`}
        onPress={() => onPerson(person)}
        style={styles.who}>
        <View style={{ width: 66, height: 66 * DOLL_RATIO, marginTop: -34 }}>
          <PaperDoll id={person.id} avatarId={person.avatarId} width={66} />
        </View>
        <View style={styles.text}>
          <Lined style={styles.title} numberOfLines={3}>{person.displayName} would like to be friends</Lined>
          <Lined style={styles.small} numberOfLines={2}>
            @{person.username}{titleById(person.titleId ?? '') ? `, ${titleById(person.titleId ?? '')?.name}` : ''}. Asked {ago(sentAt, new Date())}
          </Lined>
        </View>
      </Pressable>
      <View style={styles.buttons}>
        <SmallButton
          label="Yes, friends" ink disabled={busy} accessibilityLabel={`Accept ${name}’s request`}
          onPress={() => void run(() => friendActions.accept(person)).then((result) => result?.ok && haptic.ticked())}
        />
        <SmallButton
          label="No thanks" disabled={busy} accessibilityLabel={`Decline ${name}’s request. They are not told`}
          onPress={() => void run(() => friendActions.decline(person.id))}
        />
      </View>
      <ProblemLine error={problem} />
    </Envelope>
  );
}

/** Someone would like you in their group. */
export function InviteCard({ group, onJoined }: { group: GroupSummary; onJoined?: (id: string) => void }) {
  const { busy, problem, run } = useAct();
  const joined = useRef(onJoined);
  const by = group.invitedBy;
  return (
    <Envelope tilt={tiltOf(group.id, 0.9)}>
      <View style={styles.who}>
        {by ? (
          <View style={{ width: 66, height: 66 * DOLL_RATIO, marginTop: -34 }}>
            <PaperDoll id={by.id} avatarId={by.avatarId} width={66} />
          </View>
        ) : null}
        <View style={styles.text}>
          <Lined style={styles.title} numberOfLines={3}>
            {by ? `${firstName(by.displayName)} has asked you into ` : 'You’ve been asked into '}{group.name}
          </Lined>
          <Text style={styles.small}>
            {by ? `From @${by.username}. ` : ''}{count(group.memberCount, 'person', 'people')} so far. You’ll see its lists once you join.
          </Text>
        </View>
      </View>
      <View style={styles.buttons}>
        <SmallButton
          label="Join them" ink disabled={busy} accessibilityLabel={`Join ${group.name}`}
          onPress={() => void run(() => groupActions.accept(group.id)).then((result) => {
            if (!result?.ok) return;
            haptic.ticked();
            joined.current?.(group.id);
          })}
        />
        <SmallButton
          label="No thanks" disabled={busy} accessibilityLabel={`Turn down ${group.name}`}
          onPress={() => void run(() => groupActions.leave(group.id))}
        />
      </View>
      <ProblemLine error={problem} />
    </Envelope>
  );
}

const styles = StyleSheet.create({
  envelope: { marginTop: 44, marginBottom: space.md },
  flap: { position: 'absolute', top: -45, left: 0 },
  body: { backgroundColor: ENVELOPE, borderRadius: 2, padding: space.lg, paddingTop: 20, boxShadow: `2px 6px 12px ${page.shadow}` },
  airmail: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5, flexDirection: 'row', gap: 6, overflow: 'hidden' },
  dash: { width: 14, height: 5, transform: [{ skewX: '-35deg' }] },
  who: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  text: { flex: 1, gap: 2 },
  title: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, letterSpacing: -0.2, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: page.pencil },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
});

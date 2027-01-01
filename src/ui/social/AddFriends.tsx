import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Share, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { LIMITS, normaliseUsername } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError, PersonCard } from '@/services/backend/types';
import { friendActions, useFriends, usePeopleSearch, useRequests, useSuggestions } from '@/state/social';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { Entry, Sheet } from '../sheets/Sheet';
import { InkButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, minTouch, space } from '../tokens';
import { Done, ProblemLine, SmallButton, useAct, useBack } from './bits';
import { useMe } from './Chain';
import { GuestCard, useCanMeet } from './Guest';
import { canInvite, InviteLink } from './invite/InviteLink';
import { page } from './look';
import { personPath } from './paths';
import { DOLL_RATIO, PaperDoll } from './PaperDoll';
import { ago, firstName, problemOf, suggestionReason, waitWords } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';
import { grown, PAINTED, PLAIN } from '../a11y/textScale';
import { BucketLine } from '../brand/BucketLoad';

/** Add a friend: by name, from the people you might know, or by giving your own. */
export function AddFriends() {
  const close = useBack();
  const can = useCanMeet();
  return (
    <Sheet eyebrow="Friends" title="Add a friend" closeLabel="Done" onClose={close}>
      {can ? <Ways /> : <Entry><GuestCard /></Entry>}
    </Sheet>
  );
}

function Ways() {
  const requests = useRequests();
  const suggestions = useSuggestions();
  const sent = requests.data?.sent ?? [];
  const [more, setMore] = useState(false);
  const people = suggestions.data ?? [];
  const shown = more ? people : people.slice(0, 5);
  return (
    <>
      {canInvite() ? <Entry label="If they’re not here yet"><InviteLink /></Entry> : null}
      <Entry label={canInvite() ? 'If they’re here already' : 'If you know their username'}><Search /></Entry>
      <Entry label="Or give them yours"><CallingCard /></Entry>
      {sent.length > 0 ? (
        <Entry label="Waiting for an answer" mark="open">
          {sent.map(({ person, sentAt }) => (
            <Line key={person.id} person={person} under={`Asked ${ago(sentAt, new Date())}`}><Cancel person={person} /></Line>
          ))}
        </Entry>
      ) : null}
      <Entry label="People you might know">
        {suggestions.status === 'loading' ? <BucketLine label="Having a think" /> : null}
        {suggestions.status === 'error' && suggestions.error ? (
          <>
            <ProblemLine error={suggestions.error} />
            <TextButton label="Try again" onPress={() => void suggestions.refresh()} />
          </>
        ) : null}
        {suggestions.status === 'empty' ? <Text style={styles.text}>Nobody new for now. Choosing a few interests on your profile helps.</Text> : null}
        {shown.map((one) => (
          <Line key={one.person.id} person={one.person} under={suggestionReason(one)}>
            <Ask person={one.person} />
          </Line>
        ))}
        {people.length > shown.length ? <TextButton label={`Show ${people.length - shown.length} more`} onPress={() => setMore(true)} /> : null}
      </Entry>
    </>
  );
}

function Line({ person, under, children }: { person: PersonCard; under?: string; children: React.ReactNode }) {
  const router = useRouter();
  // Much bigger words put the button under the name, not beside what is left of it.
  const big = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;
  return (
    <View style={[styles.line, big && { flexWrap: 'wrap' }]}>
      <Avatar id={person.avatarId} size={42} />
      <View style={[{ flex: 1 }, big && { flexBasis: '70%' }]}>
        <Lined
          style={styles.name} numberOfLines={1} accessibilityRole="link" accessibilityLabel={`${person.displayName}, @${person.username}. Open their page`}
          onPress={() => router.push(personPath(person.id))}>
          {person.displayName}
        </Lined>
        <Lined style={styles.small} numberOfLines={3}>{[`@${person.username}`, under].filter(Boolean).join('. ')}</Lined>
      </View>
      {children}
    </View>
  );
}

export function Ask({ person }: { person: PersonCard }) {
  const { busy, problem, run } = useAct();
  return (
    <View style={{ maxWidth: 150 }}>
      <SmallButton
        label={busy ? 'Asking…' : 'Ask'} disabled={busy} accessibilityLabel={`Ask ${person.displayName} to be friends`}
        onPress={() => void run(() => friendActions.sendRequest(person)).then((result) => result?.ok && haptic.thud())}
      />
      <ProblemLine error={problem} />
    </View>
  );
}

function Cancel({ person }: { person: PersonCard }) {
  const { busy, run, problem } = useAct();
  return (
    <View style={{ maxWidth: 150 }}>
      <SmallButton label="Take back" disabled={busy} accessibilityLabel={`Take back your request to ${person.displayName}`} onPress={() => void run(() => friendActions.cancelRequest(person.id))} />
      <ProblemLine error={problem} />
    </View>
  );
}

const SETTLE_MS = 350;

/** Counts down, then lets go: "You can go on in 12 seconds." */
function useWait(error: BackendError | null, onOver: () => void): number {
  const [left, setLeft] = useState(0);
  const over = useRef(onOver);
  useEffect(() => {
    over.current = onOver;
  });
  useEffect(() => {
    if (error?.kind !== 'rate-limited') return;
    const until = Date.now() + error.retryAfterMs;
    const tick = () => {
      const rest = until - Date.now();
      setLeft(Math.max(0, rest));
      if (rest <= 0) {
        clearInterval(timer);
        over.current();
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [error]);
  return error?.kind === 'rate-limited' ? left : 0;
}

function Search() {
  const longer = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;
  const me = useMe();
  const [text, setText] = useState('');
  const [settled, setSettled] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  const typed = normaliseUsername(text);
  const odd = typed.length > 0 && !/^[a-z0-9_]+$/.test(typed);
  const results = usePeopleSearch(odd ? '' : settled);
  const requests = useRequests().data;
  const friends = useFriends().data;
  const wait = useWait(results.error, () => void results.refresh());
  const asked = new Set(requests?.sent.map((one) => one.person.id));
  const asking = new Set(requests?.received.map((one) => one.person.id));
  const known = new Set(friends?.map((one) => one.id));
  const looking = typed.length >= 2 && !odd && (settled !== text || results.status === 'loading');
  return (
    <View>
      <View style={styles.field}>
        <Text style={styles.at} aria-hidden>@</Text>
        <PencilField
          accessibilityLabel="Find someone by username"
          value={text}
          onChangeText={setText}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          maxLength={LIMITS.username + 1}
          // A shorter hint once larger words would cut the longer one off.
          placeholder={longer ? 'username' : 'their_username'}
          placeholderTextColor={colors.pencil}
          returnKeyType="search"
          onSubmitEditing={() => setSettled(text)}
          style={styles.input}
        />
      </View>
      <LiveView arrives={false}>
        {odd ? <Text style={styles.text}>Usernames are letters, numbers and underscores.</Text>
          : typed.length === 0 ? <Text style={styles.text}>The first few letters will do.</Text>
          : typed.length < 2 ? <Text style={styles.text}>One more letter…</Text>
          : wait > 0 ? <Text style={styles.text}>That was a lot of looking. It starts again by itself {waitWords(wait)}.</Text>
          : looking ? <BucketLine label="Looking" />
          : results.status === 'error' && results.error ? (
            <>
              <Text style={styles.text}>{problemOf(results.error).text}</Text>
              <TextButton label="Try again" onPress={() => void results.refresh()} />
            </>
          ) : results.status === 'empty' ? <Text style={styles.text}>Nobody’s username starts with “{typed}”. Private people are only found by their whole username.</Text>
          : null}
      </LiveView>
      {!looking && !odd && typed.length >= 2 && !results.error ? results.data?.map((person) => (
        <Line key={person.id} person={person}>
          {person.id === me?.id ? <Text style={styles.small}>That’s you</Text>
            : known.has(person.id) ? <Text style={styles.small}>Friends</Text>
            : asked.has(person.id) ? <Text style={styles.small}>Asked</Text>
            : asking.has(person.id) ? <Text style={styles.small}>Has asked you</Text>
            : <Ask person={person} />}
        </Line>
      )) : null}
    </View>
  );
}

/** Your username on a card worth handing over. */
function CallingCard() {
  const me = useMe();
  const [said, setSaid] = useState<string | null>(null);
  if (!me) return null;
  // The username and the app's name, and nothing else. A link is for somebody who is not here yet: see InviteLink.
  const message = `I’m @${me.username} on Bucket List.`;
  const web = Platform.OS === 'web';
  const share = async () => {
    try {
      const result = await Share.share({ message });
      if (result.action === Share.sharedAction && !web) setSaid('Handed over.');
    } catch {
      // Closed without sharing, or a browser that cannot.
      if (web) await copy();
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`@${me.username}`);
      setSaid('Copied. Paste it wherever you talk.');
    } catch {
      setSaid('Couldn’t copy it here. Press and hold the name to copy it yourself.');
    }
  };
  return (
    <View>
      <View style={styles.card}>
        <View style={{ width: 74, height: 74 * DOLL_RATIO, marginBottom: -18 }}><PaperDoll id={me.id} avatarId={me.avatarId} width={74} /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardSmall}>{firstName(me.displayName)}, on Bucket List</Text>
          <Lined style={[styles.cardName, { fontSize: Math.min(20, 270 / (me.username.length + 1)) }]} selectable numberOfLines={2}>@{me.username}</Lined>
        </View>
      </View>
      <View style={styles.row}>
        <InkButton label="Share" accessibilityLabel="Share your username" onPress={() => void share()} style={{ flexGrow: 1 }} />
        {web ? <TextButton label="Copy" accessibilityLabel="Copy your username" onPress={() => void copy()} /> : null}
      </View>
      {said ? <Done>{said}</Done> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: colors.ink },
  at: { fontFamily: font.mono.bold, fontSize: 20, color: colors.pencil },
  input: { flex: 1, minHeight: 48, fontFamily: font.mono.medium, fontSize: 19, color: colors.ink, paddingHorizontal: 4 },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil, marginTop: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: Math.max(minTouch, 68), paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.rule },
  name: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 18.5, color: colors.pencil },
  card: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, backgroundColor: page.paper, padding: space.lg, paddingBottom: 18, borderRadius: 3, overflow: 'hidden', transform: [{ rotate: '-0.8deg' }], boxShadow: `2px 5px 10px ${page.shadow}` },
  cardSmall: { fontFamily: font.inter.medium, fontSize: 13.5, lineHeight: 19, color: page.pencil },
  cardName: { fontFamily: font.mono.bold, fontSize: 20, lineHeight: 28, letterSpacing: -0.6, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.lg },
});

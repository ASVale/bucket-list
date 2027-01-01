import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flags } from '@/config/flags';
import { haptic } from '@/forms/shared/haptics';
import type { Activity, PersonCard } from '@/services/backend/types';
import { useLive } from '@/state/live';
import { useSession } from '@/state/session';
import { useFeed, useFriends, useGroups, useRequests, useSuggestions } from '@/state/social';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars/Avatar';
import { useLayout } from '../layout';
import { Lined } from '../Lined';
import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { Ask } from './AddFriends';
import { BucketLoad } from '../brand/BucketLoad';
import { BackButton, Pencilled, ProblemLine, ProblemSlip, SugarPaper } from './bits';
import { GroupPage } from './GroupPage';
import { GroupCard } from './group/GroupCard';
import { WideButton } from './group/pieces';
import { lastDid } from './group/words';
import { GuestCard, useCanMeet } from './Guest';
import { canInvite } from './invite/InviteLink';
import { Lately } from './Lately';
import { page } from './look';
import { groupPath, personPath, type Selected } from './paths';
import { PersonPage } from './PersonPage';
import { InviteCard, RequestCard } from './Requests';
import { suggestionReason } from './words';

/** Breathing room at the foot; the tab bar has already been allowed for. */
const FOOT = 40;
type Shown = Selected | { lately: true };

/**
 * Friends: your groups, then the people. On an iPad they stand on the left, and the
 * group or the person you picked is open on the right. `/user/…` and `/group/…` use
 * it too, with something `selected` already.
 */
export function FriendsScreen({ selected: given, onBack }: { selected?: Selected; onBack?: () => void }) {
  useLive(false);
  const router = useRouter();
  const { size, width } = useLayout();
  const status = useSession((state) => state.status);
  const can = useCanMeet();
  const insets = useSafeAreaInsets();
  const groups = useGroups();
  // `?person=` or `?group=` opens the tab at someone. A new one wins over a pick.
  const asked = useLocalSearchParams<{ person?: string; group?: string; add?: string }>();
  const askedFor: Selected | null = asked.person ? { person: asked.person } : asked.group ? { group: asked.group } : null;
  const askedKey = askedFor ? JSON.stringify(askedFor) : '';
  const [seen, setSeen] = useState(askedKey);
  const [picked, setPicked] = useState<Shown | null>(askedFor);
  if (askedKey !== seen) {
    setSeen(askedKey);
    if (askedFor) setPicked(askedFor);
  }
  const pick = (next: Shown | null) => {
    setPicked(next);
    if (askedKey) router.setParams({ person: undefined, group: undefined, add: undefined });
  };
  const regular = size === 'regular';
  const routed = given !== undefined;

  const first = groups.data?.find((group) => group.myRole !== 'invited');
  const selected: Shown | null = given ?? picked ?? (regular && first ? { group: first.id } : null);

  const open = (next: Shown) => {
    if ('lately' in next) {
      if (regular && !routed) pick(next);
      else router.push('/friends/lately' as Href);
      return;
    }
    const href = 'person' in next ? personPath(next.person) : groupPath(next.group);
    if (!regular) router.push(href);
    else if (routed) router.replace(href);
    else pick(next);
  };
  const onPerson = (person: PersonCard) => open({ person: person.id });

  if (status === 'loading') {
    return <View style={styles.fill}><SugarPaper /><BucketLoad label="Finding your friends" quiet size={112} style={styles.fill} /></View>;
  }
  if (!can) {
    return (
      <View style={styles.fill}>
        <SugarPaper />
        <ScrollView contentContainerStyle={[styles.guest, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + FOOT }]}>
          <View style={{ width: '100%', maxWidth: 460 }}>
            {onBack ? <BackButton onPress={onBack} /> : <Text maxFontSizeMultiplier={PLAIN} style={styles.title}>Friends</Text>}
            <View style={{ height: space.xl }} />
            <GuestCard />
          </View>
        </ScrollView>
      </View>
    );
  }

  const detail = !selected ? null : 'lately' in selected ? <Lately onPerson={onPerson} small={width < 1100} />
    : 'person' in selected ? (
      <PersonPage key={selected.person} id={selected.person} onPerson={onPerson} onGroup={(id) => open({ group: id })} onBack={regular ? undefined : onBack} />
    ) : (
      <GroupPage
        key={selected.group} id={selected.group} onPerson={onPerson} onBack={regular ? undefined : onBack} adding={asked.add === '1'}
        onGone={() => (routed ? router.replace('/friends' as Href) : pick(null))}
      />
    );
  if (!regular) return routed ? detail : <Everyone inset={size === 'medium' ? 28 : width < 360 ? 16 : 20} onPerson={onPerson} open={open} />;
  return (
    <View style={styles.spread}>
      <View style={width >= 1100 ? styles.leftWide : styles.left}>
        <Everyone inset={width >= 1100 ? 28 : 20} onPerson={onPerson} open={open} selected={selected} onBack={onBack} />
      </View>
      <View style={styles.right}>
        {detail ?? (
          <View style={styles.fill}>
            <SugarPaper />
            <Text maxFontSizeMultiplier={PLAIN} style={styles.quiet}>Pick a group, or someone, and they’ll be here.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/** Your groups, whoever is waiting for an answer, and your friends with the last thing each did. */
function Everyone({ inset, onPerson, open, selected, onBack }: {
  inset: number; onPerson: (person: PersonCard) => void; open: (next: Shown) => void; selected?: Shown | null; onBack?: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const friends = useFriends();
  const requests = useRequests();
  const groups = useGroups();
  const feed = useFeed();
  const [now] = useState(() => new Date());
  const waiting = requests.data?.received ?? [];
  const sent = requests.data?.sent.length ?? 0;
  const invited = (groups.data ?? []).filter((group) => group.myRole === 'invited');
  const inside = (groups.data ?? []).filter((group) => group.myRole !== 'invited');
  const people = friends.data ?? [];
  // The newest is first, so the first of each person's is the last thing they did.
  const last = useMemo(() => {
    const did = new Map<string, Activity>();
    for (const one of feed.items) if (!did.has(one.person.id)) did.set(one.person.id, one);
    return did;
  }, [feed.items]);
  const again = () => void Promise.all([friends.refresh(), requests.refresh(), groups.refresh(), feed.refresh()]);
  const add = () => router.push('/friends/add' as Href);
  const chosen = selected && 'person' in selected ? selected.person : selected && 'group' in selected ? selected.group : null;
  // What stops one of these loading stops them all: said once.
  const trouble = !groups.data ? groups.error : !friends.data ? friends.error : null;

  return (
    <View style={styles.fill}>
      <SugarPaper />
      <ScrollView
        refreshControl={<RefreshControl refreshing={groups.refreshing || friends.refreshing} onRefresh={again} tintColor={colors.pencil} />}
        contentContainerStyle={{ paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + FOOT, paddingHorizontal: inset }}>
        <View style={styles.column}>
          {onBack ? <BackButton onPress={onBack} /> : null}
          <Text maxFontSizeMultiplier={PLAIN} style={styles.title} accessibilityRole="header">Friends</Text>
          {flags.demoBackend ? <Text maxFontSizeMultiplier={PLAIN} style={styles.demo}>Preview: the people here are made up</Text> : null}

          {trouble ? <View style={{ marginTop: space.xl }}><ProblemSlip error={trouble} onAgain={again} /></View> : (
            <>
              <Text maxFontSizeMultiplier={PLAIN} style={styles.head} accessibilityRole="header">Groups</Text>
              {groups.status === 'loading' ? <Pencilled label="Finding your groups" rows={1} height={168} /> : null}
              {inside.map((group) => <GroupCard key={group.id} group={group} selected={chosen === group.id} onPress={() => open({ group: group.id })} />)}
              {groups.data && inside.length === 0 ? (
                <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Keep lists together, with one other person or the whole Sunday lot. Any of you can tick things off for everyone and leave comments.</Text>
              ) : null}
              {invited.length ? <View style={styles.invited}>{invited.map((group) => <InviteCard key={group.id} group={group} onOpen={() => open({ group: group.id })} />)}</View> : null}
              {groups.data ? <WideButton label="Start a group" outline onPress={() => router.push('/group/new' as Href)} /> : null}

              <View style={styles.headRow}>
                <Text maxFontSizeMultiplier={PLAIN} style={[styles.head, { marginTop: 0, marginBottom: 0 }]} accessibilityRole="header">People</Text>
                {feed.items.length ? <TextButton label="Recent activity" onPress={() => open({ lately: true })} /> : null}
              </View>
              {waiting.map((request) => <RequestCard key={request.person.id} request={request} onPerson={onPerson} />)}
              {friends.status === 'loading' ? <Pencilled label="Finding your friends" rows={3} height={56} /> : null}
              {friends.status === 'empty' ? <Suggested /> : null}
              {people.map((person) => <PersonRow key={person.id} person={person} did={lastDid(last.get(person.id), now)} selected={chosen === person.id} onPress={() => onPerson(person)} />)}
              {friends.error && friends.data ? <ProblemLine error={friends.error} /> : null}
              {friends.data ? <View style={{ marginTop: space.xl }}><WideButton label={canInvite() ? 'Add or invite a friend' : 'Add a friend'} outline onPress={add} /></View> : null}
              <View style={styles.links}>
                {sent > 0 ? <TextButton label={sent === 1 ? '1 request you’ve sent' : `${sent} requests you’ve sent`} onPress={add} /> : null}
                <TextButton label="People you’ve blocked" onPress={() => router.push('/friends/blocked' as Href)} />
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function PersonRow({ person, did, selected, onPress }: { person: PersonCard; did: string | null; selected: boolean; onPress: () => void }) {
  const under = did ?? `@${person.username}`;
  return (
    <Pressable
      accessibilityRole="button" aria-selected={selected} accessibilityLabel={`${person.displayName}. ${under}`} accessibilityHint="Opens their page"
      onPress={() => { haptic.tap(); onPress(); }} style={({ pressed }) => [styles.person, selected && styles.picked, { opacity: pressed ? 0.6 : 1 }]}>
      <Avatar id={person.avatarId} size={42} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Lined style={styles.name} numberOfLines={1}>{person.displayName}</Lined>
        <Lined style={styles.under} numberOfLines={2}>{under}</Lined>
      </View>
    </Pressable>
  );
}

/** No friends yet: three people worth asking. */
function Suggested() {
  const suggestions = useSuggestions();
  return (
    <View>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Nobody yet. Add someone and you’ll see what they’ve been doing, and can keep lists together.</Text>
      {(suggestions.data ?? []).slice(0, 3).map(({ person, ...why }) => (
        <View key={person.id} style={styles.person}>
          <Avatar id={person.avatarId} size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Lined style={styles.name} numberOfLines={1}>{person.displayName}</Lined>
            <Lined style={styles.under} numberOfLines={3}>@{person.username}. {suggestionReason(why)}</Lined>
          </View>
          <Ask person={person} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  spread: { flex: 1, flexDirection: 'row', backgroundColor: page.paper },
  left: { width: '44%' },
  leftWide: { width: '38%', maxWidth: 440 },
  right: { flex: 1, borderLeftWidth: 1, borderLeftColor: page.rule },
  quiet: { marginTop: '45%', textAlign: 'center', fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: page.pencil, paddingHorizontal: 32 },
  guest: { alignItems: 'center', paddingHorizontal: 24 },
  title: { fontFamily: font.inter.bold, fontSize: 29, lineHeight: 36, letterSpacing: -1.2, color: colors.ink },
  demo: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: page.pencil },
  head: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: colors.ink, marginTop: 14, marginBottom: 12 },
  invited: { marginTop: -4, marginBottom: 18 },
  headRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginTop: 26, marginBottom: 2 },
  text: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: '#55514A', marginBottom: space.lg },
  person: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: page.rule },
  picked: { backgroundColor: '#FFF3A8', marginHorizontal: -10, paddingHorizontal: 10, borderRadius: 7 },
  name: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, letterSpacing: -0.2, color: colors.ink },
  under: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: page.pencil },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, marginTop: space.sm },
});

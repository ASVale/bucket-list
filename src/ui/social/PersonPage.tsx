import { useRouter, type Href } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isOpenToOthers, overlapLines } from '@/core';
import { LEVELS, titleById } from '@/core/rewards';
import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import type { GroupSummary, PersonCard, PersonProfile, Result, SharedListSummary, Standing } from '@/services/backend/types';
import { friendActions, useFriendProgress, useGroupMembers, useGroups, useProfile } from '@/state/social';
import { useCollections } from '@/state/useList';
import { useMyTrackers } from '@/state/rewards';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { openOnList } from '../shell/openOnList';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, space, type as size } from '../tokens';
import { BackButton, Done, Heading, Pencilled, ProblemLine, ProblemSlip, Stuck, SugarPaper, useAct } from './bits';
import { useMe } from './Chain';
import { Tile } from './group/pieces';
import { page } from './look';
import { ListRow, RowText, RowTitle } from './Mini';
import { comparePath } from './paths';
import { DOLL_RATIO, PaperDoll } from './PaperDoll';
import { ReportSlip } from './ReportSlip';
import { BadgeObject, badgeName } from './Scrap';
import { useInCommon } from './useInCommon';
import { count, firstName, interestName, sentenceList, standingLine } from './words';

export interface PageProps {
  /** Shown on its own (with a way back) or beside the list of friends. */
  onBack?: () => void;
  onPerson: (person: PersonCard) => void;
}
type PersonPageProps = PageProps & { id: string; onGroup: (id: string) => void };

/** Someone's page: who they are, how you stand, and the lists they let you see. */
export function PersonPage({ id, onBack, onPerson, onGroup }: PersonPageProps) {
  const insets = useSafeAreaInsets();
  const { status, data, error, refresh } = useProfile(id);
  const scroller = useRef<ScrollViewInstance>(null);
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 96 }]}>
        <View style={styles.column}>
          {onBack ? <BackButton onPress={onBack} /> : null}
          {data ? (
            <Person key={id} person={data} onPerson={onPerson} onGroup={onGroup} onTop={() => scroller.current?.scrollTo({ y: 0, animated: true })} />
          ) : status === 'error' && error ? (
            error.kind === 'not-found' ? <Nobody /> : <View style={{ marginTop: space.xl }}><ProblemSlip error={error} onAgain={() => void refresh()} /></View>
          ) : (
            <>
              <View style={styles.pair}><PaperDoll id={id} avatarId={null} width={124} outline /></View>
              <Pencilled label="Finding their page" rows={4} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** The same words for someone who never was, has gone, or has blocked you. */
function Nobody() {
  return (
    <View style={styles.nobody}>
      <PaperDoll id="nobody" avatarId={null} width={104} outline />
      <Text style={styles.name} accessibilityRole="header">No one by that name</Text>
      <Text style={styles.centred}>This page doesn’t lead anywhere. They may have closed their account, or the address isn’t right.</Text>
    </View>
  );
}

type Asking = 'cancel' | 'remove' | 'block' | 'unblock' | 'report' | null;

function Person({ person, onPerson, onGroup, onTop }: { person: PersonProfile; onGroup: (id: string) => void; onPerson: PageProps['onPerson']; onTop: () => void }) {
  const me = useMe();
  const { standing } = person;
  const name = firstName(person.displayName);
  const title = titleById(person.titleId ?? '')?.name;
  const together = standing === 'friend';
  const inCommon = useInCommon(person.lists);
  const others = person.lists.filter((list) => !inCommon.includes(list));
  const level = person.level ? LEVELS[person.level - 1] : null;
  const blocked = standing === 'blocked-by-you';
  return (
    <>
      <View style={styles.pair}>
        {standing !== 'you' && !blocked && me ? (
          <View style={{ marginRight: together ? 0 : 26 }}>
            <PaperDoll id={me.id} avatarId={me.avatarId} width={124} right={together} />
          </View>
        ) : null}
        <PaperDoll
          id={person.id} avatarId={person.avatarId} width={standing === 'you' || blocked ? 150 : 124}
          left={together} folded={together} outline={standing === 'request-sent' || blocked}
        />
      </View>
      <Text style={styles.name} accessibilityRole="header">{person.displayName}</Text>
      <Text style={styles.username} selectable>@{person.username}</Text>
      {title ? (
        <View style={styles.title}>
          <Sketch mark="swipe" color={colors.highlighter} seed={title.length} style={{ top: 5, bottom: 2 }} />
          <Text style={styles.titleText}>{title}</Text>
        </View>
      ) : null}

      <Relationship person={person} name={name} onTop={onTop} />

      {blocked ? null : person.access === 'card' ? (
        <Stuck style={styles.block}>
          <Text style={styles.sealTitle}>{standing === 'friend' ? 'Kept private' : 'The rest is for friends'}</Text>
          <Text style={styles.sealText}>
            {standing === 'friend'
              ? `${name} keeps most of this page private.`
              : `${name} shares their page with friends, or keeps it private. Their name card is all there is to see.`}
          </Text>
        </Stuck>
      ) : standing === 'you' ? null : (
        <About person={person} level={level} name={name} onPerson={onPerson} />
      )}

      {together ? <Together personId={person.id} name={name} onGroup={onGroup} /> : null}

      {inCommon.length > 0 ? (
        <View style={styles.block}>
          <Heading note={count(inCommon.length, 'list')}>Lists in common</Heading>
          <View style={styles.sheet}>
            {inCommon.map((list, index) => <CommonRow key={list.listId} list={list} person={person} last={index === inCommon.length - 1} />)}
          </View>
        </View>
      ) : null}
      {others.length > 0 ? <Others lists={others} person={person} name={name} /> : null}
      {standing === 'you' ? <WhatFriendsSee /> : null}
      {!blocked && standing !== 'you' && person.access === 'full' && person.lists.length === 0 ? (
        <Text style={[styles.centred, styles.block]}>{name} hasn’t shared any lists of their own with you.</Text>
      ) : null}
    </>
  );
}

function Relationship({ person, name, onTop }: { person: PersonProfile; name: string; onTop: () => void }) {
  const { standing, id } = person;
  // Two people can go by one name; only one has this username.
  const who = `${name} (@${person.username})`;
  const [asking, setAsking] = useState<Asking>(null);
  const [said, setSaid] = useState<string | null>(null);
  const { busy, problem, run, clear } = useAct();
  const act = async (action: () => Promise<Result<Standing>>, then?: string) => {
    setAsking(null);
    setSaid(null);
    const result = await run(action);
    if (result?.ok) {
      haptic.thud();
      if (then) setSaid(then);
    }
  };
  const ask = (what: Asking) => {
    clear();
    setSaid(null);
    setAsking(what);
  };
  if (standing === 'you') {
    return <Text style={styles.standing}>{standingLine('you', name)}</Text>;
  }
  const no = () => setAsking(null);
  const slips: Record<Exclude<Asking, null>, ReactNode> = {
    cancel: <ConfirmSlip tone="offer" question={`Take back your request to ${who}?`} consequence={`${name} won’t be told. You can ask again in a week.`} confirmLabel="Take it back" cancelLabel="Leave it" onCancel={no} onConfirm={() => void act(() => friendActions.cancelRequest(id), 'Request taken back.')} />,
    remove: <ConfirmSlip question={`Stop being friends with ${who}?`} consequence={`You’ll no longer see each other’s friends-only lists, or each other’s news. Groups you are both in carry on. ${name} isn’t told.`} confirmLabel="Remove friend" cancelLabel="Stay friends" onCancel={no} onConfirm={() => void act(() => friendActions.remove(id), `You and ${name} are no longer friends.`)} />,
    block: <ConfirmSlip question={`Block ${who}?`} consequence={`Neither of you will see the other anywhere: not pages, lists, comments or news. If you are friends, that ends. ${name} isn’t told. You can unblock them later.`} confirmLabel="Block" cancelLabel="Don’t block" onCancel={no} onConfirm={() => void act(() => friendActions.block(id))} />,
    unblock: <ConfirmSlip tone="offer" question={`Unblock ${who}?`} consequence={`You’ll be able to find each other again. It doesn’t make you friends: one of you would have to ask.`} confirmLabel="Unblock" cancelLabel="Keep blocked" onCancel={no} onConfirm={() => void act(() => friendActions.unblock(id), `${name} is unblocked.`)} />,
    report: <ReportSlip name={name} username={person.username} onClose={no} onSent={onTop} onSend={(reason, details) => friendActions.report(id, reason, details || undefined)} />,
  };
  return (
    <View>
      <Text style={styles.standing}>{standingLine(standing, name)}</Text>
      {asking ? <View style={{ marginTop: space.md }}>{slips[asking]}</View> : (
        <>
          <View style={styles.actions}>
            {standing === 'none' ? <InkButton label={busy ? 'Asking…' : `Ask ${name} to be friends`} onPress={() => void act(() => friendActions.sendRequest(person))} style={styles.grow} /> : null}
            {standing === 'request-received' ? (
              <>
                <InkButton label="Yes, friends" onPress={() => void act(() => friendActions.accept(person), `You and ${name} are friends.`)} style={styles.grow} />
                <PencilButton label="No thanks" disabled={busy} onPress={() => void act(() => friendActions.decline(id))} style={styles.grow} />
              </>
            ) : null}
            {standing === 'request-sent' ? <PencilButton label="Take back request" disabled={busy} onPress={() => ask('cancel')} style={styles.grow} /> : null}
            {standing === 'blocked-by-you' ? <PencilButton label="Unblock" disabled={busy} onPress={() => ask('unblock')} style={styles.grow} /> : null}
          </View>
          {said ? <Done>{said}</Done> : null}
          <ProblemLine error={problem} />
          <View style={styles.quiet}>
            {standing === 'friend' ? <TextButton label="Remove friend" onPress={() => ask('remove')} /> : null}
            {standing !== 'blocked-by-you' ? <TextButton label="Block" accessibilityLabel={`Block ${name}`} destructive onPress={() => ask('block')} /> : null}
            <TextButton label="Report" accessibilityLabel={`Report ${name}`} destructive onPress={() => ask('report')} />
          </View>
        </>
      )}
    </View>
  );
}

function About({ person, level, name, onPerson }: { person: PersonProfile; level: { name: string; level: number } | null; name: string; onPerson: PageProps['onPerson'] }) {
  const badges = (person.badges ?? []).map((badge) => badge.badgeId).slice(0, 4);
  return (
    <View style={styles.block}>
      <Stuck>
        {person.bio ? <Text style={styles.bio}>{person.bio}</Text> : null}
        {person.interests.length > 0 ? (
          <Text style={styles.fact}>Into {sentenceList(person.interests.map((id) => { const word = interestName(id); return /^[A-Z]{2}/.test(word) ? word : word.toLowerCase(); }))}.</Text>
        ) : null}
        {level ? <Text style={styles.fact}>Level {level.level}: <Text style={styles.strong}>{level.name.toLowerCase()}</Text>.</Text> : null}
        {person.createdAt ? <Text style={styles.fact}>Here since {dayMonthYear(person.createdAt)}.</Text> : null}
        {person.mutualFriends.length > 0 ? (
          <View style={styles.mutual}>
            <Text style={styles.fact}>{person.standing === 'friend' ? 'You both know' : `${name} is friends with`} </Text>
            {person.mutualFriends.slice(0, 3).map((friend) => (
              <TextButton key={friend.id} label={friend.displayName} accessibilityLabel={`Open ${friend.displayName}’s page`} onPress={() => onPerson(friend)} />
            ))}
          </View>
        ) : null}
      </Stuck>
      {badges.length > 0 ? (
        <View style={styles.badges} accessible accessibilityLabel={`Badges: ${badges.map(badgeName).join(', ')}`}>
          {badges.map((badge) => <BadgeObject key={badge} badgeId={badge} width={104} height={104} />)}
        </View>
      ) : null}
    </View>
  );
}

/** Lists kept with this person in a group: Rachel and you, and the films. */
function Together({ personId, name, onGroup }: { personId: string; name: string; onGroup: (id: string) => void }) {
  const { data } = useGroups();
  return <>{(data ?? []).filter((group) => group.myRole !== 'invited').map((group) => <TogetherIn key={group.id} group={group} personId={personId} name={name} onGroup={onGroup} />)}</>;
}

function TogetherIn({ group, personId, name, onGroup }: { group: GroupSummary; personId: string; name: string; onGroup: (id: string) => void }) {
  const { data } = useGroupMembers(group.id);
  if (!data?.some((one) => one.person.id === personId && one.role !== 'invited') || group.lists.length === 0) return null;
  return (
    <View style={styles.block}>
      <Heading>{data.length === 2 ? `What you and ${name} keep together` : `Kept together in ${group.name}`}</Heading>
      <View style={styles.sheet}>
        <View style={styles.tiles}>
          {group.lists.map((list) => <Tile key={list.listId} listId={list.listId} title={list.title} width={136} height={103} hint="Opens the list" onPress={() => openOnList(list.listId)} />)}
        </View>
        <TextButton label="Open the group" accessibilityLabel={`Open ${group.name}`} onPress={() => onGroup(group.id)} />
      </View>
    </View>
  );
}

function CommonRow({ list, person, last }: { list: SharedListSummary; person: PersonProfile; last: boolean }) {
  const router = useRouter();
  const { data } = useFriendProgress(person.id, list.listId);
  const name = firstName(person.displayName);
  const lines = data?.overlap ? overlapLines(data.overlap, name).slice(0, 2).map((line) => line.replace(/'/g, '’')) : [' '];
  return (
    <View style={last ? null : styles.ruled}>
      <ListRow
        {...list} done={list.doneCount} total={list.itemCount}
        label={`${list.title}. ${lines.join('. ')}`} hint={`Compares your progress with ${name}’s`}
        onPress={() => router.push(comparePath(person.id, list.listId))}>
        <RowTitle>{list.title}</RowTitle>
        {lines.map((line, index) => <RowText key={index} strong={index === 0}>{line}</RowText>)}
      </ListRow>
    </View>
  );
}

const FEW = 4;

function Others({ lists, person, name }: { lists: SharedListSummary[]; person: PersonProfile; name: string }) {
  const router = useRouter();
  const [all, setAll] = useState(false);
  const shown = all ? lists : lists.slice(0, FEW);
  return (
    <View style={styles.block}>
      <Heading note={count(lists.length, 'list')}>{`${name}’s own lists`}</Heading>
      <View style={styles.sheet}>
        {shown.map((list, index) => {
          return (
            <View key={list.listId} style={index === shown.length - 1 ? null : styles.ruled}>
              <ListRow {...list} done={list.doneCount} total={list.itemCount} label={list.title} hint="Shows what they have done" onPress={() => router.push(comparePath(person.id, list.listId))}>
                <RowTitle>{list.title}</RowTitle>
                <RowText>{list.inCommon ? 'You made yours your own.' : 'You don’t keep this one.'}</RowText>
              </ListRow>
            </View>
          );
        })}
        {lists.length > FEW && !all ? <TextButton label={`Show the other ${lists.length - FEW}`} onPress={() => setAll(true)} /> : null}
      </View>
    </View>
  );
}

const SEEN_BY = { friends: 'Friends can see this', group: 'Shared with a group', public: 'Anyone can see this', groups: '', private: '' } as const;

/** On your own page: exactly which of your lists other people can see. */
function WhatFriendsSee() {
  const router = useRouter();
  const lists = useCollections();
  const meta = useStore((state) => state.meta);
  const shared = lists.filter((list) => isOpenToOthers(meta[list.id]?.visibility));
  return (
    <View style={styles.block}>
      <Heading note={count(shared.length, 'list')}>Your lists others can see</Heading>
      <View style={styles.sheet}>
        {shared.length === 0 ? <Text style={styles.fact}>None. A list is for you and your groups until you choose otherwise, in that list’s own settings.</Text> : null}
        {shared.map((list) => (
          <View key={list.id} style={styles.ruled}>
            <OwnRow id={list.id} title={list.title} line={SEEN_BY[meta[list.id].visibility]} />
          </View>
        ))}
        <TextButton label="Choose what your page shows" onPress={() => router.push('/settings' as Href)} />
      </View>
    </View>
  );
}

function OwnRow({ id, title, line }: { id: string; title: string; line: string }) {
  const mine = useMyTrackers(useStore((state) => state.trackers))[id];
  const done = Object.values(mine?.entries ?? {}).filter((entry) => entry.status === 'done').length;
  const total = useStore((state) => (state.lists[id]?.items.length ?? 0) + (state.trackers[id]?.customItems.length ?? 0));
  return (
    <ListRow listId={id} title={title} done={done} total={total} label={`${title}. ${line}`} hint="Opens the list" onPress={() => openOnList(id)}>
      <RowTitle>{title}</RowTitle>
      <RowText>{line}</RowText>
    </ListRow>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  content: { alignItems: 'center', paddingHorizontal: 20 },
  column: { width: '100%', maxWidth: 560 },
  pair: { flexDirection: 'row', justifyContent: 'center', marginTop: space.sm, minHeight: 124 * DOLL_RATIO },
  nobody: { alignItems: 'center', gap: space.sm, marginTop: 72 },
  name: { fontFamily: font.inter.bold, fontSize: size.title, lineHeight: 34, letterSpacing: -0.8, color: colors.ink, textAlign: 'center', marginTop: space.md },
  username: { fontFamily: font.mono.medium, fontSize: 14, lineHeight: 20, color: page.pencil, textAlign: 'center' },
  title: { alignSelf: 'center', paddingHorizontal: 10, marginTop: 4, minHeight: 28, justifyContent: 'center' },
  titleText: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  standing: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: page.pencil, textAlign: 'center', marginTop: space.sm },
  centred: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: page.pencil, textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md },
  grow: { flexGrow: 1, flexShrink: 1 },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, justifyContent: 'center' },
  block: { marginTop: space.xl },
  sheet: { backgroundColor: colors.card, borderRadius: 2, paddingHorizontal: space.md, paddingVertical: space.xs, boxShadow: `2px 5px 10px ${page.shadow}` },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingVertical: space.md },
  ruled: { borderBottomWidth: 1, borderBottomColor: colors.rule },
  bio: { fontFamily: font.inter.medium, fontSize: 17, lineHeight: 24, color: colors.ink, marginBottom: space.sm },
  fact: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 22, color: page.pencil },
  strong: { fontFamily: font.inter.semibold, color: colors.ink },
  mutual: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md },
  badges: { flexDirection: 'row', marginTop: space.md, marginHorizontal: -40, justifyContent: 'center', transform: [{ scale: 0.84 }] },
  sealTitle: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  sealText: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil, marginTop: 2 },
});

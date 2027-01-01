import { Redirect, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { overlap as compare, ownProgress, type Item, type ItemId, type Overlap, type Sentiment } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { GroupSummary, SharedProgress } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { communityActions, useFriendProgress, useGroupMembers, useGroups } from '@/state/social';
import { useCountsExamples } from '@/state/rewards';
import { useStore } from '@/state/store';
import { useList, useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { AccountPrompt } from '../onboarding/AccountPrompt';
import { hasServer, HOME, pathTo } from '../onboarding/flow';
import { InkButton, TextButton } from '../sketch/buttons';
import { listPath } from '../shell/openOnList';
import { colors, space } from '../tokens';
import { BackButton, Pencilled, PencilTick, ProblemLine, ProblemSlip, Stuck, SugarPaper, useAct, useBack } from './bits';
import { useMe } from './Chain';
import { useCanMeet } from './Guest';
import { LedgerLine, LedgerTitle, useColumn } from './ledger';
import { page } from './look';
import { personPath } from './paths';
import { Venn, type Region } from './Venn';
import { count, firstName } from './words';
import { Lined } from '../Lined';
import { LiveText } from '../a11y/Live';

const FELT: Record<Sentiment, string> = { loved: 'loved', liked: 'liked', meh: 'so-so' };

/** One list, two people: who has done what, side by side. */
export function ComparePage({ personId, listId }: { personId: string; listId: string }) {
  const can = useCanMeet();
  const session = useSession((state) => state.status);
  const noAccount = !can && (session === 'guest' || session === 'onboarding');
  // Their page needs an account too, so without one "Back" with no history goes home.
  const back = useBack(noAccount ? HOME : personPath(personId));
  const insets = useSafeAreaInsets();
  const { data, error, status, refresh } = useFriendProgress(personId, listId);
  const title = useStore((state) => state.lists[listId]?.title);
  if (noAccount) return <NoAccount title={title} half={session === 'onboarding'} onBack={back} />;
  if (data) return <Compared key={listId} progress={data} onBack={back} />;
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <View style={[styles.lone, { paddingTop: insets.top + space.md }]}>
        <BackButton onPress={back} />
        <View style={{ marginTop: space.xl }}>
          {status === 'loading' ? (
            <>
              {title ? <LedgerTitle title={title} under="Finding both your marks…" /> : null}
              <Pencilled label="Finding both your marks" rows={6} height={58} />
            </>
          )
            : error?.kind === 'not-found' ? <InAGroup personId={personId} listId={listId} />
            : error ? <ProblemSlip error={error} onAgain={() => void refresh()} /> : null}
        </View>
      </View>
    </View>
  );
}

/** Comparing is between two accounts: say so, and give the way to one. */
function NoAccount({ title, half, onBack }: { title?: string; half: boolean; onBack: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.fill}>
      <SugarPaper />
      <ScrollView contentContainerStyle={[styles.lone, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + 72 }]}>
        <View style={styles.noAccount}>
          <BackButton onPress={onBack} />
          <View style={{ height: space.xl }} />
          <LedgerTitle title={title ?? 'Side by side'} under="Comparing marks is between two people with accounts." />
          <View style={{ marginTop: space.xl }}>
            {half ? <InkButton label="Finish my account" onPress={() => router.push(pathTo('username'))} /> : (
              <>
                <AccountPrompt reason="Make an account to put your marks beside a friend’s." />
                {/* Signing in is by email too: the email page asks the age question first if need be. */}
                <TextButton label="I have one" accessibilityLabel="I have an account already" onPress={() => router.push(pathTo(hasServer() ? 'sign-in' : 'email'))} style={{ marginTop: space.md }} />
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/** Not a list of their own: perhaps one you keep together, which has its own page. */
function InAGroup({ personId, listId }: { personId: string; listId: string }) {
  const groups = useGroups();
  const maybe = (groups.data ?? []).filter((group) => group.lists.some((list) => list.listId === listId));
  if (groups.status === 'loading') return <Pencilled label="Looking in your groups" rows={3} />;
  return (
    <>
      {maybe.length === 0 ? <ProblemSlip error={{ kind: 'not-found' }} /> : null}
      {maybe.map((group) => <GoToGroup key={group.id} group={group} personId={personId} listId={listId} last={maybe.length === 1} />)}
    </>
  );
}

function GoToGroup({ group, personId, listId, last }: { group: GroupSummary; personId: string; listId: string; last: boolean }) {
  const { data } = useGroupMembers(group.id);
  if (!data) return last ? <Pencilled label="Looking in your groups" rows={3} /> : null;
  if (data.some((one) => one.person.id === personId)) return <Redirect href={listPath(listId)} />;
  return last ? <ProblemSlip error={{ kind: 'not-found' }} /> : null;
}

const SAYS: Record<Region, (name: string) => string> = {
  onlyA: () => 'Only you', onlyB: (name) => `Only ${name}`, both: () => 'Both of you', neither: () => 'Neither of you',
};

function Compared({ progress, onBack }: { progress: SharedProgress; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const { size, width } = useLayout();
  const { person, list, items, entries } = progress;
  const kept = useList(list.listId);
  // A set somebody has made their own is not the same set any more.
  const madeOwn = useListMeta(list.listId)?.origin === 'own';
  const mine = madeOwn ? null : kept;
  const examples = useCountsExamples();
  // What you did, not what an example list arrived with.
  const credited = mine && ownProgress(mine.tracker, examples);
  const me = useMe();
  const column = useColumn();
  const name = firstName(person.displayName);
  const [region, setRegion] = useState<Region | null>(null);
  const overlap = useMemo<Overlap | null>(
    () => (credited ? compare(items, credited, { entries }) : null),
    [credited, items, entries],
  );
  const shown = useMemo(() => {
    if (!overlap) return region === 'onlyB' ? items.filter((item) => entries[item.id]) : items;
    if (!region) return items;
    const ids = new Set(overlap[region]);
    return items.filter((item) => ids.has(item.id));
  }, [overlap, region, items, entries]);
  const next = mine?.next?.id;
  // What the queue was before a "do next", so that it can be put back.
  const before = useRef<ItemId[] | null>(null);
  const [moved, setMoved] = useState<ItemId | null>(null);

  const doNext = (itemId: ItemId) => {
    if (!mine) return;
    before.current = mine.tracker.queue;
    useStore.getState().makeNext(list.listId, itemId);
    haptic.thud();
    setMoved(itemId);
  };
  const undo = () => {
    if (before.current) useStore.getState().reorder(list.listId, before.current);
    before.current = null;
    setMoved(null);
    haptic.warned();
  };

  const sentimentOf = (item: Item) => credited?.entries[item.id]?.sentiment;
  const isMine = (item: Item) => credited?.entries[item.id]?.status === 'done';
  const regular = size === 'regular';
  const summary = (
    <View style={regular ? styles.side : null}>
      <LedgerTitle title={mine?.collection.title ?? list.title} under={mine ? `You and ${name}, side by side` : `What ${name} has done`} />
      {overlap ? (
        <Venn overlap={overlap} me={me} them={person} value={region} onChange={setRegion} scale={regular ? Math.min(1.1, (width * 0.36) / 320) : Math.min(1, (width - 40) / 320)} />
      ) : madeOwn ? (
        <Stuck style={{ marginTop: space.md }}>
          <Text style={styles.keepTitle}>{name} has done {list.doneCount} of {list.itemCount}</Text>
          <Text style={styles.keepText}>You made this list your own, so you are no longer ticking the same things. Yours is not set beside it.</Text>
        </Stuck>
      ) : (
        <KeepToo progress={progress} name={name} />
      )}
    </View>
  );
  const head = (
    <View style={styles.tableHead}>
      {mine ? <Text style={[styles.headText, { width: column }]}>You</Text> : null}
      <LiveText arrives={false} style={styles.headMiddle}>
        {region ? `${SAYS[region](name)}: ${shown.length}` : count(items.length, 'thing')}
      </LiveText>
      {region ? <TextButton label="Show all" onPress={() => setRegion(null)} style={{ marginRight: space.sm }} /> : null}
      <Lined style={[styles.headText, { width: column }]} numberOfLines={1}>{name}</Lined>
    </View>
  );

  const table = (
    <FlatList
      data={shown}
      keyExtractor={(item) => item.id}
      extraData={[mine, moved]}
      initialNumToRender={14}
      windowSize={7}
      style={styles.fill}
      contentContainerStyle={[styles.table, regular ? { paddingTop: insets.top + space.xl, paddingRight: 32 } : { paddingTop: insets.top + space.md, paddingHorizontal: 20 }, { paddingBottom: insets.bottom + 72 }]}
      ListHeaderComponent={
        <>
          {regular ? null : <BackButton onPress={onBack} />}
          {regular ? null : summary}
          {head}
        </>
      }
      ListEmptyComponent={<Stuck tape={false}><Text style={styles.empty}>{region === 'both' ? 'Nothing in common yet. There’s time.' : 'Nothing here.'}</Text></Stuck>}
      renderItem={({ item, index }) => {
        const theirs = entries[item.id];
        const done = isMine(item);
        const can = mine && !done && mine.collection.kind !== 'checklist' && mine.tracker.queue.includes(item.id);
        return (
          <LedgerLine
            title={item.title}
            subtitle={item.subtitle}
            first={index === 0}
            last={index === shown.length - 1}
            left={mine ? <MarkCell done={done} felt={sentimentOf(item)} who="You" /> : undefined}
            right={<MarkCell done={Boolean(theirs)} felt={theirs?.sentiment} who={name} />}
            under={!can ? null : next === item.id ? (
              <View style={styles.nextRow}>
                <Text style={styles.nextText}>Next up for you</Text>
                {moved === item.id ? <TextButton label="Undo" accessibilityLabel={`Undo: put ${item.title} back where it was`} onPress={undo} /> : null}
              </View>
            ) : theirs ? (
              <TextButton label="Make it my next" accessibilityLabel={`Make ${item.title} your next one`} onPress={() => doNext(item.id)} />
            ) : null}
          />
        );
      }}
    />
  );
  return (
    <View style={styles.fill}>
      <SugarPaper />
      {regular ? (
        <View style={styles.split}>
          <View style={[styles.left, { width: Math.min(440, width * 0.44), paddingTop: insets.top + space.lg }]}>
            <BackButton onPress={onBack} />
            {summary}
          </View>
          {table}
        </View>
      ) : table}
    </View>
  );
}

function MarkCell({ done, felt, who }: { done: boolean; felt?: Sentiment; who: string }) {
  return (
    <View accessible accessibilityLabel={`${who}: ${done ? `done${felt ? `, ${FELT[felt]}` : ''}` : 'not yet'}`} style={{ alignItems: 'center' }}>
      {done ? <PencilTick size={22} /> : <View style={styles.dash} />}
      {done && felt ? <Text style={styles.felt} maxFontSizeMultiplier={PLAIN}>{FELT[felt]}</Text> : null}
    </View>
  );
}

/** They keep a list you don't: take a copy and be compared. */
function KeepToo({ progress, name }: { progress: SharedProgress; name: string }) {
  const { busy, problem, run } = useAct();
  const { list } = progress;
  return (
    <Stuck style={{ marginTop: space.md }}>
      <Text style={styles.keepTitle}>{name} has done {list.doneCount} of {list.itemCount}</Text>
      <Text style={styles.keepText}>You don’t keep this list. Take a copy and tick off your own; nobody sees it until you share it.</Text>
      {problem?.kind === 'not-found' ? (
        <Text style={styles.keepText} accessibilityRole="alert">This one was made just for {name}, so there is no copy to take.</Text>
      ) : (
        <>
          <InkButton label={busy ? 'Copying…' : 'Keep this list too'} onPress={() => void run(() => communityActions.saveCopy(list.listId)).then((result) => result?.ok && haptic.thud())} style={{ marginTop: space.md }} />
          <ProblemLine error={problem} />
        </>
      )}
    </Stuck>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lone: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20 },
  noAccount: { width: '100%', maxWidth: 440, alignSelf: 'center' },
  split: { flex: 1, flexDirection: 'row' },
  left: { paddingLeft: 32, paddingRight: space.xl },
  side: { marginTop: space.lg },
  table: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  tableHead: { flexDirection: 'row', alignItems: 'center', minHeight: 46, marginTop: space.sm },
  headText: { width: 56, textAlign: 'center', fontFamily: font.inter.semibold, fontSize: 13, color: colors.ink },
  headMiddle: { flex: 1, fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink, paddingHorizontal: space.md },
  dash: { width: 12, height: 1.5, backgroundColor: colors.faint },
  felt: { fontFamily: font.inter.medium, fontSize: 11.5, lineHeight: 15, color: page.pencil },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 34 },
  nextText: { fontFamily: font.inter.semibold, fontSize: 13.5, lineHeight: 20, color: colors.ink, backgroundColor: colors.highlighter, paddingHorizontal: 5 },
  empty: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: page.pencil },
  keepTitle: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  keepText: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil, marginTop: 2 },
});

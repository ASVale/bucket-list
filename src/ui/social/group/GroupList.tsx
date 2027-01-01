import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type FlatListInstance, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { leftLastTime, olderWords as olderWordsOn, type AlsoTicked, type CollectionId, type ItemId, type ItemView } from '@/core';
import { getForm } from '@/forms/registry';
import { score as formatScore } from '@/forms/shared/dates';
import { Grain } from '@/forms/shared/Grain';
import { haptic } from '@/forms/shared/haptics';
import type { PersonCard } from '@/services/backend/types';
import { useLive } from '@/state/live';
import { useCommentCounts, useGroups } from '@/state/social';
import { useStore } from '@/state/store';
import { useCollection, useListMeta, type ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import { LiveText } from '../../a11y/Live';
import { PLAIN } from '../../a11y/textScale';
import { Avatar } from '../../avatars/Avatar';
import { Faces } from '../../home/Faces';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { openOnList } from '../../shell/openOnList';
import { useStageDimensions, useTellFrontUp } from '../../shell/stage';
import { useWordSize } from '../../sketch/useWordSize';
import { PencilButton, TextButton } from '../../sketch/buttons';
import { PencilField } from '../../sketch/PencilField';
import { colors, minTouch, space } from '../../tokens';
import { useBack } from '../bits';
import { groupPath } from '../paths';
import { count } from '../words';
import { dressOf, facesOf, SHEET, type Dress } from './dress';
import { ListMenu } from './ListMenu';
import { useFace, usePeople } from './people';
import { Artwork, Mark, MarkButton, Rise, TickBox, Toast, toastKey, type ToastWords } from './pieces';
import { ScoreRing } from './ScoreRing';
import { alsoLine, takeOffLine, useGroupList, useHeldOrder, type Ticked } from './useGroupList';
import { putAwayTold, showAs, useTold } from './view';
import { between, doneHead, doneThemselves, linkedTo, moreTo, nameOf, OLDER_HEAD, olderWords, OWN_PRIVATE, SHOWN, tickedBy, tickFor, todoHead } from './words';

/** To-do things shown before the rest are folded away, so that what has been done is in reach. */
const FEW = 5;
/** Two columns from this much room: to do on the left, done on the right. */
const TWO = 640;
/** How long a thing just ticked or added is gone over in yellow. */
const FRESH_MS = 1600;

/** Room across for the marks at either end of a line. */
const SIDE = 62;

/**
 * A group's list as the group sees it: what is to do and what is done, who ticked
 * each, and one press to tick for everybody. The list's full design is one press
 * away, and is remembered (`view.ts`).
 */
export function GroupList({ listId, groupId, writing }: { listId: CollectionId; groupId: string; writing: boolean }) {
  useLive(true);
  const { list, progress, tickOf, tick, untick } = useGroupList(groupId, listId);
  const dress = dressOf(list?.collection.formId);
  const lettered = useFontsReady(facesOf(dress));
  if (!list || !lettered) return <View style={[styles.fill, { backgroundColor: SHEET.paper }]}><View style={{ height: 130, backgroundColor: dress.ground }} /></View>;
  return <Page list={list} groupId={groupId} dress={dress} progress={progress} tickOf={tickOf} tick={tick} untick={untick} writing={writing} />;
}

type Row =
  | { key: string; head: string; count: number }
  | { key: string; item: ItemView; held: boolean }
  | { key: string; more: string }
  | { key: string; says: string };

function Page({ list, groupId, dress, progress, tickOf, tick, untick, writing }: ReturnType<typeof useGroupList> & {
  list: ListState; groupId: string; dress: Dress; writing: boolean;
}) {
  const { collection } = list;
  const listId = collection.id;
  const insets = useSafeAreaInsets();
  const { width } = useStageDimensions();
  const { large } = useWordSize();
  const two = width >= TWO && !large;
  const people = usePeople(groupId);
  const counts = useCommentCounts(groupId, listId).data;
  const order = useHeldOrder(list);
  const { hold, let: letGo } = order;
  const [all, setAll] = useState(false);
  const [text, setText] = useState('');
  const [fresh, setFresh] = useState<ItemId | null>(null);
  const [toast, setToast] = useState<ToastWords | null>(null);
  const [menu, setMenu] = useState(false);
  const [asking, setAsking] = useState<{ item: ItemView; tick: Ticked } | null>(null);
  const [now] = useState(() => new Date());
  const { wording, kind } = collection;
  const rows = useRef<FlatListInstance>(null);
  const doneRows = useRef<FlatListInstance>(null);
  // On an iPad its other pages stand down the side. The tab it is on goes back to the top, with nothing looked for.
  useTellFrontUp(useCallback(() => {
    setText('');
    for (const each of [rows, doneRows]) each.current?.scrollToOffset({ offset: 0 });
  }, []));

  useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => setFresh(null), FRESH_MS);
    return () => clearTimeout(timer);
  }, [fresh]);
  const gone = useCallback((key: number) => setToast((was) => (was?.key === key ? null : was)), []);

  const sayAlso = useCallback((also: AlsoTicked | null) => {
    if (!also) return;
    setToast({
      key: toastKey(), title: alsoLine(also.title), tile: { listId: also.listId, title: also.title },
      action: { label: 'See it', spoken: `See it on your own ${also.title} list`, onPress: () => openOnList(also.listId, also.itemId) },
    });
  }, []);
  const take = (item: ItemView, was: Ticked) => {
    untick(item.id);
    letGo(item.id);
    setToast({
      key: toastKey(), title: `${item.title} is back to do`, line: people.count > 1 ? 'For everyone in the group' : undefined,
      // Put back as it was made only if it was this person's: nobody can tick in another's name.
      action: { label: 'Undo', spoken: `Tick ${item.title} again`, onPress: () => { hold(item.id); tick(item.id, was.at); } },
    });
  };
  const press = (item: ItemView) => {
    if (item.status !== 'done') {
      hold(item.id);
      setFresh(item.id);
      sayAlso(tick(item.id));
      return;
    }
    const was = tickOf(item)!;
    if (kind !== 'checklist' && was.by !== undefined && was.by?.id !== people.myId) setAsking({ item, tick: was });
    else take(item, was);
  };

  const wanted = text.trim().toLowerCase();
  const matches = (item: ItemView) => !wanted || `${item.title} ${item.subtitle ?? ''} ${item.group ?? ''}`.toLowerCase().includes(wanted);
  const heldIds = new Set(order.shown.filter((item) => item.status === 'done').map(({ id }) => id));
  const todo = order.shown.filter(matches);
  const done = list.done.filter((item) => !heldIds.has(item.id) && matches(item));
  // Folded only where there is something under it to get to, and more than a line or two to fold.
  const fold = !two && !all && !wanted && done.length > 0 && todo.length > FEW + 1;
  const left = todo.length - FEW;
  const toDo: Row[] = [
    ...(todo.length || !wanted ? [{ key: 'todo', head: todoHead(wording), count: list.stats.todo }] : []),
    ...(fold ? todo.slice(0, FEW) : todo).map((item) => ({ key: item.id, item, held: heldIds.has(item.id) })),
    ...(fold ? [{ key: 'more', more: moreTo(left, wording) }] : []),
    ...(!wanted && todo.length === 0 ? [{ key: 'none', says: collection.items.length + list.tracker.customItems.length === 0 ? 'Nothing on it yet. Add the first thing above.' : 'That’s all of it.' }] : []),
  ];
  const beenThere: Row[] = done.length || (two && !wanted)
    ? [
        { key: 'done', head: doneHead(wording), count: list.stats.done },
        ...done.map((item) => ({ key: item.id, item, held: false })),
        ...(done.length ? [] : [{ key: 'none-done', says: people.count > 1 ? 'Nothing yet. The first tick is for everyone.' : 'Nothing yet.' }]),
      ]
    : [];
  const nothing: Row[] = wanted && todo.length + done.length === 0 ? [{ key: 'no-match', says: 'Nothing on this list by that name.' }] : [];

  const add = () => {
    const id = useStore.getState().addItem(listId, text);
    if (!id) return;
    haptic.thud();
    setText('');
    setFresh(id);
    void progress.refresh();
  };
  const already = wanted !== '' && list.items.some((item) => item.title.toLowerCase() === wanted);

  const render = ({ item: row }: { item: Row }): ReactElement => {
    if ('head' in row) return <Head title={row.head} count={row.count} />;
    if ('says' in row) return <Text maxFontSizeMultiplier={PLAIN} style={styles.says}>{row.says}</Text>;
    if ('more' in row) {
      return (
        <Pressable accessibilityRole="button" accessibilityLabel={`Show ${row.more}`} onPress={() => { haptic.tap(); setAll(true); }} style={({ pressed }) => [styles.more, { opacity: pressed ? 0.5 : 1 }]}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.moreText}>{row.more}</Text>
        </Pressable>
      );
    }
    const { item } = row;
    return (
      <Line
        item={item} tick={tickOf(item)} themselves={item.status === 'todo' ? (progress.data?.doneThemselves[item.id] ?? NOBODY) : NOBODY}
        comments={counts?.[item.id] ?? 0} fresh={fresh === item.id} myId={people.myId} people={people.count} now={now} names={dress.names}
        scores={item.status === 'done' ? scoresOf(item) : NO_SCORES} onTick={press} onOpen={open} listId={listId}
      />
    );
  };
  const open = (item: ItemView) => openOnList(listId, item.id);
  // One's own is the one on this device, which is newer.
  const scoresOf = (item: ItemView) => [
    ...(progress.data?.words[item.id] ?? []).flatMap(({ person, score }) => (person.id === people.myId || score === undefined ? [] : [score])),
    ...(item.score === undefined || kind === 'checklist' ? [] : [item.score]),
  ];

  const { completed = 0, left: leftIds } = list.tracker.rounds ?? {};
  const again = kind === 'checklist' && list.stats.done > 0 ? <StartAgain listId={listId} allDone={list.stats.todo === 0} /> : null;
  const lastTime = kind === 'checklist' && completed > 0 && leftIds?.length ? leftLastTime(list.tracker, collection).length : 0;

  const top = (
    <>
      {collection.formId === 'plain' ? null : <Design list={list} title={collection.title} onPress={() => showAs(listId, 'dressed')} />}
      <OlderWords />
      <Told list={list} groupId={groupId} myId={people.myId} onMore={() => setMenu(true)} />
      <AddOrFind text={text} onText={setText} onAdd={add} already={already} writing={writing} />
      {progress.error && !progress.data ? (
        <LiveText style={styles.offline}>
          {progress.error.kind === 'offline' ? 'You’re offline. You can still tick things: who ticked what will show when you’re back.' : 'Who ticked what couldn’t be fetched just now. You can still tick things.'}
        </LiveText>
      ) : null}
      {lastTime ? <Text maxFontSizeMultiplier={PLAIN} style={styles.offline}>{count(lastTime, 'thing')} left from last time</Text> : null}
      {again}
    </>
  );
  const foot = { paddingBottom: insets.bottom + 96 };
  const common = {
    renderItem: render, keyExtractor: (row: Row) => row.key, keyboardShouldPersistTaps: 'handled' as const, automaticallyAdjustKeyboardInsets: true,
    initialNumToRender: 14, extraData: [counts, progress.data, fresh, dress], contentContainerStyle: foot,
  };
  return (
    <View style={[styles.fill, { backgroundColor: SHEET.paper }]}>
      <StatusBar style={dress.statusBar} />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><Grain opacity={0.16} frequency={0.6} blendMode="srcOver" style={StyleSheet.absoluteFill} /></View>
      <Header list={list} dress={dress} company={people.company} groupId={groupId} onMenu={() => setMenu(true)} />
      {two ? (
        <>
          <View>{top}</View>
          <View style={styles.two}>
            <FlatList ref={rows} {...common} data={[...nothing, ...toDo]} style={styles.fill} />
            <View style={styles.between} />
            <FlatList ref={doneRows} {...common} data={beenThere} style={styles.fill} />
          </View>
        </>
      ) : (
        <FlatList ref={rows} {...common} data={[...nothing, ...toDo, ...beenThere]} ListHeaderComponent={top} style={styles.fill} />
      )}
      {toast ? <Toast key={toast.key} words={toast} bottom={insets.bottom + 14} onGone={gone} /> : null}
      {menu ? <ListMenu list={list} groupId={groupId} onClose={() => setMenu(false)} /> : null}
      {asking ? (
        <Rise title="Take the tick off?" closeLabel="Cancel" onClose={() => setAsking(null)}>
          <ConfirmSlip
            question={asking.item.title}
            consequence={takeOffLine('it', nameOf(asking.tick.by ?? null, people.myId), asking.tick.at, now)}
            confirmLabel="Take it off" cancelLabel="Leave it" onCancel={() => setAsking(null)}
            onConfirm={() => {
              setAsking(null);
              take(asking.item, asking.tick);
            }}
          />
        </Rise>
      ) : null}
    </View>
  );
}

/**
 * A group's list goes with one like it of one's own without being asked, which shows
 * the group what is done on that: so it is said here until it has been read. Not to
 * whoever put it in, who was told then.
 */
function Told({ list, groupId, myId, onMore }: { list: ListState; groupId: string; myId: string; onMore: () => void }) {
  const { id } = list.collection;
  const told = useTold(id);
  const mine = useCollection(useListMeta(id)?.personalId ?? undefined);
  const isPrivate = useListMeta(mine?.id)?.visibility === 'private';
  const summary = useGroups().data?.find((one) => one.id === groupId)?.lists.find((one) => one.listId === id);
  // One thing at a time.
  const older = useStore((state) => { const { notes, ratings } = olderWordsOn(state); return notes + ratings; });
  if (told || older > 0 || !mine || !summary || summary.addedBy?.id === myId) return null;
  return (
    <View style={styles.told}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.toldText}>{linkedTo(mine.title)} {isPrivate ? OWN_PRIVATE : SHOWN}</Text>
      <View style={styles.toldButtons}>
        <TextButton label="All right" onPress={() => putAwayTold(id)} />
        <TextButton label="Change that" onPress={onMore} />
      </View>
    </View>
  );
}

/** Asked once, of whoever had written anything when nobody was to see it. Until then, and after a no, nobody does. */
function OlderWords() {
  const notes = useStore((state) => olderWordsOn(state).notes);
  const ratings = useStore((state) => olderWordsOn(state).ratings);
  if (notes + ratings === 0) return null;
  const answer = (share: boolean) => () => {
    haptic.tap();
    useStore.getState().answerOlderWords(share);
  };
  return (
    <View style={styles.told}>
      <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.olderHead}>{OLDER_HEAD}</Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.toldText}>{olderWords({ notes, ratings })}</Text>
      <View style={styles.answers}>
        <PencilButton label="Keep them private" onPress={answer(false)} style={styles.answer} />
        <PencilButton label="Let them see" onPress={answer(true)} style={styles.answer} />
      </View>
    </View>
  );
}

const NO_SCORES: number[] = [];
const NOBODY: { person: PersonCard; at: string }[] = [];

function Header({ list, dress, company, groupId, onMenu }: {
  list: ListState; dress: Dress; company: ReturnType<typeof usePeople>['company']; groupId: string; onMenu: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { large } = useWordSize();
  const back = useBack(groupPath(groupId));
  const { collection: { title, wording }, stats } = list;
  const group = useGroups().data?.find((one) => one.id === groupId)?.name;
  return (
    <View style={[styles.header, { backgroundColor: dress.ground, paddingTop: insets.top + 8 }]}>
      <MarkButton name="back" label="Back" onPress={back} colour={dress.ink} />
      <View style={styles.headWords}>
        <Text maxFontSizeMultiplier={1.5} numberOfLines={large ? undefined : 2} accessibilityRole="header" style={[dress.title, { color: dress.ink }]}>{title}</Text>
        <Text maxFontSizeMultiplier={1.5} style={[styles.headCount, { color: dress.ink }]}>{stats.done} of {stats.total} {wording.done}</Text>
      </View>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`About this list${group ? `, kept in ${group}` : ''}`}
        onPress={() => { haptic.tap(); onMenu(); }}
        style={({ pressed }) => [styles.headMenu, { opacity: pressed ? 0.6 : 1 }]}>
        {company ? <Faces company={company} size={30} /> : null}
        <Mark name="more" size={22} colour={dress.ink} />
      </Pressable>
    </View>
  );
}

/** The way to the list as it was drawn: a piece of it, on its own ground. */
function Design({ list, title, onPress }: { list: ListState; title: string; onPress: () => void }) {
  const { info } = getForm(list.collection.formId);
  const ink = info.statusBar === 'light' ? '#FBF1DC' : colors.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`See the full design, ${info.name}`} accessibilityHint="This list opens that way from then on"
      onPress={() => { haptic.tap(); onPress(); }}
      style={({ pressed }) => [styles.design, { backgroundColor: info.backdrop, opacity: pressed ? 0.88 : 1 }]}>
      <View style={styles.designArt}><Artwork listId={list.collection.id} title={title} width={124} height={92} /></View>
      <View style={styles.designWords}>
        <Text maxFontSizeMultiplier={1.5} style={[styles.designTitle, { color: ink }]}>See the full design</Text>
        <Text maxFontSizeMultiplier={1.5} style={[styles.designName, { color: ink }]}>{info.name}</Text>
      </View>
      <Mark name="on" size={22} colour={ink} />
    </Pressable>
  );
}

function AddOrFind({ text, onText, onAdd, already, writing }: { text: string; onText: (text: string) => void; onAdd: () => void; already: boolean; writing: boolean }) {
  const router = useRouter();
  const field = useRef<TextInputInstance>(null);
  useEffect(() => {
    if (!writing) return;
    // Once the page has come in: a keyboard coming up at the same time makes it jump.
    const timer = setTimeout(() => {
      field.current?.focus();
      router.setParams({ write: undefined });
    }, 350);
    return () => clearTimeout(timer);
  }, [writing, router]);
  const some = text.trim() !== '';
  return (
    <View style={styles.addRow}>
      <Mark name="plus" size={20} colour={SHEET.small} />
      <PencilField
        ref={field} value={text} onChangeText={onText} placeholder="Add something, or find it" placeholderTextColor={SHEET.small}
        accessibilityLabel="Add something to this list, or find it" returnKeyType="done" submitBehavior="submit" maxLength={200}
        onSubmitEditing={() => some && !already && onAdd()} style={styles.field}
      />
      {some ? (
        already ? <Text maxFontSizeMultiplier={PLAIN} style={styles.onIt}>On it already</Text> : (
          <Pressable accessibilityRole="button" accessibilityLabel={`Add ${text.trim()}`} onPress={onAdd} style={({ pressed }) => [styles.add, { opacity: pressed ? 0.7 : 1 }]}>
            <Text maxFontSizeMultiplier={1.4} style={styles.addText}>Add</Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
}

function StartAgain({ listId, allDone }: { listId: string; allDone: boolean }) {
  const [asking, setAsking] = useState(false);
  const start = () => {
    setAsking(false);
    haptic.thud();
    useStore.getState().startAgain(listId);
  };
  if (asking) {
    return (
      <View style={{ padding: space.lg }}>
        <ConfirmSlip tone="offer" question="Start it again?" consequence="Every tick comes off, for everyone in the group." confirmLabel="Start again" cancelLabel="Not yet" onCancel={() => setAsking(false)} onConfirm={start} />
      </View>
    );
  }
  return (
    <Pressable accessibilityRole="button" onPress={() => { haptic.tap(); if (allDone) start(); else setAsking(true); }} style={styles.more}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.moreText}>Start again with nothing ticked</Text>
    </Pressable>
  );
}

const Head = memo(function Head({ title, count: n }: { title: string; count: number }) {
  return (
    <View style={styles.head} accessible accessibilityRole="header" accessibilityLabel={`${title}, ${n}`}>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.headText}>{title}</Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.headText}>{n}</Text>
    </View>
  );
});

/** One thing: the box ticks it for everybody, its name opens it, and so does the number of comments. */
function Line({ item, tick, themselves, scores, comments, fresh, myId, people, now, names, onTick, onOpen }: {
  item: ItemView; tick: Ticked | null; themselves: { person: PersonCard; at: string }[]; scores: number[]; comments: number; fresh: boolean;
  myId: string; people: number; now: Date; names: string; listId: string;
  onTick: (item: ItemView) => void; onOpen: (item: ItemView) => void;
}) {
  const under = item.subtitle || item.group || '';
  const done = tick !== null;
  const own = useMemo(() => doneThemselves(themselves.map(({ person }) => person), myId), [themselves, myId]);
  const says = done ? tickedBy(tick, myId, now) : '';
  const face = useFace(done ? (tick.by ?? null) : (themselves[0]?.person ?? null));
  const score = scores.length ? scores.reduce((sum, one) => sum + one, 0) / scores.length : null;
  const talk = comments ? count(comments, 'comment') : 'no comments';
  return (
    <View style={[styles.line, fresh && { backgroundColor: SHEET.fresh }]}>
      <Pressable
        accessibilityRole="checkbox" aria-checked={done}
        accessibilityLabel={done ? `${item.title}, ${says}` : `${item.title}. ${tickFor(people)}`}
        onPress={() => onTick(item)} style={({ pressed }) => [styles.box, { opacity: pressed ? 0.5 : 1 }]}>
        <TickBox ticked={done} ink={SHEET.name} />
      </Pressable>
      <Pressable
        accessibilityRole="button" accessibilityLabel={[item.title, under, says, own, score !== null && between(formatScore(score), scores.length), talk].filter(Boolean).join('. ')} accessibilityHint="Opens it, with its comments"
        onPress={() => { haptic.tap(); onOpen(item); }} style={({ pressed }) => [styles.open, { opacity: pressed ? 0.6 : 1 }]}>
        <View style={styles.words}>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.name, { fontFamily: names }, names !== font.dmSerif.regular && styles.nameSans]}>{item.title}</Text>
          {done ? (
            <View style={styles.by}>
              {tick.by === undefined ? null : <Avatar id={face} size={20} />}
              <Text maxFontSizeMultiplier={PLAIN} style={styles.small}>{says}</Text>
            </View>
          ) : (
            <>
              {under ? <Text maxFontSizeMultiplier={PLAIN} style={styles.small}>{under}</Text> : null}
              {own ? (
                <View style={styles.by}>
                  <Avatar id={face} size={20} />
                  <Text maxFontSizeMultiplier={PLAIN} style={[styles.small, styles.own]}>{own}</Text>
                </View>
              ) : null}
            </>
          )}
        </View>
        {score === null ? null : <ScoreRing value={score} size="row" colour={SHEET.count} seed={item.title.length} />}
        <View style={styles.talk}>
          {comments ? (
            <>
              <Mark name="comment" size={19} colour={SHEET.count} weight={1.6} />
              <Text maxFontSizeMultiplier={1.4} style={styles.talkCount}>{comments}</Text>
            </>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  told: { paddingHorizontal: 20, paddingTop: space.md, paddingBottom: 2, borderBottomWidth: 1, borderBottomColor: SHEET.rule, backgroundColor: 'rgba(255,255,255,0.45)' },
  toldText: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: SHEET.name, maxWidth: 620 },
  olderHead: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: SHEET.name, marginBottom: 2 },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, maxWidth: 460, marginTop: space.md, marginBottom: space.md },
  answer: { flexGrow: 1, flexBasis: 140, paddingHorizontal: 6 },
  toldButtons: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 6, paddingRight: 10, paddingBottom: 12 },
  headWords: { flex: 1, minWidth: 0 },
  headCount: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, opacity: 0.92 },
  headMenu: { minHeight: 48, minWidth: minTouch, paddingLeft: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  design: { minHeight: 104, flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingLeft: 20, paddingRight: 14, overflow: 'hidden' },
  designArt: { width: 124, height: 92 },
  designWords: { flex: 1, gap: 1 },
  designTitle: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22 },
  designName: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, opacity: 0.9 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingLeft: 21, paddingRight: 14, borderBottomWidth: 1, borderBottomColor: SHEET.rule },
  field: { flex: 1, minWidth: 0, minHeight: minTouch, paddingHorizontal: 4, fontFamily: font.inter.regular, fontSize: 16, color: SHEET.name },
  add: { minHeight: minTouch, minWidth: 60, borderRadius: 9, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  addText: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.card },
  onIt: { fontFamily: font.inter.medium, fontSize: 13.5, lineHeight: 19, color: SHEET.small },
  offline: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: SHEET.small, paddingHorizontal: 20, paddingTop: space.md },
  two: { flex: 1, flexDirection: 'row' },
  between: { width: 1, backgroundColor: SHEET.rule },
  head: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 22, paddingBottom: 9 },
  headText: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: SHEET.head },
  says: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: SHEET.small, paddingHorizontal: 20, paddingVertical: space.md },
  more: { minHeight: 50, paddingLeft: SIDE, justifyContent: 'center', borderTopWidth: 1, borderTopColor: SHEET.rule },
  moreText: { alignSelf: 'flex-start', fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: SHEET.name, textDecorationLine: 'underline' },
  line: { minHeight: SIDE, flexDirection: 'row', borderTopWidth: 1, borderTopColor: SHEET.rule },
  box: { width: SIDE, alignItems: 'center', justifyContent: 'center' },
  open: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  words: { flex: 1, minWidth: 0, paddingVertical: 10, gap: 1 },
  name: { fontSize: 18.5, lineHeight: 24, color: SHEET.name },
  nameSans: { fontSize: 16.5, lineHeight: 23 },
  small: { flexShrink: 1, fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: SHEET.small },
  own: { fontFamily: font.inter.medium, color: SHEET.count },
  by: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  talk: { width: 56, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  talkCount: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 17, color: SHEET.count },
});

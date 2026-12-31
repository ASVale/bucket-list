import { Stack, useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { takesRecipe, type AlsoTicked, type ItemView } from '@/core';
import { getForm } from '@/forms/registry';
import { haptic } from '@/forms/shared/haptics';
import { useGroups } from '@/state/social';
import { canEditItem, useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { useItem } from '@/state/useList';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import { LiveView } from '../../a11y/Live';
import { PLAIN } from '../../a11y/textScale';
import { Avatar } from '../../avatars/Avatar';
import { Faces } from '../../home/Faces';
import { OnLetterboxd } from '../../letterboxd/OnLetterboxd';
import { PictureEntry } from '../../pictures/PictureEntry';
import { RecipeEntry } from '../../recipes/RecipeEntry';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { NoteField } from '../../sheets/NoteField';
import { ScoreMark } from '../../sheets/ScoreMark';
import { EDGE, Entry, INDENT, useCloseSheet } from '../../sheets/Sheet';
import { WentAgain } from '../../sheets/WentAgain';
import { goesWith, sentimentWords, specimenLines } from '../../sheets/words';
import { openOnList } from '../../shell/openOnList';
import { InkButton, PencilButton, TextButton } from '../../sketch/buttons';
import { PencilField } from '../../sketch/PencilField';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, minTouch, space } from '../../tokens';
import { Comments } from '../comments/Comments';
import { dressOf, facesOf, SHEET } from './dress';
import { useFace, usePeople } from './people';
import { Artwork, MarkButton, TickBox } from './pieces';
import { SayBox } from './SayBox';
import { alsoLine, takeOffLine, useGroupList } from './useGroupList';
import { capital, doneFor, doneThemselves, nameOf, onDay, sayTo, seenBy, tickedBy, tickFor } from './words';

/** How deep the picture at the head is, and about how deep one short comment is. */
const TOP = 172;
const ONE = 76;

/**
 * One thing on a group's list. Over the line is everybody's: who ticked it, and what
 * they have said. Under it is the person's own, which nobody else is shown.
 */
export function GroupThing({ list, item, groupId }: { list: ListState; item: ItemView; groupId: string }) {
  const { collection } = list;
  const insets = useSafeAreaInsets();
  const close = useCloseSheet(collection.id);
  const scroller = useRef<ScrollViewInstance>(null);
  const [commentsEnd, setCommentsEnd] = useState(0);
  const tall = useRef(0);
  const people = usePeople(groupId);
  const group = useGroups().data?.find((one) => one.id === groupId)?.name ?? 'the group';
  const dress = dressOf(collection.formId);
  const lettered = useFontsReady(facesOf(dress));
  const { info } = getForm(collection.formId);
  const target = { on: 'item' as const, groupId, listId: collection.id, itemId: item.id };
  const under = [item.subtitle, item.group].filter(Boolean).join(' · ');
  const facts = specimenLines(item.facts);

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* As far up as it goes from the start, so that the box at its foot is on the screen. */}
      {Platform.OS === 'web' ? null : <Stack.Screen options={{ sheetAllowedDetents: [0.95] }} />}
      <ScrollView
        ref={scroller} style={styles.fill} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
        onLayout={(event) => (tall.current = event.nativeEvent.layout.height)}
        contentContainerStyle={{ paddingBottom: space.xxl }}>
        <View style={[styles.top, { backgroundColor: info.backdrop }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open ${collection.title}`} onPress={() => { haptic.tap(); close(); }} style={styles.topArt}>
            <Artwork listId={collection.id} title={collection.title} width={168} height={126} />
          </Pressable>
          <MarkButton name="close" label="Close this card" onPress={close} style={styles.close} />
        </View>
        <View style={styles.column}>
          <View style={styles.pad}>
            <Text maxFontSizeMultiplier={1.6} accessibilityRole="header" style={[styles.title, { fontFamily: lettered ? dress.names : font.inter.bold }]}>{item.title}</Text>
            {under ? <Text maxFontSizeMultiplier={PLAIN} style={styles.under}>{under}</Text> : null}
            {facts.map(([label, value]) => <Text key={label} maxFontSizeMultiplier={PLAIN} style={styles.under}>{label}: {value}</Text>)}
            <Status list={list} item={item} groupId={groupId} />
          </View>
          {takesRecipe(collection, item) ? <RecipeEntry listId={collection.id} item={item} /> : null}
          <View style={styles.pad}>
            <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.head}>Comments</Text>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.who}>{people.company ? seenBy(people.others, group) : 'Everyone in the group can read these.'}</Text>
          </View>
          <View style={styles.comments} onLayout={(event) => setCommentsEnd(event.nativeEvent.layout.y + event.nativeEvent.layout.height)}>
            <Comments target={target} first="Nobody has said anything yet." />
          </View>
          <Mine list={list} item={item} />
          {canEditItem(collection.id, item.id) ? <Change list={list} item={item} people={people.count} onGone={close} /> : null}
        </View>
      </ScrollView>
      <View style={[styles.say, { paddingBottom: insets.bottom }]}>
        <View style={styles.sayIn}>
          <SayBox
            target={target} label={sayTo(people.others)}
            // Down to what was just written, once it is there.
            onSent={() => setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, TOP + commentsEnd + ONE - tall.current), animated: true }), 120)}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Whether it is done, by whom, and the press that does it for everybody. */
function Status({ list, item, groupId }: { list: ListState; item: ItemView; groupId: string }) {
  const listId = list.collection.id;
  const { progress, tickOf, tick, untick } = useGroupList(groupId, listId);
  const people = usePeople(groupId);
  const ticked = tickOf(item);
  const face = useFace(ticked?.by ?? null);
  const [asking, setAsking] = useState(false);
  const [also, setAlso] = useState<AlsoTicked | null>(null);
  const [now] = useState(() => new Date());
  const themselves = progress.data?.doneThemselves[item.id] ?? [];
  const mine = useItem(progress.data?.personalId ?? '', item.id);
  const by = ticked ? nameOf(ticked.by ?? null, people.myId) : '';

  return (
    <View style={styles.status}>
      {asking && ticked ? (
        <ConfirmSlip
          question="Take the tick off?" consequence={takeOffLine('it', by, ticked.at, now)} confirmLabel="Take it off" cancelLabel="Leave it"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            setAlso(null);
            untick(item.id);
          }}
        />
      ) : (
        <Pressable
          accessibilityRole="checkbox" aria-checked={ticked !== null}
          accessibilityLabel={ticked ? `${capital(tickedBy(ticked, people.myId, now))}. ${doneFor(people.count)}` : tickFor(people.count)}
          onPress={() => (ticked ? setAsking(true) : setAlso(tick(item.id)))}
          style={({ pressed }) => [styles.big, ticked ? styles.bigDone : styles.bigTodo, { opacity: pressed ? 0.75 : 1 }]}>
          <TickBox ticked={ticked !== null} size={30} />
          <View style={styles.fill}>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.bigText}>{ticked ? capital(tickedBy(ticked, people.myId, now)) : tickFor(people.count)}</Text>
            {ticked && people.count > 1 ? <Text maxFontSizeMultiplier={PLAIN} style={styles.bigUnder}>{doneFor(people.count)}</Text> : null}
          </View>
          {ticked ? <Avatar id={face} size={36} /> : people.company ? <Faces company={people.company} size={30} /> : null}
        </Pressable>
      )}
      {!ticked && themselves.length > 0 ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.themselves}>
          {doneThemselves(themselves.map(({ person }) => person), people.myId)}{themselves.length === 1 ? `, ${onDay(themselves[0].at, now)}` : ''}. It isn’t ticked for the group.
        </Text>
      ) : null}
      {also ? <LiveView says={alsoLine(also.title)}><View /></LiveView> : null}
      {mine ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${mine.list.collection.title}, your own list, ${mine.item.status === 'done' ? 'ticked' : 'not ticked'}. Open it there`}
          onPress={() => { haptic.tap(); openOnList(mine.list.collection.id, item.id); }}
          style={({ pressed }) => [styles.own, { opacity: pressed ? 0.6 : 1 }]}>
          <Artwork listId={mine.list.collection.id} title={mine.list.collection.title} width={50} height={38} />
          <Text maxFontSizeMultiplier={PLAIN} style={styles.ownText}>
            {also?.itemId === item.id ? alsoLine(also.title) : <>{mine.list.collection.title}<Text style={styles.ownQuiet}>, your own list</Text></>}
          </Text>
          <Text maxFontSizeMultiplier={1.5} style={[styles.ownState, mine.item.status === 'done' && { color: colors.tickGreen }]}>
            {also?.itemId === item.id ? 'See it' : mine.item.status === 'done' ? 'ticked' : 'not ticked'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The person's own: a rating, a note, a picture. On a card of its own, which says so. */
function Mine({ list, item }: { list: ListState; item: ItemView }) {
  const router = useRouter();
  const { collection } = list;
  const words = sentimentWords(collection.wording);
  const rate = () => router.push(`/list/${collection.id}/rate/${item.id}`);
  const done = item.status === 'done';
  return (
    <View style={styles.mine}>
      <View style={[styles.margin, { left: INDENT - 14 }]} />
      <View style={styles.mineHead}>
        <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.mineTitle}>Only for you</Text>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.mineWho}>Nobody in the group sees your rating, note or picture.</Text>
      </View>
      {done && collection.kind !== 'checklist' ? (
        <Entry label={item.score !== undefined && item.sentiment ? words[item.sentiment].label : 'Your rating'}>
          {item.score !== undefined && item.sentiment ? (
            <View style={styles.score}>
              <ScoreMark value={item.score} />
              <TextButton label="Rate again" onPress={rate} />
              <TextButton label="Clear" accessibilityLabel="Clear your rating" onPress={() => { useStore.getState().unrate(collection.id, item.id); haptic.warned(); }} />
            </View>
          ) : <PencilButton label="Rate it" accessibilityLabel={`Rate ${item.title}`} onPress={rate} style={{ alignSelf: 'flex-start' }} />}
        </Entry>
      ) : null}
      <OnLetterboxd list={list} itemId={item.id} />
      <Entry label="Your note"><NoteField listId={collection.id} item={item} /></Entry>
      <PictureEntry collection={collection} item={item} />
      {done && collection.kind !== 'checklist' ? <WentAgain list={list} item={item} /> : null}
    </View>
  );
}

/** What it is called and the line under it, changed for everybody; and taking it off the list. */
function Change({ list, item, people, onGone }: { list: ListState; item: ItemView; people: number; onGone: () => void }) {
  const listId = list.collection.id;
  const { large } = useWordSize();
  const [doing, setDoing] = useState<'edit' | 'remove' | null>(null);
  const [title, setTitle] = useState(item.title);
  const [line, setLine] = useState(item.subtitle ?? '');
  const all = people > 1 ? ' for everyone' : '';
  const button = (label: string, node: ReactNode) => <View key={label}>{node}</View>;
  if (doing === 'edit') {
    return (
      <View style={[styles.pad, styles.change]}>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.label}>What it’s called</Text>
        <PencilField value={title} onChangeText={setTitle} accessibilityLabel="What it’s called" maxLength={200} style={styles.input} />
        <Text maxFontSizeMultiplier={PLAIN} style={styles.label}>A line under it, if you like</Text>
        <PencilField value={line} onChangeText={setLine} accessibilityLabel="A line under it" maxLength={200} style={styles.input} />
        <View style={[styles.buttons, large && { flexDirection: 'column' }]}>
          <PencilButton label="Cancel" onPress={() => { setTitle(item.title); setLine(item.subtitle ?? ''); setDoing(null); }} style={styles.grow} />
          <InkButton
            label={`Save${all}`} style={styles.grow}
            onPress={() => {
              if (!title.trim()) return;
              const store = useStore.getState();
              store.renameItem(listId, item.id, title);
              store.setItemDetails(listId, item.id, { subtitle: line });
              setDoing(null);
            }}
          />
        </View>
      </View>
    );
  }
  if (doing === 'remove') {
    return (
      <View style={[styles.pad, styles.change]}>
        <ConfirmSlip
          question={`Remove ${item.title}${all}?`}
          consequence={`It goes from the group’s list, with its tick and its comments. ${goesWith(item) ?? ''} Lists of your own stay as they are.`.replace(/ {2,}/g, ' ')}
          confirmLabel="Remove" cancelLabel="Keep it" onCancel={() => setDoing(null)}
          onConfirm={() => {
            haptic.warned();
            onGone();
            useStore.getState().removeItem(listId, item.id);
          }}
        />
      </View>
    );
  }
  return (
    <View style={[styles.pad, styles.change, styles.quiet]}>
      {button('edit', <TextButton label="Change the wording" onPress={() => setDoing('edit')} />)}
      {button('remove', <TextButton label="Remove from this list" destructive onPress={() => setDoing('remove')} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  top: { height: TOP, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  topArt: { transform: [{ rotate: '-1.5deg' }] },
  close: { position: 'absolute', left: 14, top: 14, borderRadius: 22, backgroundColor: colors.card, boxShadow: '0px 2px 6px rgba(30,20,5,0.28)' },
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  pad: { paddingHorizontal: EDGE },
  title: { fontSize: 30, lineHeight: 36, color: SHEET.name, marginTop: space.lg },
  under: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: '#6A6158' },
  status: { marginTop: space.lg, gap: space.sm },
  big: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1.6, borderRadius: 9 },
  bigDone: { backgroundColor: '#E4EFDD', borderColor: colors.tickGreen },
  bigTodo: { backgroundColor: '#FFFFFF', borderColor: colors.ink },
  bigText: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  bigUnder: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: '#4B5A48' },
  themselves: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: SHEET.small },
  own: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 },
  ownText: { flex: 1, minWidth: 0, fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  ownQuiet: { fontFamily: font.inter.regular },
  ownState: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: colors.pencil },
  head: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: colors.ink, marginTop: space.lg },
  who: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginBottom: space.sm },
  comments: { paddingLeft: 12 },
  mine: { marginTop: space.xxl, marginHorizontal: 12, paddingBottom: space.xl, backgroundColor: '#FBF6EA', borderRadius: 4, borderWidth: 1, borderColor: colors.rule, overflow: 'hidden' },
  margin: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: colors.margin, opacity: 0.7 },
  mineHead: { paddingTop: space.lg, paddingLeft: INDENT, paddingRight: EDGE },
  mineTitle: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: colors.ink },
  mineWho: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  score: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.lg },
  change: { marginTop: space.xl },
  quiet: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  label: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: space.md, marginBottom: 6 },
  input: { minHeight: 50, borderWidth: 1.8, borderColor: colors.ink, borderRadius: 9, paddingHorizontal: 13, fontFamily: font.inter.regular, fontSize: 16, color: colors.ink, backgroundColor: '#FFFFFF' },
  buttons: { flexDirection: 'row', gap: space.md, marginTop: space.lg },
  grow: { flexGrow: 1, minHeight: Math.max(minTouch, 50) },
  say: { backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.rule },
  sayIn: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 14 },
});

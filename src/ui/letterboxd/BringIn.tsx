import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, type ScrollViewInstance, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createTracker, dateIn, nextUp, statsOf, toViews, type Collection } from '@/core';
import { SheetError, type ProblemWords } from '@/core/import';
import { exportProblem, filmsOf, mergeFilms, PARTS, readExport, type Leaf, type Library, type Part } from '@/core/letterboxd';
import { topicOf } from '@/core/rewards/topics';
import { haptic } from '@/forms/shared/haptics';
import { isRoomFor, useSaving } from '@/state/saving';
import { TEXT_LIMITS, useStore } from '@/state/store';
import { useList, useListMeta } from '@/state/useList';
import { useDraft } from '@/ui/newlist/draft';
import { WhoSeesLine } from '@/ui/newlist/WhoSeesLine';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';
import { DeskPaper } from '@/ui/launcher/DeskPaper';
import { useLayout } from '@/ui/layout';

import { takeBack } from '../import/bring';
import { chooseFiles, inSlices, openBlob, type Opened } from '../import/openFile';
import { Problem } from '../import/SheetStep';
import { useDropped } from '../import/useDropped';
import { DISMISS_ON_DRAG } from '../keyboard';
import { scrapText } from '../listsettings/scraps';
import { overBy } from '../newlist/NameStep';
import { Stage } from '../newlist/Stage';
import { DividerTabs } from '../newlist/StepTabs';
import { Chip } from '../sheets/Chip';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import type { ObjectLook } from '../styles/previewData';
import { isDarkWorld } from '../styles/World';
import { colors, space } from '../tokens';
import { bringFilms, type BroughtFilms } from './bringFilms';
import { FilmsCheck } from './FilmsCheck';
import { FilmsDone } from './FilmsDone';
import { Leaves, WayOut } from './Pieces';
import { bringFilmsLabel, sortFates } from './words';
import { LiveView } from '../a11y/Live';
import { BucketLoad } from '@/ui/brand/BucketLoad';

type Step = 'file' | 'check';
const STEPS: readonly Step[] = ['file', 'check'];
const LABELS: Record<Step, string> = { file: 'The file', check: 'Check' };
const TABS_HEIGHT = 46;

const NEW_LIST = { kind: 'queue', formId: 'end-credits', ranked: true, wording: { done: 'watched', todo: 'to watch', noun: 'film' } } as const;
const NEW_NAME = 'Films from Letterboxd';

/**
 * A member's films out of the file Letterboxd gives them, onto a films list they
 * have or a new one. `?to=<list>` settles which. Read on the device; nothing of
 * the file outlives the page but what is brought in.
 */
export function BringIn() {
  const { to: given } = useLocalSearchParams<{ to?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { size, width, height, landscape, gutter } = useLayout();
  const hydrated = useStore((state) => state.hydrated);
  const lists = useStore((state) => state.lists);
  const meta = useStore((state) => state.meta);
  const order = useStore((state) => state.order);

  const [chosen, setChosen] = useState<string | null>(null);
  const to = given ?? chosen ?? undefined;
  const [done, setDone] = useState<{ brought: BroughtFilms; title: string } | null>(null);
  // Once a list is made, that is the one on show.
  const target = useList(done?.brought.listId ?? to);
  const fixed = useListMeta(to)?.fixed ?? false;
  const [name, setName] = useState(NEW_NAME);
  const big = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;
  const [needsName, setNeedsName] = useState(false);
  const [leaves, setLeaves] = useState<Leaf[] | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const [step, setStep] = useState<Step>('file');
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<ProblemWords | null>(null);
  const scroller = useRef<ScrollViewInstance>(null);

  /** The films lists they have, to choose between when the page was not opened from one. */
  const filmLists = useMemo(
    () => (given ? [] : order.flatMap((id) => (lists[id] && !meta[id]?.archived && !meta[id]?.fixed && topicOf(lists[id]) === 'film' ? [lists[id]] : []))),
    [given, order, lists, meta],
  );

  // ---- getting the file ----

  const turn = useRef(0);
  useEffect(() => () => void turn.current++, []);
  const read = useCallback(async (open: () => Promise<Opened[] | null>, before: readonly Leaf[]) => {
    const mine = ++turn.current;
    const stopped = () => turn.current !== mine;
    Keyboard.dismiss();
    setProblem(null);
    setReading(true);
    try {
      const files = await open();
      const found = files && files.length > 0 && !stopped() ? await inSlices(readExport(files), stopped) : null;
      if (found && !stopped()) {
        haptic.thud();
        const again = new Set(found.map(({ part, name: called }) => part ?? called));
        setLeaves([...before.filter((leaf) => !again.has(leaf.part ?? leaf.name)), ...found]);
        setStep('file');
      }
    } catch (error) {
      if (stopped()) return;
      haptic.warned();
      // Only ever the kind of problem: nothing from the file is written down.
      setProblem(exportProblem(error instanceof SheetError ? error.problem : 'damaged'));
    }
    if (!stopped()) setReading(false);
  }, []);
  const over = useDropped((_, all) => {
    if (done || (to && fixed)) return;
    void read(async () => {
      const files: Opened[] = [];
      for (const file of all) files.push(await openBlob(file));
      return files;
    }, leaves ?? []);
  });

  const unsure = leaves?.find(({ part }) => part === null);
  useEffect(() => {
    if (!leaves || leaves.some(({ part }) => part === null)) return;
    let stopped = false;
    void inSlices(filmsOf(leaves, dateIn(new Date())), () => stopped).then((made) => {
      if (made && !stopped) setLibrary(made);
    });
    return () => {
      stopped = true;
      setLibrary(null);
    };
  }, [leaves]);

  // ---- what it comes to ----

  const title = target?.collection.title ?? name.trim();
  const collection = useMemo<Collection>(
    () => target?.collection ?? { id: 'letterboxd', title: title || NEW_NAME, items: [], ...NEW_LIST, wording: { ...NEW_LIST.wording } },
    [target?.collection, title],
  );
  const tracker = target?.tracker;
  const slowLibrary = useDeferredValue(library);
  const slowCollection = useDeferredValue(collection);
  const merged = useMemo(() => {
    let count = 0;
    const base = tracker ?? createTracker(slowCollection);
    return mergeFilms(slowCollection, base, done ? [] : (slowLibrary?.films ?? []), { makeId: () => `l${count++}`, whole: true });
  }, [slowCollection, tracker, slowLibrary, done]);
  const views = useMemo(() => toViews(merged.collection, merged.tracker), [merged]);
  const byId = useMemo(() => new Map(views.map((view) => [view.id, view])), [views]);
  const sorted = useMemo(() => sortFates(merged.fates), [merged.fates]);
  const look = useMemo<ObjectLook>(
    () => ({ collection, next: nextUp(views), done: views.filter((item) => item.status === 'done'), stats: views.length > 0 ? statsOf(views) : null }),
    [collection, views],
  );
  /** What is on show is what would go in. */
  const ready = Boolean(library && library === slowLibrary && collection === slowCollection && hydrated);
  const left = useSaving((state) => state.left);
  const fits = useMemo(() => isRoomFor([merged.collection, merged.tracker], left), [merged, left]);
  const something = sorted.fresh.length + sorted.changed.length > 0;
  const { wording } = collection;

  // ---- going on ----

  const goTo = (next: Step) => {
    if (next === 'check') {
      if (!leaves || unsure) return haptic.warned();
      if (!to && (!title || overBy(title) > 0)) {
        haptic.warned();
        setNeedsName(true);
        return;
      }
    }
    Keyboard.dismiss();
    setStep(next);
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace(given ? (`/list/${given}` as never) : '/');
  };
  /** Pressed twice before the page has changed, it is still done once. */
  const made = useRef(false);
  const make = () => {
    if (!ready || !library || made.current) return;
    if (!something || !fits) return haptic.warned();
    const brought = bringFilms(to ? { listId: to } : { list: { title, ...NEW_LIST }, sees: useDraft.getState().visibility }, library.films);
    if (!brought) return;
    made.current = true;
    haptic.slam();
    setDone({ brought, title });
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const open = () => {
    if (!done) return;
    const href = `/list/${done.brought.listId}` as never;
    if (given) router.dismissTo(href);
    else {
      if (router.canDismiss()) router.dismissAll();
      router.push(href);
    }
  };

  // ---- layout ----

  const phone = size === 'compact';
  const beside = !phone && landscape;
  const above = !phone && !landscape;
  const top = insets.top + 54;
  const bodyWidth = beside ? Math.min(580, Math.round(width * 0.48)) : width;
  const deskWidth = width - (beside ? bodyWidth : 0);
  const objectBeside = above && size === 'regular';
  const cardWidth = objectBeside ? Math.round(width * 0.62) : bodyWidth;
  const pad = phone ? gutter : 28;
  const inner = cardWidth - pad * 2;
  const bandHeight = beside ? Math.min(210, Math.round(height * 0.25)) : phone ? top + 76 : 0;
  const deskHeight = Math.round(height * 0.38);
  const onDark = isDarkWorld(collection.formId);
  const missing = leaves ? PARTS.filter((part) => !leaves.some((leaf) => leaf.part === part)).length : 0;

  const settle = (part: Part) => setLeaves((now) => now && now.map((leaf) => (leaf === unsure ? { ...leaf, part } : leaf)));

  const footer = done || (to && (fixed || !target)) || !leaves ? null : (
    <View style={[styles.footer, { paddingHorizontal: pad, paddingBottom: insets.bottom + space.md }]}>
      {step === 'file' || to ? null : <WhoSeesLine />}
      <InkButton
        label={step === 'file' ? 'Next' : !hydrated ? 'Fetching your lists…' : !ready ? 'Working it out…' : !fits ? 'Too much to keep here' : bringFilmsLabel(sorted)}
        onPress={() => (step === 'file' ? goTo('check') : make())}
      />
    </View>
  );

  const page = done ? (
    <FilmsDone
      brought={done.brought}
      title={done.title}
      wording={wording}
      onOpen={open}
      onTakeBack={() => {
        takeBack(done.brought);
        made.current = false;
        haptic.thud();
        setDone(null);
      }}
    />
  ) : to && !target ? (
    hydrated ? <Text style={styles.lead}>That list is not here any more.</Text> : <BucketLoad label="Fetching the list" height={260} />
  ) : to && fixed ? (
    <ConfirmSlip
      tone="offer"
      question="Make it your own first?"
      consequence={`“${collection.title}” is a fixed set, the same for everybody who keeps it. Made your own, you can change anything on it, and what you have ${wording.done} stays as it is.`}
      confirmLabel="Make it my own"
      cancelLabel="Leave it be"
      onConfirm={() => useStore.getState().makeOwn(to)}
      onCancel={leave}
    />
  ) : !leaves ? (
    <View>
      <Text style={styles.lead}>
        Your diary, ratings, reviews and watchlist, all at once, out of the file Letterboxd gives you. You will see what comes of it before anything changes.
      </Text>
      {phone ? <View style={styles.way}><WayOut width={inner} /></View> : null}
      {problem ? <Problem problem={problem} /> : null}
      <InkButton
        label={reading ? 'Reading it…' : 'Choose the zip'}
        accessibilityLabel={reading ? 'Reading the file' : 'Choose the zip Letterboxd gave you'}
        onPress={() => (reading ? undefined : void read(chooseFiles, []))}
      />
      <Text style={styles.under}>
        {Platform.OS === 'web' && !phone ? 'Or drop it anywhere on this page. ' : ''}If it has been opened into a folder, choose the files inside instead: as many of the five as you have.
      </Text>
      <Text style={styles.private}>
        It is read here, on this device, and forgotten when you leave this page. Nothing is sent to Letterboxd or to anybody else, and you are never asked for your password.
      </Text>
    </View>
  ) : step === 'file' ? (
    <View>
      {phone ? <Leaves leaves={leaves} width={inner} /> : null}
      {problem ? <View style={styles.after}><Problem problem={problem} /></View> : null}
      {unsure ? (
        <View style={phone ? styles.after : undefined}>
          <Text style={styles.heading} accessibilityRole="header">Which one is “{unsure.name}”?</Text>
          <Text style={scrapText.quiet}>Letterboxd writes both the same way, and the name does not say.</Text>
          <View style={styles.chips}>
            <Chip label="Films I have watched" on={false} onPress={() => settle('watched')} />
            <Chip label="My watchlist" on={false} onPress={() => settle('watchlist')} />
          </View>
        </View>
      ) : null}
      {missing > 0 && !unsure ? (
        <Text style={[scrapText.body, phone && styles.after]}>
          {missing === PARTS.length - 1 ? 'One file of the five.' : `${PARTS.length - missing} files of the five.`} The others are not needed, but the diary has the dates and the ratings have the stars.
        </Text>
      ) : null}
      <View style={styles.links}>
        {missing > 0 ? <TextButton label={reading ? 'Reading it…' : 'Add another file'} onPress={() => void read(chooseFiles, leaves)} /> : null}
        <TextButton label="Start again with a different one" onPress={() => { setLeaves(null); setProblem(null); }} style={{ flexShrink: 1, maxWidth: '100%' }} />
      </View>

      {given ? null : (
        <>
          <Text style={styles.heading} accessibilityRole="header">Where do they go?</Text>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Where do they go?">
            <Chip label="On a new list" on={!to} onPress={() => setChosen(null)} />
            {filmLists.map(({ id, title: called }) => <Chip key={id} label={called} on={to === id} onPress={() => setChosen(id)} />)}
          </View>
        </>
      )}
      {to ? (
        <Text style={scrapText.quiet}>
          Films already on “{collection.title}” are found by title and year, and brought up to date. None is added twice, and nothing you have ticked is un-ticked.
        </Text>
      ) : (
        <>
          <PencilField
            value={name}
            onChangeText={setName}
            placeholder="Name your list"
            multiline={big}
            numberOfLines={big ? 2 : 1}
            submitBehavior="blurAndSubmit"
            placeholderTextColor={colors.faint}
            accessibilityLabel="Name of the list"
            maxFontSizeMultiplier={PLAIN}
            style={[styles.input, (overBy(title) > 0 || (needsName && !title)) && { borderBottomColor: colors.margin }]}
          />
          <LiveView arrives={false} style={styles.underName}>
            {overBy(title) > 0 ? (
              <Text style={scrapText.problem}>{TEXT_LIMITS.listTitle} letters is the most that fits. Take {overBy(title)} off.</Text>
            ) : needsName && !title ? (
              <Text style={scrapText.problem}>It needs a name first. You can change it later.</Text>
            ) : (
              <Text style={scrapText.quiet}>It will look like cinema tickets. You can change that in its settings.</Text>
            )}
          </LiveView>
        </>
      )}
    </View>
  ) : slowLibrary ? (
    <>
      {fits ? null : (
        <Problem
          problem={{
            title: 'There is no room for that on this device',
            advice: 'Nothing has been brought in, and what you have is as it was. Make some room on the device and come back. Or leave the reviews out, which take the most: start again, open the zip into a folder, and choose the files inside without reviews.csv.',
          }}
        />
      )}
      <FilmsCheck library={slowLibrary} fates={merged.fates} sorted={sorted} views={byId} wording={wording} />
    </>
  ) : (
    <BucketLoad label="Working it out" height={260} />
  );

  const heading = done ? null : step === 'check' ? 'Here is what comes of it' : leaves ? 'What was in it' : 'Bring in from Letterboxd';

  const card = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, width: cardWidth }}>
      {done ? <View style={styles.noTabs} /> : <DividerTabs steps={STEPS} labels={LABELS} step={step} onGo={goTo} />}
      <View style={styles.card}>
        <ScrollView
          ref={scroller}
          style={styles.fill}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={DISMISS_ON_DRAG}
          contentContainerStyle={{ paddingHorizontal: pad, paddingTop: space.xl, paddingBottom: space.xxl + (footer ? 0 : insets.bottom) }}>
          {heading ? <Text style={styles.title} accessibilityRole="header">{heading}</Text> : null}
          <Animated.View key={done ? 'done' : `${step}${leaves ? 1 : 0}`} entering={reduced ? undefined : FadeIn.duration(200)}>
            {page}
          </Animated.View>
        </ScrollView>
        {footer}
      </View>
    </KeyboardAvoidingView>
  );

  const desk = (
    <View style={{ width: deskWidth, height: beside ? height : deskHeight }}>
      <DeskPaper />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingTop: insets.top + 66, paddingBottom: insets.bottom + 24, paddingHorizontal: 28 }}>
        {leaves ? <Leaves leaves={leaves} width={deskWidth - 56} /> : <WayOut width={deskWidth - 56} />}
      </ScrollView>
    </View>
  );
  const stage = (stageWidth: number, stageHeight: number, from: number, foot: number) => (
    <Stage look={look} formId={collection.formId} width={stageWidth} height={stageHeight} top={from} foot={foot} />
  );

  return (
    <View style={styles.screen}>
      <StatusBar style={phone && onDark ? 'light' : 'dark'} />
      {beside ? (
        <View style={styles.spread}>
          {desk}
          <View style={styles.gutterShade} />
          <View style={styles.fill}>
            {stage(bodyWidth, bandHeight + TABS_HEIGHT, insets.top, TABS_HEIGHT)}
            <View style={styles.lap}>{card}</View>
          </View>
        </View>
      ) : above ? (
        <>
          {desk}
          <View style={[styles.spread, styles.lower]}>
            <View style={[styles.standing, { width: cardWidth }]}>{card}</View>
            {objectBeside ? stage(width - cardWidth, height - deskHeight, 0, 0) : null}
          </View>
        </>
      ) : (
        <>
          {stage(width, bandHeight + TABS_HEIGHT, top - 8, TABS_HEIGHT)}
          <View style={styles.lap}>{card}</View>
        </>
      )}
      {done ? null : (
        <View style={[styles.close, { top: insets.top + 6, left: phone ? gutter - 6 : 20 }]}>
          <View style={styles.closePaper} />
          <PencilButton label="Close" accessibilityLabel="Close without bringing anything in" onPress={leave} style={styles.closeButton} />
        </View>
      )}
      {over && !done ? (
        <View pointerEvents="none" style={styles.over} aria-hidden>
          <Text style={styles.overText}>Let go, and it will be read</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, overflow: 'hidden' },
  fill: { flex: 1 },
  spread: { flex: 1, flexDirection: 'row' },
  lower: { boxShadow: '0px -2px 12px rgba(30,20,6,0.3)' },
  gutterShade: { width: 1, zIndex: 3, backgroundColor: 'rgba(40,28,10,0.35)', boxShadow: '0px 0px 14px 3px rgba(30,20,6,0.4)' },
  lap: { flex: 1, marginTop: -TABS_HEIGHT },
  standing: { paddingTop: space.md },
  noTabs: { height: TABS_HEIGHT },
  card: { flex: 1, backgroundColor: colors.card, boxShadow: '0px -3px 12px rgba(40,28,10,0.16)' },
  title: { fontFamily: font.inter.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: colors.ink, marginBottom: space.md },
  lead: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: colors.ink, marginBottom: space.lg },
  way: { marginBottom: space.lg },
  after: { marginTop: space.lg },
  under: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: space.md },
  private: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 19, color: colors.pencil, marginTop: space.lg, paddingTop: space.lg, borderTopWidth: 1, borderTopColor: colors.rule },
  heading: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink, marginTop: space.lg, marginBottom: space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, marginTop: space.sm },
  input: { minHeight: 52, padding: 0, marginTop: space.sm, fontFamily: font.inter.bold, fontSize: 22, letterSpacing: -0.5, color: colors.ink, borderBottomWidth: 2, borderBottomColor: colors.ink },
  underName: { minHeight: 44, justifyContent: 'center' },
  footer: { paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.rule, backgroundColor: colors.card },
  close: { position: 'absolute', zIndex: 5 },
  closePaper: { ...StyleSheet.absoluteFill, margin: 3, backgroundColor: colors.card },
  closeButton: { minHeight: 44, paddingVertical: space.sm, paddingHorizontal: space.md },
  over: { ...StyleSheet.absoluteFill, zIndex: 8, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 60, borderWidth: 4, borderColor: colors.highlighter },
  overText: { fontFamily: font.caveat.bold, fontSize: 28, color: colors.ink, backgroundColor: colors.highlighter, paddingHorizontal: space.xl, paddingVertical: space.sm },
});

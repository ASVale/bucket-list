import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createTracker, nextUp, statsOf, toViews, type Collection, type FormId, type ItemView } from '@/core';
import { admit, type Reading } from '@/core/import';
import { topicOf } from '@/core/rewards/topics';
import { haptic } from '@/forms/shared/haptics';
import { isRoomFor, useSaving } from '@/state/saving';
import { useStore } from '@/state/store';
import { useList, useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';
import { DeskPaper } from '@/ui/launcher/DeskPaper';
import { useLayout } from '@/ui/layout';

import { DISMISS_ON_DRAG } from '../keyboard';
import { useDraft } from '../newlist/draft';
import { overBy } from '../newlist/NameStep';
import { Stage } from '../newlist/Stage';
import { WhoSeesLine } from '../newlist/WhoSeesLine';
import { DividerTabs } from '../newlist/StepTabs';
import { styleReason } from '../newlist/topics';
import { ConfirmSlip } from '../sheets/ConfirmSlip';
import { InkButton, PencilButton } from '../sketch/buttons';
import { orderStyles } from '../styles/info';
import { lookOf, type ObjectLook } from '../styles/previewData';
import { StylePreview } from '../styles/StylePreview';
import { useStyleGate } from '../styles/useStyleGate';
import { isDarkWorld } from '../styles/World';
import { colors, space } from '../tokens';
import { bring, takeBack, type Brought } from './bring';
import { CheckStep } from './CheckStep';
import { ColumnsStep } from './ColumnsStep';
import { BlankLedger, Ledger, SheetTabs } from './Ledger';
import { ListStep } from './ListStep';
import { chooseFile, openBlob, readFrom, type Opened } from './openFile';
import { GetSheet, Problem, SheetFound } from './SheetStep';
import { settleImport, useSheet, type ImportStep } from './sheetStore';
import { Summary } from './Summary';
import { useDropped } from './useDropped';
import { useReading } from './useReading';
import { bringLabel } from './words';
import { useModal } from '../a11y/useModal';
import { BucketLoad } from '@/ui/brand/BucketLoad';

const LABELS: Record<ImportStep, string> = { sheet: 'Sheet', columns: 'Columns', check: 'Check', list: 'List' };
const HEADINGS: Record<ImportStep, string> = {
  sheet: 'Bring in a spreadsheet',
  columns: 'What is in each column?',
  check: 'Here is what comes of it',
  list: 'Now, the list itself',
};
const NEW_STEPS: readonly ImportStep[] = ['sheet', 'columns', 'check', 'list'];
const ADD_STEPS: readonly ImportStep[] = ['sheet', 'columns', 'check'];

const TABS_HEIGHT = 46;
/** Things handed to a full-size form in the style preview: plenty to fill one. */
const IN_PREVIEW = 30;
const NONE: readonly string[] = [];

/**
 * A list out of a spreadsheet. The sheet lies on one side and the list it makes
 * takes shape on the other; nothing is made until it has all been seen.
 * `?to=<list>` adds to a list that exists. `?from=new` carries on with the one
 * half made on the new-list page.
 */
export function ImportSheet() {
  const { to, from } = useLocalSearchParams<{ to?: string; from?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { size, width, height, landscape, gutter } = useLayout();
  const target = useList(to);
  const fixed = useListMeta(to)?.fixed ?? false;
  const hydrated = useStore((state) => state.hydrated);

  const state = useSheet();
  const { source, plan, choices, first, column } = state;
  const sheet = source?.book.sheets[state.at] ?? null;
  const steps = to ? ADD_STEPS : NEW_STEPS;
  const step = source ? state.step : 'sheet';

  const [reading, setReading] = useState(false);
  const [needsName, setNeedsName] = useState(false);
  const [preview, setPreview] = useState<FormId | null>(null);
  const modal = useModal(() => setPreview(null), { open: preview !== null });
  const [done, setDone] = useState<{ brought: Brought; reading: Reading; title: string } | null>(null);

  useEffect(() => {
    if (from === 'new') {
      const { title, topicId, kind, ranked, wording, formId, items } = useDraft.getState();
      useSheet.getState().carryOn({ title, topicId, kind, ranked, wording, formId }, items);
    }
    // Nothing of the file outlives the page.
    return () => useSheet.getState().clear();
  }, [from]);

  // ---- getting the sheet ----

  const turn = useRef(0);
  useEffect(() => () => void turn.current++, []);
  const read = useCallback(async (open: () => Promise<Opened | string | null>) => {
    const mine = ++turn.current;
    const stopped = () => turn.current !== mine;
    Keyboard.dismiss();
    useSheet.getState().refuse(null);
    setReading(true);
    const outcome = await readFrom(open, stopped);
    if (stopped()) return;
    setReading(false);
    if (!outcome) return;
    if (outcome.ok) {
      haptic.thud();
      useSheet.getState().take(outcome.source);
    } else {
      haptic.warned();
      useSheet.getState().refuse(outcome.problem);
    }
  }, []);
  const over = useDropped((file) => {
    if (!done && !(to && fixed)) {
      useSheet.getState().putBack();
      void read(() => openBlob(file));
    }
  });

  // ---- what it comes to ----

  const settled = useMemo(() => settleImport(choices, sheet, plan), [choices, sheet, plan]);
  const { title, kind, ranked, formId } = settled;
  const { done: doneWord, todo, noun } = target?.collection.wording ?? settled.wording;
  const targetItems = target?.items;
  const existing = useMemo(
    () => (targetItems ?? first).map((item) => item.title),
    [targetItems, first],
  );
  const { reading: rows, fresh } = useReading({ sheet, plan, doneWord, existing: done ? NONE : existing });
  const slowRows = useDeferredValue(rows);
  const left = useSaving((saving) => saving.left);
  const fits = useMemo(
    () => !slowRows || isRoomFor([target?.collection, target?.tracker, first, slowRows.rows], left),
    [slowRows, target?.collection, target?.tracker, first, left],
  );

  const collection = useMemo<Collection>(
    () =>
      target?.collection ?? {
        id: 'sheet', title: title || 'Your list', kind, formId, ranked, wording: { done: doneWord, todo, noun }, items: first,
      },
    [target?.collection, title, kind, formId, ranked, doneWord, todo, noun, first],
  );
  const targetTracker = target?.tracker;
  const added = Boolean(done && to);
  const views = useMemo(() => {
    const base = targetTracker ?? createTracker(collection);
    // Once they are on a list that was there before, they are in its own tracker.
    const arriving = (added ? [] : (slowRows?.rows ?? [])).map((row) => ({ ...row, item: { ...row.item, id: `r${row.row}` } }));
    return toViews(collection, admit(collection, base, arriving));
  }, [collection, targetTracker, slowRows, added]);
  const arrivals = useMemo(() => {
    const ids = new Set(slowRows?.rows.map((row) => `r${row.row}`));
    return views.filter((view) => ids.has(view.id));
  }, [views, slowRows]);
  const stageLook = useMemo<ObjectLook>(
    () => ({
      collection, next: nextUp(views), done: views.filter((item) => item.status === 'done'),
      stats: views.length > 0 ? statsOf(views) : null,
    }),
    [collection, views],
  );
  const previewLook = useMemo(() => lookOf(collection, someOf(views)), [collection, views]);
  // Afterwards the sheet goes on showing what was left behind, as it was then.
  const marks = done?.reading ?? rows;
  const skipped = useMemo(() => new Set(marks?.skipped.map(({ row }) => row)), [marks]);
  const troubled = useMemo(() => new Set(marks?.troubles.map(({ row }) => row)), [marks]);

  // ---- going from step to step ----

  const scroller = useRef<ScrollViewInstance>(null);
  /** How far down the scroller the step begins, below its heading. */
  const pageTop = useRef(0);
  const goTo = (next: ImportStep) => {
    Keyboard.dismiss();
    state.goTo(next);
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const hasName = plan?.columns.some((one) => one.target === 'title') ?? false;
  const mayGo = (next: ImportStep) => {
    if (!source || (steps.indexOf(next) > steps.indexOf('columns') && !hasName)) {
      haptic.warned();
      if (source) goTo('columns');
      return false;
    }
    return true;
  };
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace(to ? (`/list/${to}` as never) : '/');
  };

  /** Pressed twice before the page has changed, it is still made once. */
  const made = useRef(false);
  const make = () => {
    // The rows on show must be the ones that go in, and saved lists must have loaded.
    if (!rows || !fresh || !hydrated || made.current) return;
    if (rows.rows.length === 0 || !fits) {
      haptic.warned();
      return;
    }
    if (!to && (!title || overBy(title) > 0)) {
      haptic.warned();
      setNeedsName(true);
      scroller.current?.scrollTo({ y: 0, animated: !reduced });
      return;
    }
    Keyboard.dismiss();
    const brought = bring(
      to
        ? { listId: to }
        : { list: { title, kind, formId, ranked, wording: { done: doneWord, todo, noun }, items: first.map((item) => item.title) }, sees: useDraft.getState().visibility },
      rows.rows,
    );
    if (!brought) return;
    made.current = true;
    haptic.slam();
    setDone({ brought, reading: rows, title: target?.collection.title ?? title });
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const open = () => {
    if (!done) return;
    if (from === 'new') useDraft.getState().clear();
    const href = `/list/${done.brought.listId}`;
    if (to) router.dismissTo(href as never);
    else {
      if (router.canDismiss()) router.dismissAll();
      router.push(href as never);
    }
  };

  const gate = useStyleGate((id) => {
    state.choose({ formId: id });
    setPreview(null);
  });

  // ---- layout ----

  const phone = size === 'compact';
  const beside = !phone && landscape;
  const above = !phone && !landscape;
  const top = insets.top + 54;
  const bodyWidth = beside ? Math.min(580, Math.round(width * 0.48)) : width;
  const sheetWidth = width - (beside ? bodyWidth : 0);
  const sheetHeight = beside ? height : Math.round(height * 0.38);
  // Standing up, the object stands beside the card where there is room for both.
  const objectBeside = above && size === 'regular';
  const cardWidth = objectBeside ? Math.round(width * 0.62) : bodyWidth;
  const pad = phone ? gutter : 28;
  const inner = cardWidth - pad * 2;
  const bandHeight = beside ? Math.min(210, Math.round(height * 0.25)) : phone ? top + 76 : 0;
  const onDark = isDarkWorld(collection.formId);
  const count = rows?.rows.length ?? 0;
  const at = steps.indexOf(step);
  const last = at === steps.length - 1;

  const footer = done || (to && fixed) ? null : source ? (
    <View style={[styles.footer, { paddingHorizontal: pad, paddingBottom: insets.bottom + space.md }]}>
      {last && !to ? <WhoSeesLine /> : null}
      <InkButton
        label={!last ? 'Next' : !hydrated ? 'Fetching your lists…' : !fresh ? 'Working it out…' : count === 0 ? 'Nothing to bring in' : !fits ? 'No room for it' : to ? bringLabel(count, noun) : 'Make my list'}
        accessibilityLabel={last && !to && fresh && fits && count > 0 ? `Make my list, with ${bringLabel(count, noun).replace(/^Bring in /, '')}` : undefined}
        onPress={() => (last ? make() : mayGo(steps[at + 1]) ? goTo(steps[at + 1]) : undefined)}
      />
    </View>
  ) : null;

  const page = done ? (
    <Summary
      brought={done.brought}
      reading={done.reading}
      wording={{ done: doneWord, todo, noun }}
      title={done.title}
      onOpen={open}
      onTakeBack={() => {
        takeBack(done.brought);
        made.current = false;
        haptic.thud();
        setDone(null);
      }}
    />
  ) : to && !target ? (
    hydrated ? <Text style={styles.plain}>That list is not here any more.</Text> : <BucketLoad label="Fetching the list" height={260} />
  ) : to && fixed ? (
    <ConfirmSlip
      tone="offer"
      question="Make it your own first?"
      consequence={`“${target?.collection.title}” is a fixed set, the same for everybody who keeps it. Made your own, you can change anything on it, and what you have ${doneWord} stays as it is.`}
      confirmLabel="Make it my own"
      cancelLabel="Leave it be"
      onConfirm={() => useStore.getState().makeOwn(to)}
      onCancel={leave}
    />
  ) : !source || !sheet || !plan ? (
    <GetSheet
      width={inner}
      drawn={phone}
      over={over}
      reading={reading}
      onChoose={() => void read(chooseFile)}
      onPaste={(text) => void read(async () => text)}
      onLetterboxd={!target || topicOf(target.collection) === 'film' ? () => router.replace((to ? `/letterboxd?to=${to}` : '/letterboxd') as never) : undefined}
    />
  ) : step === 'sheet' ? (
    <SheetFound source={source} width={inner} drawn={phone} onAnother={state.putBack} />
  ) : step === 'columns' ? (
    <ColumnsStep
      sheet={sheet}
      plan={plan}
      onShow={(y) => scroller.current?.scrollTo({ y: Math.max(0, pageTop.current + y - space.md), animated: !reduced })}
    />
  ) : step === 'check' ? (
    slowRows ? <CheckStep reading={slowRows} items={arrivals} wording={{ done: doneWord, todo, noun }} /> : <BucketLoad label="Working it out" height={260} />
  ) : (
    <ListStep
      settled={settled}
      look={previewLook}
      width={inner}
      needsName={needsName}
      onStyle={(id) => (phone ? setPreview(id) : gate.use(id))}
    />
  );

  const heading = done
    ? null
    : to && target
      ? step === 'sheet' && !source ? `Add to ${target.collection.title}` : HEADINGS[step]
      : HEADINGS[step];

  const card = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, width: cardWidth }}>
      {done ? <View style={styles.noTabs} /> : (
        <DividerTabs steps={steps} labels={LABELS} step={step} onGo={(next) => (next === 'sheet' || mayGo(next) ? goTo(next) : undefined)} />
      )}
      <View style={styles.card}>
        <ScrollView
          ref={scroller}
          style={styles.fill}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={DISMISS_ON_DRAG}
          contentContainerStyle={{ paddingHorizontal: pad, paddingTop: space.xl, paddingBottom: space.xxl + (footer ? 0 : insets.bottom) }}>
          {heading ? <Text style={styles.heading} accessibilityRole="header">{heading}</Text> : null}
          {source && last && !done && !fits ? (
            <Problem
              problem={{
                title: 'There is no room for that on this device',
                advice: 'Nothing has been brought in, and what you have is as it was. Make some room on the device, or bring in a shorter sheet.',
              }}
            />
          ) : null}
          <Animated.View
            key={done ? 'done' : `${step}${source ? 1 : 0}`}
            onLayout={({ nativeEvent: { layout } }) => (pageTop.current = layout.y)}
            entering={reduced ? undefined : FadeIn.duration(200)}>
            {page}
          </Animated.View>
        </ScrollView>
        {footer}
      </View>
    </KeyboardAvoidingView>
  );

  const paperWidth = sheetWidth - 56;
  const paperTop = insets.top + 66;
  const paperHeight = sheetHeight - paperTop - (beside ? 64 + insets.bottom : 52);
  const desk = (
    <View style={{ width: sheetWidth, height: sheetHeight }}>
      <DeskPaper />
      <View style={{ paddingTop: paperTop, paddingHorizontal: 28 }}>
        {source && sheet && plan ? (
          <>
            <Ledger
              sheet={sheet}
              plan={plan}
              width={paperWidth}
              height={paperHeight}
              selected={step === 'columns' ? column : null}
              onColumn={done ? undefined : (index) => {
                state.openColumn(index);
                if (step !== 'columns') goTo('columns');
              }}
              skipped={skipped}
              troubled={troubled}
            />
            {done ? null : <SheetTabs sheets={source.book.sheets} at={state.at} onChange={state.useSheet} />}
          </>
        ) : (
          <BlankLedger width={paperWidth} height={paperHeight} over={over} />
        )}
      </View>
    </View>
  );

  const stage = (stageWidth: number, stageHeight: number, from: number, foot: number) => (
    <Stage look={stageLook} formId={collection.formId} width={stageWidth} height={stageHeight} top={from} foot={foot} />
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
            {objectBeside ? stage(width - cardWidth, height - sheetHeight, 0, 0) : null}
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
      {gate.slip}

      {preview ? (
        <View
          {...modal}
          aria-label="A style, tried on"
          style={[styles.cover, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg, paddingHorizontal: gutter }]}>
          <DeskPaper />
          <StylePreview
            look={previewLook}
            sampleId={settled.topic.sampleId}
            formId={preview}
            current={formId}
            ids={orderStyles(styleReason(settled.soundsLike) ? settled.suggestedForm : null, null)}
            onLeaf={setPreview}
            onUse={gate.use}
            onBack={() => setPreview(null)}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Enough of both sorts to show a style with; the whole of a long list would be slow to draw. */
function someOf(views: ItemView[]): ItemView[] {
  if (views.length <= IN_PREVIEW * 2) return views;
  const left = { todo: IN_PREVIEW, done: IN_PREVIEW };
  return views.filter((view) => left[view.status]-- > 0);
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
  heading: { fontFamily: font.inter.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: colors.ink, marginBottom: space.md },
  plain: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: colors.pencil },
  footer: { paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.rule, backgroundColor: colors.card },
  close: { position: 'absolute', zIndex: 5 },
  closePaper: { ...StyleSheet.absoluteFill, margin: 3, backgroundColor: colors.card },
  closeButton: { minHeight: 44, paddingVertical: space.sm, paddingHorizontal: space.md },
  over: { ...StyleSheet.absoluteFill, zIndex: 8, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 60, borderWidth: 4, borderColor: colors.highlighter },
  overText: { fontFamily: font.caveat.bold, fontSize: 28, color: colors.ink, backgroundColor: colors.highlighter, paddingHorizontal: space.xl, paddingVertical: space.sm },
  cover: { ...StyleSheet.absoluteFill, zIndex: 10, backgroundColor: colors.paper },
});

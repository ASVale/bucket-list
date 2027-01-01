import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { FormId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { showNewList } from '@/state/social';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { DeskPaper } from '@/ui/launcher/DeskPaper';
import { useLayout } from '@/ui/layout';

import { DISMISS_ON_DRAG } from '../keyboard';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { fetchStyleLettering } from '../styles/ahead';
import { orderStyles } from '../styles/info';
import { lookOfDraft } from '../styles/previewData';
import { StyleCatalogue } from '../styles/StyleCatalogue';
import { useStyleGate } from '../styles/useStyleGate';
import { FittedForm, StylePreview } from '../styles/StylePreview';
import { isDarkWorld, World } from '../styles/World';
import { colors, space } from '../tokens';
import { hasDraft, STEPS, useDraft, type Step } from './draft';
import { ItemsStep } from './ItemsStep';
import { NameStep, overBy } from './NameStep';
import { SortStep } from './SortStep';
import { Stage } from './Stage';
import { StepTabs } from './StepTabs';
import { settle, styleReason } from './topics';
import { WhoSeesLine } from './WhoSeesLine';
import { useModal } from '../a11y/useModal';

const HEADINGS: Record<Step, string> = {
  name: 'What’s the list?',
  sort: 'What sort of list is it?',
  style: 'What should it look like?',
  items: 'First things on it',
};

/** How far the card, tabs first, lies over the foot of the stage. */
const TABS_HEIGHT = 46;

/** How long the finished object is left on show before its list opens. */
const MADE_MS = 520;

/**
 * Making a list. The thing being made is on show the whole time and changes
 * with every answer; every question already has a sensible one. `?title=` fills
 * in the name, unless a list has been started already.
 */
export function NewList() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { size, width, height, gutter } = useLayout();
  const beside = size === 'regular';
  const typing = useKeyboardUp();

  // The pictures in the style step are lettered by the time it opens.
  useEffect(fetchStyleLettering, []);
  const draft = useDraft();
  const { step, items } = draft;
  const settled = settle(draft);
  const { title, kind, ranked, formId, topic } = settled;
  const { done, todo, noun } = settled.wording;
  const reason = styleReason(draft.title);

  const { title: offered } = useLocalSearchParams<{ title?: string }>();
  const [resumed, setResumed] = useState(() => {
    const state = useDraft.getState();
    // A name that only came in with the address was not started by anyone.
    const given = state.items.length === 0 && state.title === String(offered ?? '').trim();
    return hasDraft(state) && !given;
  });
  const [needsName, setNeedsName] = useState(false);
  const [preview, setPreview] = useState<FormId | null>(null);
  const modal = useModal(() => setPreview(null), { open: preview !== null });
  const [making, setMaking] = useState<'no' | 'waiting' | 'made'>('no');

  const look = useMemo(
    () => lookOfDraft({ title, kind, ranked, wording: { done, todo, noun }, items }, formId),
    [title, kind, ranked, done, todo, noun, items, formId],
  );
  // The full-size form can lag a keystroke behind; the field must not.
  const slowLook = useDeferredValue(look);
  const stageLook = useMemo(() => {
    // An object with only a name on it, not one that says "nothing on it yet".
    return look.items.length > 0 ? look : { ...look, stats: null };
  }, [look]);

  useEffect(() => {
    const state = useDraft.getState();
    if (typeof offered === 'string' && offered.trim() && !hasDraft(state)) state.setTitle(offered.trim());
  }, [offered]);

  // ---- going from step to step ----

  const scroller = useRef<ScrollViewInstance>(null);
  const goTo = (next: Step) => {
    Keyboard.dismiss();
    setResumed(false);
    draft.goTo(next);
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const nameIsFine = () => {
    const fine = title !== '' && overBy(title) === 0;
    setNeedsName(!fine);
    if (!fine) {
      haptic.warned();
      if (step !== 'name') goTo('name');
    }
    return fine;
  };
  const next = () => {
    if (step === 'name' && !nameIsFine()) return;
    goTo(STEPS[Math.min(STEPS.indexOf(step) + 1, STEPS.length - 1)]);
  };
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  /** What has been written so far goes too. */
  const toSheet = () => router.push('/import?from=new' as never);

  // ---- making it ----

  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const made = useRef(false);
  const make = useCallback(() => {
    if (made.current) return;
    const current = useDraft.getState();
    const list = settle(current);
    // Something typed but not yet added still counts.
    const last = current.line.trim();
    const titles = [...current.items.map((item) => item.title), ...(last ? [last] : [])];
    const id = useStore.getState().createList({
      title: list.title,
      kind: list.kind,
      formId: list.formId,
      ranked: list.ranked,
      wording: list.wording,
      items: titles,
      // Friends and everyone are asked for once it is there, and until then it is for no more than groups.
      visibility: current.visibility === 'private' ? 'private' : 'groups',
    });
    // No room for it, and a slip on the desk says so. What was written is still here.
    if (!id) return setMaking('no');
    made.current = true;
    setMaking('made');
    haptic.slam();
    // An empty list opens on its plain side, with the first line ready.
    const href = titles.length === 0 ? `/list/${id}?side=back&write=1` : `/list/${id}`;
    const leave = () => {
      leaving.current = setTimeout(() => router.replace(href), reduced ? 0 : MADE_MS);
    };
    const { visibility } = current;
    void showNewList(id, visibility).then((result) => {
      if (!result || result.ok) leave();
      // It is made, and its settings say why not everybody can see it.
      else router.replace(`/list/${id}/settings?tried=${visibility}` as Href);
    });
  }, [router, reduced]);

  const askToMake = () => {
    if (making !== 'no' || !nameIsFine()) return;
    Keyboard.dismiss();
    // Saved lists still loading would overwrite a list added before them.
    if (useStore.getState().hydrated) make();
    else setMaking('waiting');
  };
  useEffect(() => {
    if (making !== 'waiting') return;
    return useStore.subscribe((state) => {
      // After this update has been dealt with, not in the middle of it.
      if (state.hydrated) setTimeout(make, 0);
    });
  }, [making, make]);
  useEffect(
    () => () => {
      clearTimeout(leaving.current);
      if (made.current) useDraft.getState().clear();
    },
    [],
  );

  const gate = useStyleGate((id) => {
    draft.setForm(id);
    setPreview(null);
  });

  // ---- layout ----

  const top = insets.top + 54;
  const cardWidth = beside ? Math.min(560, Math.round(width * 0.47)) : width;
  const pad = beside ? 32 : gutter;
  const stageHeight = beside
    ? height
    : top + TABS_HEIGHT + (typing ? 66 : step === 'name' ? Math.min(210, height * 0.21) : Math.min(128, height * 0.13));
  const stageWidth = beside ? width - cardWidth : width;
  const showForm = beside && title !== '';
  const objectBand = beside && showForm ? Math.min(230, height * 0.25) : undefined;
  const onDark = isDarkWorld(formId);
  const last = step === 'items';

  const footer = (
    <View style={[styles.footer, { paddingHorizontal: pad, paddingBottom: typing ? space.sm : insets.bottom + space.md }]}>
      {/* Out of the way of a keyboard: it was there before, and is again after. */}
      {typing ? null : <WhoSeesLine />}
      <View style={styles.buttons}>
      {last ? null : (
        <TextButton
          label="Make it now"
          accessibilityLabel="Skip the rest and make the list now"
          onPress={askToMake}
          style={styles.skip}
        />
      )}
      <InkButton
        label={making === 'waiting' ? 'Fetching your lists…' : last ? 'Make my list' : 'Next'}
        onPress={last ? askToMake : next}
        style={styles.next}
      />
      </View>
    </View>
  );

  const heading = (
    <Text style={[styles.heading, { paddingHorizontal: pad }]} accessibilityRole="header">
      {HEADINGS[step]}
    </Text>
  );

  const card = (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, width: cardWidth }}>
      <StepTabs step={step} onGo={(to) => (step === 'name' && to !== 'name' && !nameIsFine() ? undefined : goTo(to))} />
      <View style={styles.card}>
        {step === 'items' ? (
          <>
            {heading}
            <ItemsStep settled={settled} inset={pad} onBrowse={() => router.push('/discover' as never)} onSheet={toSheet} />
          </>
        ) : (
          <ScrollView
            ref={scroller}
            style={styles.fill}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={DISMISS_ON_DRAG}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: space.xl }}>
            {heading}
            <Animated.View
              key={step}
              entering={reduced ? undefined : FadeIn.duration(200)}
              style={{ paddingHorizontal: pad }}>
              {step === 'name' ? (
                <>
                  {resumed ? (
                    <View style={styles.resumed}>
                      <Text style={styles.resumedText}>Here is the one you started.</Text>
                      <TextButton
                        label="Start afresh"
                        onPress={() => {
                          draft.clear();
                          setResumed(false);
                        }}
                      />
                    </View>
                  ) : null}
                  <NameStep settled={settled} needsName={needsName} onNext={next} onSheet={toSheet} />
                </>
              ) : step === 'sort' ? (
                <SortStep settled={settled} />
              ) : (
                <StyleCatalogue
                  look={look}
                  sampleId={topic.sampleId}
                  current={formId}
                  currentLabel="Chosen"
                  suggested={reason ? { formId: settled.suggestedForm, reason } : null}
                  onOpen={(id) => {
                    if (beside) gate.use(id);
                    else setPreview(id);
                  }}
                  width={cardWidth - pad * 2}
                />
              )}
            </Animated.View>
          </ScrollView>
        )}
        {footer}
      </View>
    </KeyboardAvoidingView>
  );

  const stage = (
    <View style={{ width: stageWidth, height: stageHeight }}>
      <Stage
        look={stageLook}
        formId={formId}
        width={stageWidth}
        height={stageHeight}
        top={beside ? insets.top + space.lg : top}
        foot={beside ? 0 : TABS_HEIGHT}
        objectHeight={objectBand}
      />
      {showForm ? (
        <View style={[styles.live, { top: objectBand, paddingBottom: insets.bottom + 28 }]}>
          <FittedForm look={slowLook} formId={formId} sampleId={topic.sampleId} />
          {items.length === 0 ? (
            <Text style={[styles.examples, { color: onDark ? '#FFF6DF' : colors.ink }]}>
              Shown with examples until you add your own
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const closeButton = (
    <View style={[styles.close, { top: insets.top + 6, left: beside ? 20 : gutter - 6 }]}>
      <View style={styles.closePaper} />
      <PencilButton label="Close" accessibilityLabel="Close. What you have written is kept for now" onPress={close} style={styles.closeButton} />
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar style={!beside && onDark ? 'light' : 'dark'} />
      {beside ? (
        <View style={styles.spread}>
          <View style={{ width: cardWidth, paddingTop: insets.top + 62 }}>
            <DeskPaper />
            {card}
          </View>
          <View style={styles.gutterShade} />
          {stage}
        </View>
      ) : (
        <>
          {stage}
          <View style={[styles.lap, { width }]}>{card}</View>
        </>
      )}
      {closeButton}
      {gate.slip}

      {preview ? (
        <View
          {...modal}
          aria-label="A style, tried on"
          style={[
            styles.cover,
            { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg, paddingHorizontal: gutter },
          ]}>
          <DeskPaper />
          <StylePreview
            look={look}
            sampleId={topic.sampleId}
            formId={preview}
            current={formId}
            ids={orderStyles(reason ? settled.suggestedForm : null, null)}
            onLeaf={setPreview}
            onUse={gate.use}
            onBack={() => setPreview(null)}
          />
        </View>
      ) : null}

      {making === 'made' && !reduced ? (
        <Animated.View entering={FadeIn.duration(180)} style={styles.cover}>
          <World formId={formId} />
          <Stage look={stageLook} formId={formId} width={width} height={height} />
        </Animated.View>
      ) : null}
    </View>
  );
}

function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setUp(true));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setUp(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return up;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper, overflow: 'hidden' },
  fill: { flex: 1 },
  spread: { flex: 1, flexDirection: 'row' },
  gutterShade: {
    width: 1,
    zIndex: 3,
    backgroundColor: 'rgba(40,28,10,0.35)',
    boxShadow: '0px 0px 14px 3px rgba(30,20,6,0.4)',
  },
  // The card lies over the foot of the stage by the height of its tabs.
  lap: { flex: 1, marginTop: -TABS_HEIGHT },
  card: { flex: 1, backgroundColor: colors.card, boxShadow: '0px -3px 12px rgba(40,28,10,0.16)' },
  heading: {
    fontFamily: font.inter.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: colors.ink,
    paddingTop: space.xl,
    paddingBottom: space.sm,
  },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  footer: {
    paddingTop: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.rule,
    backgroundColor: colors.card,
  },
  skip: { alignSelf: 'center' },
  next: { flex: 1 },
  close: { position: 'absolute', zIndex: 5 },
  closePaper: { ...StyleSheet.absoluteFill, margin: 3, backgroundColor: colors.card },
  closeButton: { minHeight: 44, paddingVertical: space.sm, paddingHorizontal: space.md },
  live: { position: 'absolute', left: 28, right: 28, bottom: 0 },
  examples: { fontFamily: font.caveat.bold, fontSize: 20, lineHeight: 26, textAlign: 'center', marginTop: space.md },
  resumed: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  resumedText: { fontFamily: font.caveat.bold, fontSize: 20, color: colors.pencil },
  cover: { ...StyleSheet.absoluteFill, zIndex: 10, backgroundColor: colors.paper },
});

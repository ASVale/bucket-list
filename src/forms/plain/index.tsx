import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { useAnimatedRef, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from 'zustand';

import { dateIn, hasShortlist, type ItemId, type ItemView } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { font } from '@/theme/fonts';
import { announce } from '@/ui/a11y/announce';
import { DISMISS_ON_DRAG } from '@/ui/keyboard';
import { setName } from '@/ui/launcher/format';
import { ViewTabs } from '@/ui/listviews/ViewTabs';
import { TextButton } from '@/ui/sketch/buttons';
import { useStageDimensions } from '@/ui/shell/stage';
import { colors, space, type } from '@/ui/tokens';

import type { PlainListProps } from '../contract';
import { FirstLine, PageNote, PART_HEADING, PartHeading, RuledLines } from './Blanks';
import { MAX_FONT_SCALE, usePageMetrics } from './metrics';
import { placeAfter } from './place';
import { createPageStore, PageContext, type PageContextValue } from './pageStore';
import { MarginLine, Paper } from './Paper';
import { PutBack, Receipt, RoundSlip } from './Rounds';
import { SortableRows, WindowedRows } from './rows';
import { PickSlip, RowSlip, WriteLine } from './Slip';
import { Toolbar } from './Toolbar';
import { TopBar } from './TopBar';
import { RECENT, useArrangement } from './useArrangement';
import { usePickForMe } from './usePickForMe';
import { capital, nothingHere, roundNoun, shortlistHeadings } from './wording';

/** Rows are drawn this far beyond each edge of the screen. */
const OVERSCAN = 640;
/** An armed tick goes back to normal if it is not tapped again. */
const ARMED_MS = 6000;
/** How long the way back is offered after ticking something on a checklist. */
const PUT_BACK_MS = 6000;

/**
 * The plain list: the back of every card, and the whole form for lists with no
 * bespoke one. A ruled page with the ticks in the margin; see
 * .ai/design-system.md, "The neutral layer".
 */
export default function PlainList(props: PlainListProps) {
  const { collection, items, stats, actions, frontName } = props;
  const { onReorder, onAddItem, onRemoveItem, lossOf, isCustom } = props;
  const { views, dates, rounds, startWriting, onAddFromSheet, onAddFromLetterboxd } = props;
  const { wording, ranked } = collection;
  const checklist = collection.kind === 'checklist';
  /** A ready-made set keeps what has been chosen apart from the rest. */
  const apart = hasShortlist(collection);
  const headings = shortlistHeadings(collection);
  const today = dateIn(new Date());
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const metrics = usePageMetrics(items, checklist, apart);
  const { rowHeight, scale, large } = metrics;
  const { height: screen } = useStageDimensions();
  const name = setName(collection.title, {
    width: (metrics.width - metrics.margin - space.md - space.lg) / scale,
    ratio: 0.55,
    min: large ? 16 : 22,
    max: type.title,
    lines: large ? 6 : 3,
  });

  const [store] = useState(createPageStore);
  const state = useArrangement(items, checklist, apart);
  const { arrangement, change, clearFilters, uncover, main, rest, done } = state;
  const { sort, status } = arrangement;
  const inRankOrder = sort === 'rank';

  const scroll = useAnimatedRef<Animated.ScrollView>();
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const firstField = useRef<ComponentRef<typeof TextInput>>(null);
  /** Writing on the page itself, as one does on an empty one. The slip's own line is put away meanwhile. */
  const [onPage, setOnPage] = useState(false);
  const empty = items.length === 0;
  const pageLine = empty || onPage;
  const sizes = useRef({ title: 90, toolbar: 46, view: 600, y: 0 });
  const [viewHeight, setViewHeight] = useState(600);
  const keyboardUp = useKeyboardUp();

  // ---- where things are on the page ----

  const showDone = inRankOrder && status !== 'todo' && done.length > 0;
  const mainNote = inRankOrder && main.length + rest.length === 0 && status !== 'done' && items.length > 0;
  const showParts = apart && inRankOrder && main.length + rest.length > 0;
  // The headings and notes between the rows are as tall as their words make them.
  const [tall, setTall] = useState<{ chosen?: number; rest?: number; done?: number; note?: number }>({});
  const measureTall = (part: keyof typeof tall) => (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    setTall((now) => (Math.abs((now[part] ?? 0) - height) < 0.5 ? now : { ...now, [part]: height }));
  };
  const mainTop = showParts ? (tall.chosen ?? PART_HEADING) : 0;
  const mainEnd =
    mainTop + (main.length > 0 ? main.length * rowHeight : showParts || mainNote ? (tall.note ?? rowHeight) : 0);
  const lineEnd = mainEnd + (pageLine ? rowHeight : 0);
  const restTop = lineEnd + (tall.rest ?? PART_HEADING);
  const doneTop = (rest.length > 0 ? restTop + rest.length * rowHeight : lineEnd) + (tall.done ?? PART_HEADING);

  const placeOf = useCallback(
    (id: ItemId): number | null => {
      const inMain = main.findIndex((item) => item.id === id);
      if (inMain >= 0) return mainTop + inMain * rowHeight;
      const inRest = rest.findIndex((item) => item.id === id);
      if (inRest >= 0) return restTop + inRest * rowHeight;
      const inDone = done.findIndex((item) => item.id === id);
      return inDone >= 0 ? doneTop + inDone * rowHeight : null;
    },
    [main, rest, done, mainTop, restTop, doneTop, rowHeight],
  );

  // ---- scrolling ----

  const measure = useCallback(() => {
    const { title, view, y } = sizes.current;
    const top = y - title;
    // Whole steps, so rows are told only when something could have changed.
    const from = Math.floor((top - OVERSCAN) / rowHeight / 4) * rowHeight * 4;
    const to = Math.ceil((top + view + OVERSCAN) / rowHeight / 4) * rowHeight * 4;
    const titleGone = y > title - space.xl;
    const now = store.getState();
    if (now.from !== from || now.to !== to || now.titleGone !== titleGone) {
      store.setState({ from, to, titleGone });
    }
  }, [store, rowHeight]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    sizes.current.y = event.nativeEvent.contentOffset.y;
    measure();
  };

  /** A row to bring on screen once it is on the page. */
  const wanted = useRef<ItemId | null>(null);
  const goToWanted = useCallback(() => {
    if (!wanted.current) return;
    const place = placeOf(wanted.current);
    if (place === null) return;
    wanted.current = null;
    const { title, toolbar, view } = sizes.current;
    const y = Math.max(0, title + place - Math.max(0, (view - toolbar - rowHeight) * 0.4));
    scroll.current?.scrollTo({ y, animated: !reduced });
  }, [placeOf, rowHeight, scroll, reduced]);
  // Runs after the render in which the row appears.
  useEffect(goToWanted, [goToWanted]);

  const bring = (id: ItemId) => {
    wanted.current = id;
    uncover(id);
    goToWanted();
  };

  // A different arrangement starts from its own top.
  const { group, tag, due, query } = arrangement;
  const shown = useMemo(() => ({ sort, status, group, tag, due, query }), [sort, status, group, tag, due, query]);
  const before = useRef(shown);
  /** Where the page was when the search began. */
  const kept = useRef<number | null>(null);
  /** A place to go back to that the page may still be too short for. */
  const returning = useRef<number | null>(null);
  useEffect(() => {
    if (before.current === shown) return;
    const was = before.current;
    before.current = shown;
    returning.current = null;
    if (wanted.current) {
      kept.current = null;
      return;
    }
    const { title, y } = sizes.current;
    const next = placeAfter(was, shown, y, title, kept.current);
    const ended = kept.current !== null && next.kept === null;
    kept.current = next.kept;
    if (next.to !== null) scroll.current?.scrollTo({ y: next.to, animated: false });
    store.setState({ selected: null, armed: null });
    if (!ended) return;
    returning.current = next.to;
    const timer = setTimeout(() => (returning.current = null), 500);
    return () => clearTimeout(timer);
  }, [shown, scroll, store]);

  // ---- rows ----

  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  }, [actions]);

  const armedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(armedTimer.current), []);

  const [justTicked, setJustTicked] = useState<ItemId | null>(null);
  const putBackTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(putBackTimer.current), []);

  const page = useMemo<PageContextValue>(
    () => ({
      store,
      metrics,
      wording,
      ranked,
      today,
      instant: checklist,
      shortlist: apart,
      choose: ({ id, title, shortlisted }) => {
        latest.current[shortlisted ? 'unshortlist' : 'shortlist'](id);
        announce(`${title} is ${shortlisted ? 'off' : 'on'} the shortlist`);
      },
      open: (id) => latest.current.openItem(id),
      tick: (id) => {
        latest.current.tick(id);
        if (!checklist) return;
        clearTimeout(putBackTimer.current);
        setJustTicked(id);
        putBackTimer.current = setTimeout(() => setJustTicked(null), PUT_BACK_MS);
      },
      untick: (id) => latest.current.untick(id),
      arm: (id) => {
        clearTimeout(armedTimer.current);
        store.setState({ armed: id });
        if (!id) return;
        announce('Tap again to rub out the tick');
        armedTimer.current = setTimeout(() => store.setState({ armed: null }), ARMED_MS);
      },
      select: (id) => {
        Keyboard.dismiss();
        setPicking(false);
        setEnding(false);
        const { selected } = store.getState();
        store.setState({ selected: selected === id ? null : id, circled: null });
      },
    }),
    [store, metrics, wording, ranked, today, checklist, apart],
  );

  const controlFor = useCallback(
    (item: ItemView) => (item.status === 'todo' || isCustom(item.id) ? 'dots' : 'none'),
    [isCustom],
  );

  // ---- the slip at the bottom ----

  const [picking, setPicking] = useState(false);
  /** The slip is asking whether to end this round. */
  const [ending, setEnding] = useState(false);
  /** The receipt is out: just printed (with its count), or fetched again. */
  const [receipt, setReceipt] = useState<{ done?: number } | null>(null);
  const round = roundNoun(collection.title);
  const endRound = () => {
    store.setState({ selected: null });
    setPicking(false);
    setReceipt(null);
    setEnding(true);
  };
  const ticked = items.find((item) => item.id === justTicked && item.status === 'done');
  const selectedId = useStore(store, (current) => current.selected);
  const selected = selectedId ? (items.find((item) => item.id === selectedId) ?? null) : null;
  const selectedAt = selected ? main.findIndex((item) => item.id === selected.id) : -1;

  const pickForMe = usePickForMe({
    items,
    pick: actions.pick,
    onChosen: (id) => {
      store.setState({ circled: null });
      bring(id);
    },
    onLanded: (id) => store.setState({ circled: id }),
  });
  const picked = items.find((item) => item.id === pickForMe.state.id) ?? null;

  const closePick = () => {
    pickForMe.reset();
    setPicking(false);
    store.setState({ circled: null });
  };

  const makeNext = (id: ItemId) => {
    actions.makeNext(id);
    if (inRankOrder) scroll.current?.scrollTo({ y: 0, animated: !reduced });
  };

  const move = (by: -1 | 1) => {
    const order = main.map((item) => item.id);
    const to = selectedAt + by;
    if (selectedAt < 0 || to < 0 || to >= order.length) return;
    [order[selectedAt], order[to]] = [order[to], order[selectedAt]];
    onReorder(order);
    announce(`Now ${to + 1} of ${order.length}`);
  };

  useEffect(() => {
    if (!startWriting) return;
    // Once the page has arrived: a keyboard rising mid-slide makes both stutter.
    const timer = setTimeout(() => {
      (firstField.current ?? field.current)?.focus();
      startWriting.begun();
    }, 450);
    return () => clearTimeout(timer);
  }, [startWriting]);

  // A line just written is brought into view wherever the order puts it.
  const known = useRef<Set<ItemId> | null>(null);
  const add = (title: string) => {
    known.current = new Set(items.map((item) => item.id));
    onAddItem(title);
  };
  useEffect(() => {
    if (!known.current) return;
    const written = items.find((item) => !known.current?.has(item.id));
    if (!written) return;
    known.current = null;
    bring(written.id);
  });

  const blankLines = Math.ceil(viewHeight / rowHeight);
  const newRound = rounds && stats.done > 0 ? `Start a new ${round}` : undefined;
  const nothingMatches = state.matching.length === 0 && items.length > 0;

  return (
    <PageContext.Provider value={page}>
      <View style={[styles.desk, { paddingTop: insets.top }]}>
        {views ? <ViewTabs views={views} current="list" /> : null}
        <KeyboardAvoidingView
          style={[styles.card, views && styles.cardTabbed]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Paper />
          <TopBar
            collection={collection}
            frontName={frontName}
            onBack={actions.back}
            onFlip={actions.flip}
          />
          <Animated.ScrollView
            ref={scroll}
            style={styles.scroll}
            onScroll={onScroll}
            scrollEventThrottle={16}
            stickyHeaderIndices={[1]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={DISMISS_ON_DRAG}
            onContentSizeChange={() => {
              if (returning.current === null) return;
              scroll.current?.scrollTo({ y: returning.current, animated: false });
              returning.current = null;
            }}
            onLayout={(event) => {
              sizes.current.view = event.nativeEvent.layout.height;
              setViewHeight(event.nativeEvent.layout.height);
              measure();
            }}>
            <View
              style={[styles.titleBlock, { paddingLeft: metrics.margin + space.md }]}
              onLayout={(event) => {
                sizes.current.title = event.nativeEvent.layout.height;
                measure();
              }}>
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                numberOfLines={large ? undefined : 3}
                style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.2 }]}>
                {name.text}
              </Text>
              {collection.sharedWith ? (
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.shared}>
                  Shared with {collection.sharedWith}
                </Text>
              ) : null}
              {rounds && rounds.completed > 0 ? (
                <TextButton
                  label={`Last ${round}: ${dayMonthYear(rounds.lastFinishedAt)}`}
                  accessibilityLabel={`See the receipt for the last ${round}`}
                  onPress={() => setReceipt({})}
                />
              ) : null}
            </View>

            <View
              onLayout={(event) => {
                sizes.current.toolbar = event.nativeEvent.layout.height;
              }}>
              <Toolbar state={state} stats={stats} wording={wording} metrics={metrics} />
            </View>

            <View>
              {nothingMatches ? (
                <PageNote
                  metrics={metrics}
                  title={nothingHere(arrangement, wording)}
                  action="Show the whole list"
                  onAction={clearFilters}
                />
              ) : mainNote ? (
                <PageNote
                  metrics={metrics}
                  onLayout={measureTall('note')}
                  title={nothingHere({ ...arrangement, status: 'todo' }, wording)}
                  text={
                    stats.todo === 0 ? `Every ${wording.noun} on the list is ticked.` : undefined
                  }
                  action={stats.todo > 0 ? 'Show the whole list' : newRound}
                  onAction={stats.todo > 0 ? clearFilters : endRound}
                />
              ) : null}

              {showParts ? <PartHeading metrics={metrics} title={headings.chosen} count={main.length} onLayout={measureTall('chosen')} /> : null}
              {showParts && main.length === 0 ? (
                <PageNote
                  metrics={metrics}
                  onLayout={measureTall('note')}
                  title={state.narrowed ? 'Nothing here is on the shortlist' : 'Nothing on it yet'}
                  text="Tap the bookmark beside anything below to put it here."
                />
              ) : null}
              {inRankOrder ? (
                main.length > 0 ? (
                  <SortableRows
                    items={main}
                    top={mainTop}
                    scrollRef={scroll}
                    onReorder={onReorder}
                  />
                ) : null
              ) : (
                <WindowedRows items={main} top={0} controlFor={controlFor} />
              )}

              {pageLine ? (
                <FirstLine
                  field={firstField}
                  metrics={metrics}
                  noun={wording.noun}
                  empty={empty}
                  onAdd={add}
                  onWriting={setOnPage}
                />
              ) : null}

              {rest.length > 0 ? (
                <>
                  <PartHeading metrics={metrics} title={headings.rest} count={rest.length} onLayout={measureTall('rest')} />
                  <WindowedRows items={rest} top={restTop} controlFor={controlFor} />
                </>
              ) : null}

              {showDone ? (
                <>
                  <PartHeading
                    metrics={metrics}
                    title={capital(wording.done)}
                    count={state.doneTotal}
                    action={newRound}
                    onAction={endRound}
                    onLayout={measureTall('done')}
                  />
                  <WindowedRows items={done} top={doneTop} controlFor={controlFor} />
                  {state.collapsible ? (
                    <View style={[styles.more, { paddingLeft: metrics.margin + space.md }]}>
                      <TextButton
                        label={
                          arrangement.allDone
                            ? `Show only the last ${RECENT}`
                            : `Show all ${state.doneTotal}`
                        }
                        onPress={() => change({ allDone: !arrangement.allDone })}
                      />
                    </View>
                  ) : null}
                </>
              ) : inRankOrder && status === 'all' && !state.narrowed && main.length + rest.length > 0 ? (
                <PageNote
                  metrics={metrics}
                  title={`Nothing ${wording.done} yet`}
                  text="Tap a circle in the margin to tick the first."
                />
              ) : null}
              {onAddFromSheet ? (
                <View style={[styles.more, { paddingLeft: metrics.margin + space.md }]}>
                  <TextButton label="Add from a spreadsheet" onPress={onAddFromSheet} />
                  {onAddFromLetterboxd ? <TextButton label="Bring in from Letterboxd" onPress={onAddFromLetterboxd} /> : null}
                </View>
              ) : null}
              <RuledLines
                height={rowHeight}
                count={Math.max(2, blankLines - main.length - rest.length - (showDone ? done.length + 1 : 0) - 2)}
              />
            </View>
          </Animated.ScrollView>
          <MarginLine left={metrics.margin} />

          <View style={[styles.slip, { paddingBottom: keyboardUp ? 0 : insets.bottom }]}>
            {ticked && !receipt && !ending ? (
              <PutBack
                title={ticked.title}
                wording={wording}
                onUndo={() => {
                  setJustTicked(null);
                  actions.untick(ticked.id);
                }}
              />
            ) : null}
            <Hold most={large ? screen * 0.6 : undefined}>
            {ending && rounds ? (
              <RoundSlip
                round={round}
                wording={wording}
                done={stats.done}
                left={stats.todo}
                loses={rounds.loses}
                onCancel={() => setEnding(false)}
                onConfirm={() => {
                  setEnding(false);
                  setJustTicked(null);
                  setReceipt({ done: stats.done });
                  rounds.startAgain();
                  // Out of "got", which has just been emptied.
                  change({ status: 'all' });
                  scroll.current?.scrollTo({ y: 0, animated: !reduced });
                }}
              />
            ) : picking ? (
              <PickSlip
                state={pickForMe.state}
                item={picked}
                stats={stats}
                chosen={apart ? items.filter((item) => item.status === 'todo' && item.shortlisted).length : undefined}
                wording={wording}
                ranked={ranked}
                onRoll={pickForMe.roll}
                onMakeNext={(item) => {
                  closePick();
                  makeNext(item.id);
                }}
                onOpen={(item) => actions.openItem(item.id)}
                onClose={closePick}
                large={large}
                onTogether={
                  actions.together &&
                  (() => {
                    closePick();
                    actions.together?.();
                  })
                }
              />
            ) : selected ? (
              <RowSlip
                key={selected.id}
                item={selected}
                ranked={ranked}
                canMove={inRankOrder && selectedAt >= 0}
                first={selectedAt === 0}
                last={selectedAt === main.length - 1}
                custom={isCustom(selected.id)}
                loss={lossOf?.([selected])}
                onDue={dates && ((next) => dates.set(selected.id, next))}
                onPickDay={dates && (() => dates.pickDay(selected.id))}
                onMakeNext={() => {
                  store.setState({ selected: null });
                  makeNext(selected.id);
                }}
                onMove={move}
                onRemove={() => {
                  store.setState({ selected: null });
                  onRemoveItem(selected.id);
                }}
                onClose={() => store.setState({ selected: null })}
                large={large}
              />
            ) : pageLine ? null : (
              <WriteLine
                field={field}
                margin={metrics.margin}
                noun={wording.noun}
                canPick={items.length > 0}
                wide={metrics.width >= 480 * scale}
                large={large}
                onTogether={checklist ? undefined : actions.together}
                onAdd={add}
                onPick={() => {
                  Keyboard.dismiss();
                  setPicking(true);
                }}
              />
            )}
            </Hold>
          </View>
          {receipt && rounds ? (
            <Receipt
              round={round}
              wording={wording}
              listTitle={collection.title}
              completed={rounds.completed}
              finishedAt={rounds.lastFinishedAt}
              done={receipt.done}
              notTicked={rounds.notTicked}
              onClose={() => setReceipt(null)}
            />
          ) : null}
        </KeyboardAvoidingView>
      </View>
    </PageContext.Provider>
  );
}

/** In big words a slip can want more than the screen has, so past `most` it scrolls. */
function Hold({ most, children }: { most?: number; children: ReactNode }) {
  if (most === undefined) return children;
  return (
    <ScrollView style={[styles.hold, { maxHeight: most }]} bounces={false} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

/** While the keyboard is up it covers the home-bar gap, so the slip drops it. */
function useKeyboardUp(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener('keyboardWillShow', () => setUp(true)),
      Keyboard.addListener('keyboardWillHide', () => setUp(false)),
    ];
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);
  return up;
}

const styles = StyleSheet.create({
  desk: { flex: 1, backgroundColor: colors.rule },
  card: {
    flex: 1,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 10,
    overflow: 'hidden',
  },
  // The corner is cut only where no tab stands on it.
  cardTabbed: { borderTopLeftRadius: 0 },
  scroll: { flex: 1 },
  titleBlock: { paddingRight: space.lg, paddingTop: space.xs, paddingBottom: space.lg },
  title: {
    fontFamily: font.inter.bold,
    fontSize: type.title,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: colors.ink,
  },
  shared: { fontFamily: font.inter.regular, fontSize: type.label, color: colors.pencil, marginTop: 2 },
  more: {
    minHeight: 56,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  hold: { flexGrow: 0 },
  slip: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.pencil,
    boxShadow: '0 -6px 16px rgba(27,27,27,0.08)',
  },
});

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent, type ViewInstance } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CalendarDate, CollectionId } from '@/core';
import { dayOf, daysOf, monthOf, nearest, onDay, opening, pagesOf, squaresOf, stepTo, type DayKey, type Happening, type Step } from '@/core/calendar';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';
import { announce } from '@/ui/a11y/announce';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';

import { useLayout } from '../layout';
import { InkButton, TextButton } from '../sketch/buttons';
import { Markup } from './art/Markup';
import { boardTop, BoardPage, type YearBoard } from './BoardPage';
import { DayZoom, thingId } from './DayZoom';
import { Drawer } from './Drawer';
import { Sheet } from './flip/Sheet';
import { useFlip } from './flip/useFlip';
import { useSwallow } from './flip/useSwallow';
import { pageOn } from './flip/turning';
import { squareBox, titleTop, wallLayout, type Box, type WallLayout } from './layout';
import { PAGE, PRESSED, WALL } from './look';
import { Arrow, Cross } from './Marks';
import { dayId, MonthPage, type PageActions } from './MonthPage';
import { PickLists } from './PickLists';
import { PickMonth } from './PickMonth';
import { useSteps } from './steps/useSteps';
import { HungLeaf, ThingLeaf, type Beside, type LeafProps } from './ThingLeaf';
import { ARROW } from './TitleRow';
import { useStaying } from './useStaying';
import { Clip, Under, Wall, Wire } from './Wall';
import { daySpoken, pageName, pageSpoken, things } from './words';

const FACES = [
  font.dmSerif.regular, font.jost.medium, font.jost.semibold, font.jost.bold, font.caveat.semibold, font.caveat.bold, font.mono.medium,
  // On the things themselves.
  font.anton.regular, font.barlow.bold, font.fell.smallCaps, font.fraunces.semiboldItalic, font.marker.regular,
] as const;

const DRAWER_GOES = 220;

export interface CalendarViewProps {
  today: CalendarDate;
  /** Every time everything was done, oldest first. */
  all: readonly Happening[];
  /** The years that are over and have a Wrapped. */
  boards: readonly YearBoard[];
  /** The page to begin at, by its key. The newest, without. */
  start?: string;
  /** Already open: for a photograph. */
  opened?: readonly Step[];
  /** Nothing is over the whole of it. */
  focused: boolean;
  onLeave: () => void;
  onItem: (one: Happening) => void;
  onWrapped: (board: YearBoard) => void;
  onBook: (year: number) => void;
  /** To the lists, to tick something. */
  onLists: () => void;
}

/** Takes what is under something else out of reach: of a screen reader, and in a browser of the keyboard and the pointer. */
function useInert(on: boolean) {
  const ref = useRef<ViewInstance>(null);
  // Before the focus is handed back to something in it.
  useLayoutEffect(() => {
    (ref.current as unknown as HTMLElement | null)?.toggleAttribute?.('inert', on);
  }, [on]);
  return { ref, accessibilityElementsHidden: on, importantForAccessibility: on ? 'no-hide-descendants' : 'auto' } as const;
}

/** Everything the person has done, on a calendar with a page to a month, hung on a painted wall. */
export function CalendarView({ today, all, boards, start, opened, focused, onLeave, onItem, onWrapped, onBook, onLists }: CalendarViewProps) {
  const { fontScale } = useWindowDimensions();
  const { width, height } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  useFontsReady(FACES);

  const [picked, setPicked] = useState<ReadonlySet<CollectionId>>(new Set());
  const ever = useMemo(() => daysOf(all), [all]);
  // A list that has gone, or is not looked back on any more, is not kept out by a filter nobody can see.
  const chosen = useMemo(() => new Set([...picked].filter((id) => all.some(({ collection }) => collection.id === id))), [picked, all]);
  const days = useMemo(() => (chosen.size ? daysOf(all, chosen) : ever), [all, chosen, ever]);
  const pages = useMemo(() => {
    const oldest = Math.min(...boards.map(({ year }) => year));
    const first = [ever.dates[0], Number.isFinite(oldest) ? `${oldest}-12-01` : undefined].filter((date) => date !== undefined).sort()[0];
    return pagesOf(first, today, boards.map(({ year }) => year));
  }, [ever, boards, today]);
  const keys = useMemo(() => pages.map(({ key }) => key), [pages]);
  const byKey = useMemo(() => new Map(all.map((one) => [one.key, one])), [all]);

  const undated = days.undated.length;
  const k = grown(fontScale, PAINTED);
  const layout = useMemo(() => wallLayout(width, height, { top: insets.top, bottom: insets.bottom }, undated > 0, k), [width, height, insets.top, insets.bottom, undated, k]);
  const { page: box, wide } = layout;

  const [begin] = useState(() => {
    const at = start ? keys.indexOf(start) : -1;
    return at < 0 ? keys.length - 1 : at;
  });
  const said = useRef({ pages, days });
  useEffect(() => {
    said.current = { pages, days };
  }, [pages, days]);
  const onLand = useCallback((index: number) => {
    const { pages, days } = said.current;
    if (pages[index]) announce(pageSpoken(pages[index], days));
  }, []);
  const { flip, pos, nudge, pan, dragged } = useFlip({ keys, start: begin, height: box.h, reduced, onLand });
  const { turning, moving } = flip;
  const sheet = useRef<ViewInstance>(null);
  useSwallow(sheet, dragged);
  const goTo = useRef(flip.to);
  useEffect(() => {
    goTo.current = flip.to;
  }, [flip.to]);
  const at = Math.min(pageOn(turning), pages.length - 1);
  const page = pages[at]!;

  const { steps, ...step } = useSteps(opened);
  const top = steps.at(-1);
  const day = steps.find((one) => one.kind === 'day') ?? null;
  const thing = steps.find((one) => one.kind === 'thing') ?? null;
  const drawer = top && (top.kind === 'lists' || top.kind === 'months') ? top.kind : null;

  /** Where on the wall the last thing pressed was, for what opens to come out of. */
  const [from, setFrom] = useState<{ square: Box; thing: Box }>(() => {
    const middle = { x: box.w / 2 - 25, y: box.h * 0.7, w: 50, h: 50 };
    return { square: middle, thing: onWall(middle, box) };
  });

  /** To the page a day is on, and where its square is there. */
  const reach = useCallback((to: DayKey) => {
    if (to === 'undated') return;
    const month = keys.indexOf(monthOf(to));
    if (month >= 0) flip.to(month);
    const squares = squaresOf(monthOf(to));
    const square = squareBox(layout, squares.indexOf(to), squares.length / 7);
    setFrom({ square, thing: onWall(square, box) });
  }, [keys, flip, layout, box]);

  const take = (next: Step) => {
    // Beside the page a leaf takes the place of the one before it.
    if (wide && steps.length === 1 && thing) step.swap(next);
    else step.open(next);
  };
  const go = (next: Step) => {
    if (next.kind !== 'day' && next.kind !== 'thing') return;
    if (next.kind === 'day' || !day || day.day !== next.day) reach(next.day);
    if (thing || day) step.swap(next);
    else step.open(next);
  };

  // Held still, so that a page is drawn again only when something on it has changed.
  const doing: PageActions = {
    day: (to, square, event) => {
      const next = opening(days, to);
      if (!next || !flip.mayPress()) return;
      opens(event);
      haptic.tap();
      setFrom({ square, thing: onWall(square, box) });
      take(next);
    },
    thing: (one, square, event) => {
      if (!flip.mayPress()) return;
      opens(event);
      haptic.tap();
      setFrom({ square, thing: onWall(square, box) });
      take(stepTo(one));
    },
    go: (to) => flip.to(keys.indexOf(monthOf(to))),
    showAll: () => setPicked(new Set()),
    pick: onLists,
  };
  const latest = useRef(doing);
  useLayoutEffect(() => {
    latest.current = doing;
  });
  const actions = useMemo<PageActions>(() => ({
    day: (...args) => latest.current.day(...args),
    thing: (...args) => latest.current.thing(...args),
    go: (to) => latest.current.go(to),
    showAll: () => latest.current.showAll(),
    pick: () => latest.current.pick(),
  }), []);

  // Unticked on its own page, or gone with its list: there is nothing to show of it.
  const missing = thing !== null && !byKey.has(thing.key);
  useEffect(() => {
    if (missing && focused) step.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it goes
  }, [missing, focused]);

  // Back to the thing or the day that was open, wherever the arrows had got to. A phone's own is in `useModal`.
  const were = useRef(steps);
  useEffect(() => {
    const last = were.current.at(-1);
    const fewer = steps.length < were.current.length;
    were.current = steps;
    if (Platform.OS !== 'web' || !fewer || !last || (last.kind !== 'day' && last.kind !== 'thing')) return;
    const place = steps.length && last.kind === 'thing' ? thingId(last.key) : dayId(last.day);
    document.getElementById(place)?.focus({ preventScroll: true });
  }, [steps]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !focused) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape' && steps.length) {
        event.preventDefault();
        step.back();
      }
      const blocked = day || drawer || (thing && !wide);
      if (blocked) return;
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') flip.by(-1);
      else if (event.key === 'ArrowRight' || event.key === 'PageDown') flip.by(1);
      else return;
      event.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const leafOf = (key: string): LeafProps | null => {
    const one = byKey.get(key);
    if (!one) return null;
    const siblings = day ? onDay(days, day.day) : [];
    const mine = siblings.findIndex((other) => other.key === key);
    let [before, after]: [Beside | null, Beside | null] = [null, null];
    if (mine >= 0) {
      const beside = (other: Happening | undefined): Beside | null => (other && day ? { step: { kind: 'thing', day: day.day, key: other.key }, label: other.item.title } : null);
      [before, after] = [beside(siblings[mine - 1]), beside(siblings[mine + 1])];
    } else if (one.on) {
      const beside = (way: -1 | 1): Beside | null => {
        const to = nearest(days, one.on!, way);
        const next = to && opening(days, to);
        return next ? { step: next, label: `${way < 0 ? 'Back to' : 'On to'} ${daySpoken(days, to)}` } : null;
      };
      [before, after] = [beside(-1), beside(1)];
    }
    return {
      one, before, after, onItem,
      place: mine >= 0 ? `${mine + 1} of ${siblings.length}` : undefined,
      onGo: go,
    };
  };

  const zoomed = useStaying(day);
  const torn = useStaying(wide ? null : thing);
  const drawn = useStaying(drawer);
  const leaf = torn.shown && leafOf(torn.shown.key);
  /** Beside the page: what was pressed, or the last thing done by the end of the month on show. */
  const hanging = (): LeafProps | null => {
    if (!wide) return null;
    if (thing) return leafOf(thing.key);
    const month = days.byMonth.get(page.key);
    const last = month?.at(-1) ?? (days.byDay.get(nearest(days, `${page.key.slice(0, 7)}-99`, -1) ?? '') ?? days.byDay.get(days.dates[0] ?? ''))?.at(-1);
    return last ? leafOf(last.key) : null;
  };

  const calendar = useInert(!!day || !!drawer || (!!thing && !wide));
  const zoom = useInert(!!thing && !wide);
  const beside = useInert(!!drawer);

  // On a phone the item's page takes the focus and gives it back by itself: letting go here would lose the way back.
  const active = focused || Platform.OS !== 'web';

  const near = useNear(turning.at, moving);
  const sheets = [...turning.sheets].sort(([a], [b]) => b - a);
  const low = Math.min(turning.at, turning.seen) - (moving && turning.at === turning.seen ? 1 : 0);
  const high = Math.max(turning.at, moving ? turning.seen + 1 : turning.seen);
  const nudged = useAnimatedStyle(() => ({ transform: [{ translateY: nudge.get() }] }));
  const dayPicked = wide && thing && thing.day !== 'undated' ? thing.day : undefined;
  const bare = all.length === 0;

  return (
    <View style={styles.wall}>
      <Wall width={width} height={height} page={box} />
      <View {...calendar} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Bar
          layout={layout}
          showing={chosen.size === 0 ? 'All lists' : chosen.size === 1 ? (all.find(({ collection }) => chosen.has(collection.id))?.collection.title ?? '') : `${chosen.size} lists`}
          filtered={chosen.size > 0}
          bare={bare}
          onLeave={() => step.close(onLeave)}
          onFilter={(event) => {
            opens(event);
            step.open({ kind: 'lists' });
          }}
          onAll={() => setPicked(new Set())}
        />
        <Under page={box} />
        <GestureDetector gesture={pan}>
          {/* The arrows and the name are in it too: a pull can begin on them as anywhere else on the page. */}
          <View
            ref={sheet}
            // In a browser this takes the finger from what it came down on, which stops looking pressed.
            onMoveShouldSetResponderCapture={() => dragged.current}
            style={[styles.stack, { left: box.x, top: box.y, width: box.w, height: box.h }]}>
            <Turners
              layout={layout}
              top={page.kind === 'board' ? boardTop(layout).row : titleTop(layout)}
              title={bare ? null : `${pageName(page)[0]!.toUpperCase()}${pageName(page).slice(1)}. Go to another month or year`}
              before={at > 0 ? pageName(pages[at - 1]!) : null}
              after={at < pages.length - 1 ? pageName(pages[at + 1]!) : null}
              onTurn={flip.by}
              onTitle={(event) => {
                opens(event);
                haptic.tap();
                step.open({ kind: 'months' });
              }}
              board={page.kind === 'board'}
            />
            <Animated.View style={[StyleSheet.absoluteFill, nudged]}>
              {sheets.map(([place, index]) => {
                const its = pages[index];
                const full = Math.abs(place - near) <= 1 || place === turning.at;
                if (!its) return null;
                const about = { layout, before: index > 0, after: index < pages.length - 1, actions };
                const board = its.kind === 'board' ? boards.find(({ year }) => year === its.year) : undefined;
                return (
                  <Sheet key={place} place={place} pos={pos} width={box.w} height={box.h} top={place === turning.seen}>
                    {!full && (place < low || place > high) ? <View style={styles.blank} />
                      : board ? <BoardPage {...about} board={board} all={all} onWrapped={onWrapped} onBook={onBook} />
                      : its.kind === 'month' ? (
                        <MonthPage
                          {...about} page={its} days={days} today={today} filtered={chosen.size > 0} bare={bare} passing={!full}
                          picked={dayPicked && monthOf(dayPicked) === its.key ? dayPicked : undefined}
                        />
                      ) : null}
                  </Sheet>
                );
              })}
            </Animated.View>
          </View>
        </GestureDetector>
        <Wire page={box} />
        {undated > 0 ? (
          <Pressable
            nativeID={dayId('undated')}
            accessibilityRole="button"
            accessibilityLabel={daySpoken(days, 'undated')}
            onPress={(event) => {
              const next = opening(days, 'undated');
              if (!next) return;
              opens(event);
              haptic.tap();
              const slip = { x: layout.clip.x, y: layout.clip.y - 50, w: 150, h: 44 };
              setFrom({ square: { ...slip, x: slip.x - box.x, y: slip.y - box.y }, thing: slip });
              take(next);
            }}
            style={({ pressed }) => [styles.slip, { left: layout.clip.x, top: layout.clip.y - 48, transform: [{ rotate: '-1deg' }, { translateY: pressed ? 2 : 0 }] }]}>
            <View style={styles.slipUnder} />
            <View style={styles.slipPaper}><Text maxFontSizeMultiplier={PAINTED} style={styles.slipText}>{undated.toLocaleString('en-GB')} with no date</Text></View>
            <View pointerEvents="none" style={styles.clip}><Clip /></View>
          </Pressable>
        ) : null}
      </View>

      {zoomed.shown ? (
        <View {...zoom} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          <DayZoom
            day={zoomed.shown.day}
            days={days}
            from={from.square}
            page={box}
            open={zoomed.open}
            active={active}
            alone={!wide}
            picked={wide ? thing?.key : undefined}
            before={zoomed.shown.day === 'undated' ? null : nearest(days, zoomed.shown.day, -1)}
            after={zoomed.shown.day === 'undated' ? null : nearest(days, zoomed.shown.day, 1)}
            onPick={(one, where, event) => {
              opens(event);
              setFrom((was) => ({ ...was, thing: where }));
              const next: Step = { kind: 'thing', day: dayOf(one), key: one.key };
              if (thing) step.swap(next);
              else step.open(next);
            }}
            onDay={(to) => {
              const next = opening(days, to);
              if (!next) return;
              reach(to);
              // Whatever of the last day was hanging beside it goes with it.
              if (thing) step.close(() => step.open(next));
              else step.swap(next);
            }}
            onBack={step.back}
            onGone={zoomed.gone}
          />
        </View>
      ) : null}

      {layout.leaf && !bare ? <View {...beside} pointerEvents="box-none" style={StyleSheet.absoluteFill}><HungLeaf box={layout.leaf} leaf={hanging()} onBack={steps.length ? step.back : undefined} /></View> : null}
      {leaf ? (
        <ThingLeaf
          {...leaf}
          from={from.thing}
          room={{ x: box.x + 6, y: Math.max(insets.top, 10) + 14, w: box.w - 12, h: box.y + box.h - Math.max(insets.top, 10) - 18 }}
          open={torn.open}
          active={active}
          onClose={step.back}
          onGone={torn.gone}
        />
      ) : null}

      {drawn.shown === 'lists' ? (
        <Drawer
          title="Which lists" line="Pick one or more. With none picked you see them all."
          open={drawn.open} active={active} wide={wide} height={height} bottom={insets.bottom} onClose={step.back} onGone={drawn.gone}
          foot={(
            <>
              <TextButton label="Show all lists" onPress={() => setPicked(new Set())} />
              <InkButton label={`See ${things(days.shown)}`} onPress={step.back} />
            </>
          )}>
          <PickLists
            all={all}
            picked={chosen}
            onPick={(id) => {
              const next = new Set(chosen);
              if (!next.delete(id)) next.add(id);
              setPicked(next);
            }}
          />
        </Drawer>
      ) : drawn.shown === 'months' ? (
        <Drawer title="Go to" name="Go to a month" open={drawn.open} active={active} wide={wide} height={height} bottom={insets.bottom} onClose={step.back} onGone={drawn.gone}>
          <PickMonth
            pages={pages} at={at} days={days}
            // Once the drawer is out of the way, so that the pages are seen to go.
            onPage={(index) => step.close(() => setTimeout(() => goTo.current(index), reduced ? 0 : DRAWER_GOES))}
          />
        </Drawer>
      ) : null}
    </View>
  );
}

const onWall = (at: Box, page: Box): Box => ({ ...at, x: at.x + page.x, y: at.y + page.y });

/** The sheets either side are drawn when there is time for it: after the first, and after each turn. */
function useNear(at: number, moving: boolean): number {
  const [near, setNear] = useState(NaN);
  useEffect(() => {
    if (moving) return;
    const timer = setTimeout(() => setNear(at), 60);
    return () => clearTimeout(timer);
  }, [at, moving]);
  return near;
}

function Bar({ layout, showing, filtered, bare, onLeave, onFilter, onAll }: {
  layout: WallLayout;
  /** Which lists, in as many words as there is room for. */
  showing: string;
  filtered: boolean;
  bare: boolean;
  onLeave: () => void;
  onFilter: (event: GestureResponderEvent) => void;
  onAll: () => void;
}) {
  const { bar, wide } = layout;
  return (
    <View style={[styles.bar, { top: bar.y, height: bar.h, paddingHorizontal: wide ? 24 : 6 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to Me"
        onPress={() => {
          haptic.tap();
          onLeave();
        }}
        style={({ pressed }) => [styles.corner, { opacity: pressed ? 0.5 : 1 }]}>
        <Arrow way="left" size={24} color={WALL.cream} />
      </Pressable>
      {bare ? null : (
        <View style={styles.filters}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Pick which lists. Showing ${showing}`}
            onPress={(event) => {
              haptic.tap();
              onFilter(event);
            }}
            style={({ pressed }) => [styles.filter, { opacity: pressed ? 0.5 : 1 }]}>
            <Markup inside={`<path d="M2 4H18M5 10H15M8 16H12" stroke="${WALL.cream}" stroke-width="2.2" stroke-linecap="round"/>`} width={20} height={20} box={[20, 20]} />
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.filterText}>{showing}</Text>
          </Pressable>
          {filtered ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Show all lists"
              onPress={() => {
                haptic.tap();
                onAll();
              }}
              style={({ pressed }) => [styles.corner, { opacity: pressed ? 0.5 : 1 }]}>
              <Cross color={WALL.cream} size={18} />
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

/**
 * What turns the pages and goes to another month. They lie over the page where
 * its arrows are printed, and do not go up with it, so they can be pressed as
 * fast as anyone likes and the keyboard stays where it was.
 */
function Turners({ layout, top, title, before, after, board, onTurn, onTitle }: {
  layout: WallLayout;
  top: number;
  title: string | null;
  before: string | null;
  after: string | null;
  board: boolean;
  onTurn: (by: number) => void;
  onTitle: (event: GestureResponderEvent) => void;
}) {
  const { page } = layout;
  const tall = Math.max(44, layout.title);
  const place = { top: top + (layout.title - tall) / 2, height: tall };
  const pressing = ({ pressed }: { pressed: boolean }) => ({ backgroundColor: pressed ? PRESSED : undefined });
  return (
    <View pointerEvents="box-none" style={styles.turners}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={before ? `Back to ${before}` : 'Nothing earlier'}
        aria-disabled={!before}
        onPress={() => onTurn(-1)}
        style={(state) => [styles.turner, place, { left: 0, width: ARROW }, before && pressing(state)]}
      />
      {title && !board ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={onTitle}
          style={(state) => [styles.turner, place, { left: ARROW + 4, width: page.w - ARROW * 2 - 8 }, pressing(state)]}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={after ? `On to ${after}` : 'This is the newest page'}
        aria-disabled={!after}
        onPress={() => onTurn(1)}
        style={(state) => [styles.turner, place, { left: page.w - ARROW, width: ARROW }, after && pressing(state)]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: WALL.paint, overflow: 'hidden' },
  stack: { position: 'absolute' },
  blank: { flex: 1, backgroundColor: PAGE.paper },
  bar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  corner: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  filters: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 10, flexShrink: 1 },
  filterText: { flexShrink: 1, fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: WALL.cream, textDecorationLine: 'underline' },
  turners: { ...StyleSheet.absoluteFill, zIndex: 1 },
  turner: { position: 'absolute', borderRadius: 4 },
  slip: { position: 'absolute', height: 48, justifyContent: 'flex-end' },
  slipUnder: { ...StyleSheet.absoluteFill, top: 6, backgroundColor: '#E9DFC4', transform: [{ rotate: '2deg' }, { translateX: 3 }] },
  slipPaper: { height: 44, justifyContent: 'center', backgroundColor: '#FFFDF6', paddingLeft: 48, paddingRight: 16, boxShadow: '1px 3px 6px rgba(10,16,12,0.4)' },
  slipText: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: PAGE.ink, textDecorationLine: 'underline' },
  clip: { position: 'absolute', left: 6, top: -4 },
});

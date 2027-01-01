import IconArrowsMaximize from '@tabler/icons-react-native/IconArrowsMaximize';
import IconFocusCentered from '@tabler/icons-react-native/IconFocusCentered';
import IconList from '@tabler/icons-react-native/IconList';
import IconMinus from '@tabler/icons-react-native/IconMinus';
import IconPlus from '@tabler/icons-react-native/IconPlus';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type FlatList, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasShortlist, type ItemView } from '@/core';
import { FlatMap } from '@/maps/canvas/FlatMap';
import { scratchMap } from '@/maps/dress/scratchMap';
import { Aside, FULL_MAP, SHOW_LIST, useFullMap, useWayBack } from '@/maps/fullMap';
import type { Size } from '@/maps/geo/projections';
import { doneColour } from '@/maps/pins/art';
import type { Scene } from '@/maps/scene';
import { printsOf, type PrintPlace } from '@/maps/prints/gather';
import { usePrints, type PrintLook } from '@/maps/prints/PrintLayer';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { useFormTab } from '../shared/tabs';
import { Card } from './Card';
import { Drawer } from './Drawer';
import { info } from './info';
import { layoutOf } from './metrics';
import type { Shape } from './Outline';
import { POSTER } from './palette';
import { CoinArt, Knob, LeafButton, Plaque, Rail } from './parts';
import { doneRows, todoRows, type DrawerRow, type Section } from './rows';
import { Sheet, type Snap } from './Sheet';
import { Toss, TOSS_MS } from './Toss';
import { useAtlas } from './useAtlas';
import { posterWords } from './wording';
import { BucketMark } from '@/ui/brand/BucketLoad';

const dress = scratchMap;
const RUB_MS = 1300;
const LOOK: PrintLook = {
  pin: (id) => doneColour(dress, id),
  badge: { fill: POSTER.card, ink: POSTER.goldPale, font: font.dmMono.medium },
};
const NO_FILTER = 'all' as const;

/**
 * Countries, and anything else with a place: the scratch-off poster of the
 * world. The map is the form. Drag it, pinch it, press a country for its
 * card; the key underneath lists every one, what is still to do first.
 */
export default function WorldMap(props: ListFormProps) {
  const { collection, items, todo, done, next, stats, actions, views } = props;
  const words = useMemo(() => posterWords(collection), [collection]);
  const tabs = useFormTab(props);
  const stage = useStageDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { full, gone, show: showFull } = useFullMap();
  // With the list there, and with the page given to the map. The poster itself is laid out once, for the first.
  const [shared, alone] = useMemo(() => {
    const edges = { top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left };
    return [layoutOf(stage, edges), layoutOf(stage, edges, true)];
  }, [stage, insets.top, insets.right, insets.bottom, insets.left]);
  const layout = full ? alone : shared;
  const { sheet: heights, panel } = layout;

  // ── What is showing ───────────────────────────────────────────────────────
  const [size, setSize] = useState<Size | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((was) => (was && was.width === width && was.height === height ? was : { width, height }));
  }, []);
  const [stands, setStands] = useState<Exclude<Snap, 'out'>>('half');
  const snap: Snap = full ? 'out' : stands;
  const setSnap = useCallback(
    (to: Snap) => {
      showFull(to === 'out');
      if (to !== 'out') setStands(to);
    },
    [showFull],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);
  const [cardHeight, setCardHeight] = useState(0);
  const [rubbingId, setRubbingId] = useState<string | null>(null);
  const [tossed, setTossed] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const selected = selectedId ? (byId.get(selectedId) ?? null) : null;
  const nextId = next?.id ?? null;

  // How much of the foot of the room is under something.
  const sheetCover = heights ? (snap === 'out' || snap === 'peek' ? heights[snap] : heights.half) : layout.margin.bottom;
  const cardCover = heights && selected && cardHeight > 0 ? cardHeight + layout.card.bottom : 0;
  const cover = heights ? (selected ? Math.max(cardCover, full ? heights.out : heights.peek) : sheetCover) : layout.margin.bottom;

  const atlas = useAtlas({ collection, items, layout: shared, now: layout, size, cover, reduced });
  const { scene, camera, world, model, show } = atlas;

  // ── The drawer ────────────────────────────────────────────────────────────
  const keepsShortlist = hasShortlist(collection);
  const shortlist = useMemo(() => props.shortlist ?? todo.filter((item) => item.shortlisted), [props.shortlist, todo]);
  const rest = useMemo(() => props.rest ?? todo.filter((item) => !item.shortlisted), [props.rest, todo]);
  const timeline = views?.find((view) => view.id === 'timeline');
  const others = useMemo(
    () =>
      layout.kind === 'wide'
        ? []
        : (views ?? [])
            .filter((view) => view.id !== 'list' && view.id !== 'timeline')
            .map((view) => (view.id === 'map' ? { ...view, label: 'Globe' } : view)),
    [views, layout.kind],
  );
  const { rows: todoList, sections } = useMemo(
    () => todoRows({ shortlist, rest, items, columns: layout.columns, words, keepsShortlist, how: info.howToTick }),
    [shortlist, rest, items, layout.columns, words, keepsShortlist],
  );
  const doneList = useMemo(() => doneRows({ done, columns: layout.columns, link: !!timeline }), [done, layout.columns, timeline]);
  const rows = tabs.tab === 'todo' ? todoList : doneList;
  const list = useRef<FlatList<DrawerRow>>(null);
  const colourOf = useCallback((id: string) => doneColour(dress, id), []);

  // ── Choosing a place ──────────────────────────────────────────────────────
  // The card is not measured until it is up: until then, allow for one of the usual height.
  const cardRoom = heights ? Math.max(cardCover, 300 + layout.card.bottom) : layout.margin.bottom;
  const choose = useCallback(
    (id: string | null, fly = true) => {
      setSelectedId(id);
      setPicked(false);
      setNotice(null);
      if (!id) return;
      haptic.step();
      if (fly) show(id, reduced ? 0 : 800, cardRoom);
    },
    [cardRoom, reduced, show],
  );
  const chooseItem = useCallback((item: ItemView) => choose(item.id), [choose]);
  const onSelect = useCallback(
    // A tap on the map shows the card and leaves the map where it is, unless the card would cover the place.
    (id: string | null) => {
      setSelectedId(id);
      setPicked(false);
      setNotice(null);
      if (id) {
        haptic.step();
        if (heights) show(id, reduced ? 0 : 520, cardRoom);
      }
    },
    [cardRoom, heights, reduced, show],
  );

  const flag = useCallback(
    (item: ItemView) => (item.shortlisted ? actions.unshortlist?.(item.id) : actions.shortlist?.(item.id)),
    [actions],
  );
  const onSection = useCallback(
    (section: Section) => {
      atlas.showAll(section.ids, reduced ? 0 : 900);
      if (section.at >= 0) list.current?.scrollToIndex({ index: section.at, animated: !reduced, viewPosition: 0 });
    },
    [atlas, reduced],
  );

  useWayBack(full, () => (selectedId ? choose(null) : showFull(false)));

  // ── Rubbing the leaf off ──────────────────────────────────────────────────
  const rub = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = useCallback((work: () => void, ms: number) => {
    timers.current.push(setTimeout(work, ms));
  }, []);
  const hasShape = useCallback(
    (id: string) => !!scene && [...scene.regions.values()].some((region) => region.item.id === id),
    [scene],
  );
  const startRub = useCallback(
    (id: string) => {
      const item = byId.get(id);
      if (!item || item.status === 'done' || rubbingId) return;
      setSelectedId(id);
      setPicked(false);
      if (reduced || !hasShape(id)) {
        // Nothing to rub: a bead, or a place with no outline. It simply turns.
        haptic.thud();
        actions.tick(id);
        return;
      }
      const flight = show(id, 600, cardRoom) ? 620 : 0;
      setRubbingId(id);
      rub.set(0);
      rub.set(withDelay(flight, withTiming(1, { duration: RUB_MS, easing: Easing.inOut(Easing.quad) })));
      // The rasp of the coin, once for each stroke across.
      for (let stroke = 0; stroke < 6; stroke++) later(haptic.step, flight + (RUB_MS * stroke) / 6);
      later(() => {
        setRubbingId(null);
        actions.tick(id);
      }, flight + RUB_MS + 40);
    },
    [actions, byId, cardRoom, hasShape, later, reduced, rub, rubbingId, show],
  );
  const reveal = useMemo(() => (rubbingId ? { id: rubbingId, progress: rub } : null), [rubbingId, rub]);

  // ── The coin ──────────────────────────────────────────────────────────────
  const sheetHeight = useSharedValue(heights ? heights.half : 0);
  const tossFrom = heights
    ? { x: layout.width - 96, y: layout.height - heights[snap === 'full' ? 'half' : snap] - 34 }
    : panel
      ? { x: panel.left + panel.width / 2, y: panel.top + 150 }
      : { x: layout.width - layout.tabs - 96, y: layout.height - insets.bottom - 40 };
  const tossTo = atlas.middle(cardRoom);
  const toss = useCallback(() => {
    const item = actions.pick('todo');
    if (!item) {
      setNotice(words.nothingLeft);
      haptic.warned();
      later(() => setNotice(null), 4200);
      return;
    }
    setNotice(null);
    setSelectedId(null);
    setPicked(false);
    if (snap === 'full') setSnap('half');
    haptic.tap();
    setTossed((count) => count + 1);
    const flight = reduced ? 0 : TOSS_MS;
    show(item.id, flight, cardRoom);
    later(() => {
      haptic.thud();
      setSelectedId(item.id);
      setPicked(true);
    }, flight + 90);
  }, [actions, cardRoom, later, reduced, setSnap, show, snap, words.nothingLeft]);

  // ── Photographs ───────────────────────────────────────────────────────────
  const printPlaces = useMemo(() => {
    const out: PrintPlace[] = [];
    for (const item of done) {
      const pictures = printsOf(item);
      const spot = pictures.length > 0 ? atlas.spots.get(item.id) : undefined;
      if (spot) out.push({ id: item.id, x: spot.x, y: spot.y, pictures });
    }
    return out;
  }, [done, atlas.spots]);
  const printMargin = useMemo(() => ({ ...layout.margin, bottom: cover }), [layout.margin, cover]);
  const prints = usePrints({ camera, places: printPlaces, look: LOOK, selectedId, margin: printMargin, onSelect: choose });

  // ── Drawing ───────────────────────────────────────────────────────────────
  const shape = useMemo(() => shapeOf(scene, selectedId), [scene, selectedId]);
  const offMap = !!selected && !!scene && !atlas.spots.has(selected.id);
  const mapReady = !!scene && !!size;
  const empty = items.length === 0;
  const finished = !empty && todo.length === 0;
  const nothing =
    tabs.tab === 'todo'
      ? empty
        ? { title: 'Nothing on the list yet', line: words.empty }
        : { title: words.finished, line: words.finishedLine }
      : { title: `Nothing ${words.done} yet`, line: 'Still all leaf. Somebody has to go first.' };

  const tossButton = (
    <LeafButton label={layout.kind === 'phone' ? words.tossShort : words.toss} spoken={words.toss} onPress={toss} icon={<CoinArt size={26} />} height={46} hint={`Chooses one that is ${words.todo}`} />
  );
  // Clear of the room above the bar that is there to get hold of it by.
  const tossRide = useAnimatedStyle(() => ({ bottom: sheetHeight.get() + 24 }));
  // As much of the line under the title as there is room for between the buttons.
  const room = Math.floor(((panel ? panel.width : layout.width - layout.tabs) - (!panel && timeline ? 196 : 148)) / (6.1 * grown(stage.fontScale, PAINTED)));
  const count = `${stats.done} of ${stats.total} ${words.done}`;
  const progress = [count, `${stats.percent}%`, finished ? words.finished : words.strap].reduce(
    (line, part) => (line === '' || `${line}  ·  ${part}`.length <= room ? (line === '' ? part : `${line}  ·  ${part}`) : line),
    '',
  );

  const drawer = (
    <Drawer
      tabs={tabs}
      words={words}
      rows={rows}
      sections={sections}
      columns={layout.columns}
      nextId={nextId}
      selectedId={selectedId}
      canShortlist={keepsShortlist && !!actions.shortlist}
      colourOf={colourOf}
      listRef={list}
      onChoose={chooseItem}
      onFlag={flag}
      onSection={onSection}
      timeline={timeline}
      others={others}
      bottomInset={heights ? insets.bottom : 0}
      nothing={nothing}
    />
  );

  const card = selected ? (
    <Card
      item={selected}
      words={words}
      shape={shape}
      colour={colourOf(selected.id)}
      isNext={selected.id === nextId}
      picked={picked}
      canShortlist={keepsShortlist && !!actions.shortlist}
      offMap={offMap}
      rubbing={rubbingId === selected.id}
      maxHeight={layout.card.maxHeight}
      onRub={() => startRub(selected.id)}
      onUndo={() => actions.untick(selected.id)}
      onOpen={() => actions.openItem(selected.id)}
      onFlag={() => flag(selected)}
      onMakeNext={() => actions.makeNext(selected.id)}
      onAgain={toss}
      onClose={() => choose(null)}
      onLayout={setCardHeight}
    />
  ) : null;

  // More than one line holds between the buttons: two smaller ones, in the same strip.
  const long = collection.title.length * 15 > (panel?.width ?? layout.width) - (panel ? 160 : timeline ? 212 : 168);
  const title = (
    <View style={styles.titles}>
      <Text accessibilityRole="header" numberOfLines={long ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={PAINTED} style={[styles.title, !panel && layout.width < 360 && styles.titleSmall, long && styles.titleLong]}>
        {collection.title.toUpperCase()}
      </Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.progress}>
        {empty ? words.strap : progress}
      </Text>
    </View>
  );

  return (
    <View style={styles.room}>
      {/* The bar the poster hangs from, and what is printed across its head. */}
      <View pointerEvents="box-none" style={[styles.head, { paddingTop: layout.railTop }]}>
        {/* The poster's title strip: the map slides under it, and under the bar. */}
        <View pointerEvents="none" style={[styles.band, { height: panel ? layout.railTop + 8 : layout.top }]}>
          {panel ? null : <View style={styles.bandRule} />}
        </View>
        <Rail width={layout.width} seed={2} />
        {panel ? null : (
          <View pointerEvents="box-none" style={[styles.headRow, { paddingRight: 6 + layout.tabs }]}>
            <ChromeButton kind="back" onPress={actions.back} color={POSTER.goldPale} background="rgba(13,21,41,0.72)" />
            {title}
            {timeline ? (
              <Knob icon={timeline.icon} label={words.years} onPress={timeline.onPress} />
            ) : null}
            <ChromeButton kind="add" onPress={actions.add} color={POSTER.goldPale} background="rgba(13,21,41,0.72)" />
            <ChromeButton kind="flip" onPress={actions.flip} color={POSTER.goldPale} background="rgba(13,21,41,0.72)" />
          </View>
        )}
      </View>

      {card ? (
        <Animated.View
          key={selectedId}
          entering={reduced ? FadeIn : FadeInDown.duration(240)}
          exiting={FadeOut.duration(120)}
          style={[styles.card, { left: layout.card.left, width: layout.card.width, bottom: layout.card.bottom }]}>
          {card}
        </Animated.View>
      ) : null}

      {heights ? (
        <>
          {selected ? null : (
            <Animated.View pointerEvents="box-none" style={[styles.ride, tossRide]}>
              {notice ? (
                <LiveText maxFontSizeMultiplier={PAINTED} style={styles.notice}>
                  {notice}
                </LiveText>
              ) : null}
              {empty || finished ? null : tossButton}
            </Animated.View>
          )}
          <Sheet snap={snap} onSnap={setSnap} heights={heights} width={layout.width} height={sheetHeight} reduced={reduced} hidden={!!selected && !full} gone={gone}>
            {drawer}
          </Sheet>
        </>
      ) : null}
      {shared.panel ? (
        <Aside away={full} gone={gone} travel={-shared.panel.left - shared.panel.width - 40} reduced={reduced} style={[styles.panel, { left: shared.panel.left, top: shared.panel.top, bottom: shared.panel.bottom, width: shared.panel.width }]}>
          <View style={styles.panelHead}>
            <ChromeButton kind="back" onPress={actions.back} color={POSTER.goldPale} />
            {title}
            <ChromeButton kind="add" onPress={actions.add} color={POSTER.goldPale} />
            <ChromeButton kind="flip" onPress={actions.flip} color={POSTER.goldPale} />
          </View>
          {empty || finished ? null : <View style={styles.panelToss}>{tossButton}</View>}
          {notice ? (
            <LiveText maxFontSizeMultiplier={PAINTED} style={[styles.notice, styles.panelNotice]}>
              {notice}
            </LiveText>
          ) : null}
          {drawer}
        </Aside>
      ) : null}
      {shared.panel && full && !selected && !empty && !finished ? <View pointerEvents="box-none" style={[styles.ride, { right: 14 + layout.tabs, bottom: insets.bottom + 24 }]}>{tossButton}</View> : null}

      {mapReady ? (
        <View style={[styles.whole, { left: layout.margin.left + 8, top: layout.top + 6 }]}>
          <Plaque
            icon={full ? IconList : IconArrowsMaximize}
            label={full ? SHOW_LIST : FULL_MAP}
            hint={full ? 'Brings the list back beside the map' : 'Gives the map the whole page'}
            onPress={() => showFull(!full)}
          />
        </View>
      ) : null}

      {mapReady ? (
        <View pointerEvents="box-none" style={[styles.knobs, { right: layout.knobs.right, top: layout.knobs.top }]}>
          <Knob icon={IconPlus} label="Zoom in" onPress={() => camera.zoomBy(1.8)} />
          <Knob icon={IconMinus} label="Zoom out" onPress={() => camera.zoomBy(1 / 1.8)} />
          <Knob icon={IconFocusCentered} label="Show the whole poster" onPress={atlas.fit} />
        </View>
      ) : null}

      {model.offMap.length > 0 && mapReady && !selected && layout.kind !== 'wide' && snap === 'peek' ? (
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.offMap, { bottom: (heights?.peek ?? 0) + 62 }]}>{model.offMap.length} with no place to pin: they are in the list</Text>
      ) : null}

      <View style={styles.map} onLayout={onLayout}>
        {world.status === 'failed' ? (
          <View style={styles.waiting}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.waitingTitle}>The poster would not unroll</Text>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.waitingText}>Its shapes could not be loaded. The list underneath is all there.</Text>
            <LeafButton label="Try again" onPress={atlas.retry} />
          </View>
        ) : mapReady ? (
          <FlatMap
            scene={scene}
            world={world.world}
            dress={dress}
            words={MAP_WORDS(words)}
            camera={camera}
            filter={NO_FILTER}
            selectedId={selectedId}
            nextId={nextId}
            reduced={reduced}
            margin={layout.margin}
            flourish={tossed}
            flourishDelay={reduced ? 0 : TOSS_MS}
            onSelect={onSelect}
            intercept={prints.intercept}
            reveal={reveal}
            onHold={startRub}
            smallUnder={7}>
            {prints.layer}
          </FlatMap>
        ) : (
          <View style={styles.waiting} accessibilityRole="progressbar" accessibilityLabel={words.loading}>
            <BucketMark size={96} dark />
            <Text maxFontSizeMultiplier={PAINTED} style={styles.waitingText}>{words.loading}</Text>
          </View>
        )}
      </View>

      <Toss count={tossed} from={tossFrom} to={tossTo} reduced={reduced} />
    </View>
  );
}

/** A thing's outline on the sheet, where it has one. */
function shapeOf(scene: Scene | null, id: string | null): Shape | null {
  if (!scene || !id) return null;
  for (const region of scene.regions.values()) if (region.item.id === id) return { d: region.d, box: region.main };
  return null;
}

/** The few words the map itself speaks, for a screen reader. */
const MAP_WORDS = (words: ReturnType<typeof posterWords>) => ({
  subtitle: () => '',
  progress: (done: number, total: number) => `${done} of ${total} ${words.done}`,
  done: words.Done,
  todo: words.todo,
  next: 'next',
  all: 'All',
  pick: words.toss,
  picked: words.tossed,
  again: words.tossAgain,
  makeNext: 'Make it next',
  nothingLeft: words.nothingLeft,
  loading: words.loading,
});

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: POSTER.wall, overflow: 'hidden' },
  map: { ...StyleSheet.absoluteFill },
  waiting: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28, paddingBottom: '40%' },
  waitingTitle: { fontFamily: font.jost.bold, fontSize: 18, lineHeight: 24, color: POSTER.cream, textAlign: 'center' },
  waitingText: { fontFamily: font.caveat.semibold, fontSize: 21, lineHeight: 25, color: POSTER.goldPale, textAlign: 'center' },
  // Written in the order it is read, the map last; these say what lies over what.
  head: { position: 'absolute', zIndex: 1, left: 0, right: 0, top: 0 },
  band: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: POSTER.wall, justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: POSTER.gold, boxShadow: '0px 3px 7px rgba(3,6,16,0.5)' },
  bandRule: { height: StyleSheet.hairlineWidth, marginBottom: 2.5, backgroundColor: 'rgba(232,207,134,0.5)' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingTop: 6 },
  titles: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  title: { fontFamily: font.jost.bold, fontSize: 16, lineHeight: 21, letterSpacing: 3.6, paddingLeft: 3.6, color: POSTER.goldPale, textAlign: 'center' },
  titleLong: { fontSize: 12.5, lineHeight: 15, letterSpacing: 1.7, paddingLeft: 1.7 },
  titleSmall: { fontSize: 13.5, letterSpacing: 2.2, paddingLeft: 2.2 },
  progress: { fontFamily: font.dmMono.medium, fontSize: 10, lineHeight: 15, letterSpacing: 0.2, color: POSTER.soft, textAlign: 'center' },
  knobs: { position: 'absolute', zIndex: 2 },
  whole: { position: 'absolute', zIndex: 2 },
  offMap: { position: 'absolute', zIndex: 2, left: 14, right: 150, fontFamily: font.caveat.semibold, fontSize: 17, lineHeight: 20, color: POSTER.goldPale },
  ride: { position: 'absolute', zIndex: 4, right: 12, left: 12, alignItems: 'flex-end', gap: 8 },
  notice: { fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 25, color: POSTER.marker, textAlign: 'right', paddingHorizontal: 5, textShadowColor: 'rgba(8,12,28,0.9)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  panel: { position: 'absolute', zIndex: 4, backgroundColor: POSTER.key, borderWidth: 1, borderColor: POSTER.rule, boxShadow: '0px 12px 30px rgba(0,0,0,0.5)' },
  panelHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingTop: 12, paddingBottom: 4 },
  panelToss: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 4 },
  panelNotice: { textAlign: 'left', paddingHorizontal: 16 },
  card: { position: 'absolute', zIndex: 5 },
});

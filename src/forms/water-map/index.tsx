import IconArrowsMaximize from '@tabler/icons-react-native/IconArrowsMaximize';
import IconFocusCentered from '@tabler/icons-react-native/IconFocusCentered';
import IconList from '@tabler/icons-react-native/IconList';
import IconMapPinPlus from '@tabler/icons-react-native/IconMapPinPlus';
import IconMinus from '@tabler/icons-react-native/IconMinus';
import IconPlus from '@tabler/icons-react-native/IconPlus';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type FlatList, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasShortlist, type ItemView } from '@/core';
import { Aside, FULL_MAP, SHOW_LIST, useFullMap, useWayBack } from '@/maps/fullMap';
import type { Size } from '@/maps/geo/projections';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { useFormTab } from '../shared/tabs';
import { Card } from './Card';
import { waterColour } from './chart/colour';
import { WaterChart, type Flood } from './chart/WaterChart';
import { Drawer } from './Drawer';
import { info } from './info';
import { layoutOf, SURFACE } from './metrics';
import { DRY, RING, WET } from './palette';
import { Knob, Lifebuoy, Slab } from './parts';
import { Placing } from './Placing';
import { doneRows, sectionsOf, todoRows, type DrawerRow, type Section } from './rows';
import { Surfacing, SURFACE_MS } from './Surfacing';
import { Depths, Shafts, Tide, type Level } from './Tide';
import { useChart } from './useChart';
import { chartWords } from './wording';
import { BucketMark } from '@/ui/brand/BucketLoad';

/** How long a water takes to fill. */
const DIVE_MS = 1350;

/** "0.02%", "3.4%", "41%": small shares keep the figures that make them more than nothing. */
function percentOf(share: number): string {
  const percent = share * 100;
  if (percent <= 0) return '0%';
  if (percent < 0.01) return 'under 0.01%';
  return `${percent < 1 ? percent.toFixed(2) : percent < 10 ? percent.toFixed(1) : Math.round(percent)}%`;
}

/**
 * Wild swims, and anything else with a place: a chart of the world on which
 * the water is the subject and the land the quiet ground. Every sea, gulf and
 * lake is a hollow, empty until it has been swum in and then full of its own
 * water. You are half under: the chart is above the line, the list in the
 * water below it.
 */
export default function WaterMap(props: ListFormProps) {
  const { collection, items, todo, done, next, stats, actions, views, places } = props;
  const words = useMemo(() => chartWords(collection), [collection]);
  const tabs = useFormTab(props);
  const stage = useStageDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { full, gone, show: showFull } = useFullMap();
  // With the list there, and with the page given to the chart. The sheet itself is laid out once, for the first.
  const [shared, alone] = useMemo(() => {
    const edges = { top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left };
    return [layoutOf(stage, edges), layoutOf(stage, edges, true)];
  }, [stage, insets.top, insets.right, insets.bottom, insets.left]);
  const layout = full ? alone : shared;
  const { tide: heights, panel } = layout;

  // ── What is showing ───────────────────────────────────────────────────────
  const [size, setSize] = useState<Size | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((was) => (was && was.width === width && was.height === height ? was : { width, height }));
  }, []);
  const [stands, setStands] = useState<Exclude<Level, 'out'>>('half');
  const level: Level = full ? 'out' : stands;
  const setLevel = useCallback(
    (to: Level) => {
      showFull(to === 'out');
      if (to !== 'out') setStands(to);
    },
    [showFull],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);
  const [cardHeight, setCardHeight] = useState(0);
  const [flood, setFlood] = useState<Flood | null>(null);
  const [surfaced, setSurfaced] = useState(0);
  const [splash, setSplash] = useState<{ count: number; x: number; y: number; delay: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [only, setOnly] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [placing, setPlacing] = useState(false);

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const selected = selectedId ? (byId.get(selectedId) ?? null) : null;
  const nextId = next?.id ?? null;

  // How much of the foot of the room is under something.
  const tideCover = heights ? (level === 'out' || level === 'peek' ? heights[level] : heights.half) - SURFACE / 2 : layout.margin.bottom;
  const cardCover = heights && selected && cardHeight > 0 ? cardHeight + layout.card.bottom : 0;
  const cover = placing ? layout.margin.bottom * (heights ? 0.2 : 1) : heights ? (selected ? Math.max(cardCover, full ? heights.out : heights.peek) : tideCover) : layout.margin.bottom;

  const say = useCallback(
    (item: ItemView) => `${item.title}, ${item.id === nextId ? 'next' : item.status === 'done' ? words.done : item.shortlisted ? 'on the shortlist' : words.todo}`,
    [nextId, words],
  );
  const chart = useChart({ items, nextId, selectedId, floodingId: flood?.id ?? null, layout: shared, now: layout, size, cover, reduced, say });
  const { camera, show } = chart;

  // ── The list ──────────────────────────────────────────────────────────────
  const keepsShortlist = hasShortlist(collection);
  const shortlist = useMemo(() => props.shortlist ?? todo.filter((item) => item.shortlisted), [props.shortlist, todo]);
  const rest = useMemo(() => props.rest ?? todo.filter((item) => !item.shortlisted), [props.rest, todo]);
  const { sections, of } = useMemo(() => sectionsOf(items, words.home), [items, words.home]);
  const others = useMemo(() => (layout.kind === 'wide' ? [] : (views ?? []).filter((view) => view.id !== 'list')), [views, layout.kind]);
  const todoList = useMemo(
    () => todoRows({ shortlist, rest, sections, of, columns: layout.columns, words, keepsShortlist, home: words.home, only, query, how: info.howToTick }),
    [shortlist, rest, sections, of, layout.columns, words, keepsShortlist, only, query],
  );
  const doneList = useMemo(() => doneRows({ done, columns: layout.columns, query, words }), [done, layout.columns, query, words]);
  const listed = tabs.tab === 'todo' ? todoList : doneList;
  const list = useRef<FlatList<DrawerRow>>(null);

  // ── Choosing a water ──────────────────────────────────────────────────────
  // The card is not measured until it is up: until then, allow for one of the usual height.
  const cardRoom = heights ? Math.max(cardCover, 290 + layout.card.bottom) : layout.margin.bottom;
  const choose = useCallback(
    (id: string | null, fly = true) => {
      setSelectedId(id);
      setPicked(false);
      setNotice(null);
      if (!id) return;
      haptic.step();
      if (fly) show(id, reduced ? 0 : 850, cardRoom);
    },
    [cardRoom, reduced, show],
  );
  const chooseItem = useCallback((item: ItemView) => choose(item.id), [choose]);
  const flag = useCallback((item: ItemView) => (item.shortlisted ? actions.unshortlist?.(item.id) : actions.shortlist?.(item.id)), [actions]);
  const onSection = useCallback(
    (section: Section | null) => {
      setOnly(section?.id ?? null);
      list.current?.scrollToOffset({ offset: 0, animated: false });
      if (section) chart.showAll(section.ids, reduced ? 0 : 900);
    },
    [chart, reduced],
  );

  useWayBack(full && !placing, () => (selectedId ? choose(null) : showFull(false)));

  // ── Going in ──────────────────────────────────────────────────────────────
  // The ring is held, and the water comes up for as long as it is: let go early and it runs back out.
  const under = useSharedValue(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const diving = useRef<{ id: string; run: number; held: boolean; timers: ReturnType<typeof setTimeout>[] } | null>(null);
  const runs = useRef(0);
  const [nudged, setNudged] = useState(false);
  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      diving.current?.timers.forEach(clearTimeout);
    },
    [],
  );
  const later = useCallback((work: () => void, ms: number) => {
    timers.current.push(setTimeout(work, ms));
  }, []);
  const dive = useCallback(
    (id: string, from?: { x: number; y: number }, held = false) => {
      const item = byId.get(id);
      if (!item || item.status === 'done' || diving.current) return;
      setSelectedId(id);
      setPicked(false);
      setNotice(null);
      setNudged(false);
      const place = chart.places.get(id);
      if (reduced || !place) {
        // Nothing to watch fill: it is simply done.
        haptic.thud();
        actions.tick(id);
        return;
      }
      // Pressed on the chart, the water comes in under the finger; from the card, from where its name is.
      const x = from?.x ?? place.x;
      const y = from?.y ?? place.y;
      const { box } = place;
      const reach = box ? Math.max(Math.hypot(box.x0 - x, box.y0 - y), Math.hypot(box.x1 - x, box.y0 - y), Math.hypot(box.x0 - x, box.y1 - y), Math.hypot(box.x1 - x, box.y1 - y)) * 1.04 : 1;
      const run = ++runs.current;
      under.set(0);
      setFlood({ id, d: place.d ?? '', inland: place.inland, x, y, reach, colour: waterColour(item), progress: under });
      under.set(withTiming(1, { duration: DIVE_MS, easing: Easing.inOut(Easing.quad) }));
      haptic.thud();
      const mine: ReturnType<typeof setTimeout>[] = [];
      // The water coming on, in pulses, until it closes over.
      for (let pulse = 1; pulse < 6; pulse++) mine.push(setTimeout(haptic.step, (DIVE_MS * pulse) / 6));
      mine.push(
        setTimeout(() => {
          diving.current = null;
          actions.tick(id);
          // If the tick is refused, the water goes back out.
          later(() => runs.current === run && setFlood(null), 1500);
        }, DIVE_MS + 40),
      );
      diving.current = { id, run, held, timers: mine };
    },
    [actions, byId, chart.places, later, reduced, under],
  );
  /** The finger came off before the water closed over. */
  const letGo = useCallback(() => {
    const now = diving.current;
    if (!now?.held) return;
    now.timers.forEach(clearTimeout);
    diving.current = null;
    under.set(withTiming(0, { duration: 300, easing: Easing.out(Easing.quad) }));
    setNudged(true);
    later(() => runs.current === now.run && setFlood(null), 320);
    later(() => setNudged(false), 2600);
  }, [later, under]);
  // The flood is the water until the list says so itself: no dry frame between the two.
  const flooded = flood ? byId.get(flood.id) : undefined;
  if (flood && (!flooded || flooded.status === 'done')) setFlood(null);

  const onTap = useCallback(
    (x: number, y: number) => {
      if (placing) return;
      const id = chart.hit(x, y);
      setSelectedId(id);
      setPicked(false);
      setNotice(null);
      if (id) {
        haptic.step();
        if (heights) show(id, reduced ? 0 : 520, cardRoom);
      }
    },
    [cardRoom, chart, heights, placing, reduced, show],
  );
  const onHold = useCallback(
    (x: number, y: number) => {
      if (placing) return;
      const id = chart.hit(x, y);
      const item = id ? byId.get(id) : undefined;
      if (!id || !item) return;
      // With motion turned down there is nothing to hold for: a long press only chooses.
      if (item.status === 'done' || reduced) choose(id, false);
      else dive(id, chart.locate(x, y) ?? undefined, true);
    },
    [byId, chart, choose, dive, placing, reduced],
  );

  // ── Coming up elsewhere ───────────────────────────────────────────────────
  const lastPick = useRef<string | null>(null);
  const surface = useCallback(() => {
    const narrowed = !!query.trim() || (tabs.tab === 'todo' && !!only);
    let item: ItemView | null;
    if (narrowed) {
      // Among what the list is showing: a part of the world, or whatever was searched for.
      const pool = listed.shown.length > 1 ? listed.shown.filter((one) => one.id !== lastPick.current) : listed.shown;
      item = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
    } else {
      item = actions.pick(tabs.tab === 'done' ? 'done' : 'todo');
    }
    if (!item) {
      setNotice(tabs.tab === 'done' ? words.noneDone : words.nothingLeft);
      haptic.warned();
      later(() => setNotice(null), 4200);
      return;
    }
    const { id } = item;
    lastPick.current = id;
    setNotice(null);
    setSelectedId(null);
    setPicked(false);
    if (level === 'full') setLevel('half');
    haptic.tap();
    setSurfaced((count) => count + 1);
    const flight = reduced ? 0 : SURFACE_MS;
    show(id, flight, cardRoom);
    const place = chart.places.get(id);
    if (place) setSplash((was) => ({ count: (was?.count ?? 0) + 1, x: place.x, y: place.y, delay: flight }));
    later(() => {
      haptic.thud();
      setSelectedId(id);
      setPicked(true);
    }, flight + 90);
  }, [actions, cardRoom, chart.places, later, level, listed.shown, setLevel, only, query, reduced, show, tabs.tab, words.noneDone, words.nothingLeft]);

  // ── A water of your own ───────────────────────────────────────────────────
  const target = chart.middle(heights ? 20 : layout.margin.bottom);
  // Clear of the slip over it, which is taller in larger letters.
  const [slipHeight, setSlipHeight] = useState(0);
  const targetY = heights ? Math.max(target.y, layout.top + 250, stage.fontScale > 1 ? layout.top + slipHeight + 44 : 0) : target.y;
  const drop = useCallback(
    (title: string, kind: string | null) => {
      const at = chart.locate(target.x, targetY);
      const id = places?.addPlace({
        title,
        ...(at ? { lat: Math.round(at.lat * 1e5) / 1e5, lng: Math.round(at.lng * 1e5) / 1e5 } : null),
        ...(words.home ? { group: 'Smaller waters', facts: kind ? { kind } : undefined } : null),
      });
      setPlacing(false);
      if (id) {
        setSelectedId(id);
        setPicked(false);
      }
    },
    [chart, places, target.x, targetY, words.home],
  );
  const where = useMemo(() => {
    // Said again whenever the chart comes to rest, so that the slip says where the ring is.
    const at = placing ? chart.locate(target.x, targetY, camera.settled) : null;
    if (!at) return '';
    const part = (value: number, plus: string, minus: string) => `${Math.abs(value).toFixed(2)}° ${value >= 0 ? plus : minus}`;
    return `${part(at.lat, 'N', 'S')}   ${part(at.lng, 'E', 'W')}`;
  }, [camera.settled, chart, placing, target.x, targetY]);

  // ── Drawing ───────────────────────────────────────────────────────────────
  const empty = items.length === 0;
  const finished = !empty && todo.length === 0;
  const offMap = !!selected && chart.status === 'ready' && !chart.places.has(selected.id);
  const nothing =
    tabs.tab === 'todo'
      ? empty
        ? { title: 'Nothing on the list yet', line: words.empty }
        : { title: words.finished, line: words.finishedLine }
      : { title: `Nothing ${words.done} yet`, line: words.noneDone };

  const share = useMemo(() => {
    if (!words.home) return '';
    let all = 0;
    let swum = 0;
    for (const item of items) {
      const area = typeof item.facts?.areaKm2 === 'number' ? item.facts.areaKm2 : 0;
      all += area;
      if (item.status === 'done') swum += area;
    }
    return all > 0 ? words.share(percentOf(swum / all)) : '';
  }, [items, words]);
  const count = `${stats.done} of ${stats.total} ${words.done}`;
  const room = Math.floor(((panel ? panel.width : layout.width - layout.tabs) - 144) / (6.4 * grown(stage.fontScale, PAINTED)));
  const progress = empty ? '' : finished ? words.finished : share && `${count}  ·  ${share}`.length <= room ? `${count}  ·  ${share}` : count;

  const tideHeight = useSharedValue(heights ? heights.half : 0);
  const riding = useAnimatedStyle(() => ({ bottom: tideHeight.get() + 26 }));

  const pickSays = tabs.tab === 'done' ? words.pickDone : words.pick;
  const ring =
    empty || (finished && tabs.tab === 'todo') ? null : (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={pickSays}
        accessibilityHint={words.pickHint}
        onPress={surface}
        style={({ pressed }) => [styles.ring, { opacity: pressed ? 0.75 : 1 }]}>
        <View style={styles.ringArt}>
          <Lifebuoy size={50} under={0.46} water={WET.surface} id="pick" />
        </View>
        <View style={styles.ringWords}>
          <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.ringText}>
            {pickSays}
          </Text>
        </View>
      </Pressable>
    );

  const drawer = (
    <Drawer
      tabs={tabs}
      words={words}
      rows={listed.rows}
      sections={sections}
      only={only}
      query={query}
      columns={layout.columns}
      nextId={nextId}
      selectedId={selectedId}
      canShortlist={keepsShortlist && !!actions.shortlist}
      listRef={list}
      onChoose={chooseItem}
      onFlag={flag}
      onSection={onSection}
      onQuery={setQuery}
      others={others}
      bottomInset={heights ? insets.bottom : 0}
      nothing={nothing}
      tight={shared.kind === 'phone'}
    />
  );

  const card = selected ? (
    <Card
      item={selected}
      words={words}
      colour={waterColour(selected)}
      region={sections.find((section) => section.id === of.get(selected.id))?.title ?? ''}
      isNext={selected.id === nextId}
      picked={picked}
      canShortlist={keepsShortlist && !!actions.shortlist}
      offMap={offMap}
      diving={flood?.id === selected.id ? under : null}
      maxHeight={layout.card.maxHeight}
      nudged={nudged}
      onDive={() => dive(selected.id)}
      onHoldStart={() => dive(selected.id, undefined, true)}
      onHoldEnd={letGo}
      onUndo={() => actions.untick(selected.id)}
      onOpen={() => actions.openItem(selected.id)}
      onFlag={() => flag(selected)}
      onMakeNext={() => actions.makeNext(selected.id)}
      onAgain={surface}
      onClose={() => choose(null)}
      onLayout={setCardHeight}
    />
  ) : null;

  const title = (
    <View style={styles.titles}>
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={PAINTED} style={[styles.title, !panel && layout.width < 360 && styles.titleSmall]}>
        {collection.title.toUpperCase()}
      </Text>
      {progress ? (
        <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.progress}>
          {progress.toUpperCase()}
        </Text>
      ) : null}
    </View>
  );

  const ready = chart.status === 'ready' && !!size;
  return (
    <View style={styles.room}>
      <View style={styles.map} onLayout={onLayout}>
        {chart.status === 'failed' ? (
          <View style={styles.waiting}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.waitingTitle}>{words.failed}</Text>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.waitingText}>Its outlines could not be fetched. The list underneath is all there.</Text>
            <Pressable accessibilityRole="button" onPress={chart.retry} style={styles.retry}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.retryText}>TRY AGAIN</Text>
            </Pressable>
          </View>
        ) : ready && size ? (
          <WaterChart
            size={size}
            ground={chart.ground}
            limits={chart.limits}
            lakes={chart.lakes}
            floors={chart.floors}
            tides={chart.tides}
            onLand={chart.onLand}
            camera={camera}
            reduced={reduced}
            wet={chart.wet}
            wetLakes={chart.wetLakes}
            shortSeas={chart.shortSeas}
            shortLakes={chart.shortLakes}
            selected={chart.selected}
            markers={chart.markers}
            names={chart.names}
            flood={flood}
            splash={splash}
            spoken={chart.spoken}
            onTap={onTap}
            onHold={onHold}
            onHoldEnd={letGo}
            onSpoken={choose}
          />
        ) : (
          <View style={styles.waiting} accessibilityRole="progressbar" accessibilityLabel={words.loading}>
            <BucketMark size={96} />
            <Text maxFontSizeMultiplier={PAINTED} style={styles.waitingText}>{words.loading}</Text>
          </View>
        )}
      </View>

      {/* The sky the chart lies under, and the title lettered across it. */}
      {panel ? null : (
        <View pointerEvents="box-none" style={[styles.head, { paddingTop: insets.top }]}>
          <LinearGradient pointerEvents="none" colors={[DRY.skyHigh, 'rgba(202,206,211,0.94)', 'rgba(216,213,210,0)']} locations={[0, 0.62, 1]} style={[styles.sky, { height: layout.top + 22 }]} />
          <View pointerEvents="box-none" style={[styles.headRow, { paddingRight: 6 + layout.tabs }]}>
            <ChromeButton kind="back" onPress={actions.back} color={DRY.ink} />
            {title}
            <ChromeButton kind="add" onPress={actions.add} color={DRY.ink} />
            <ChromeButton kind="flip" onPress={actions.flip} color={DRY.ink} />
          </View>
        </View>
      )}

      {ready && !placing ? (
        <View pointerEvents="box-none" style={[styles.knobs, { right: layout.knobs.right, top: layout.knobs.top }]}>
          <Knob icon={IconPlus} label="Zoom in" onPress={() => camera.zoomBy(1.9)} />
          <Knob icon={IconMinus} label="Zoom out" onPress={() => camera.zoomBy(1 / 1.9)} />
          <Knob icon={IconFocusCentered} label={words.whole} onPress={chart.fit} />
          {places ? (
            <Knob
              icon={IconMapPinPlus}
              label={words.dropPin}
              onPress={(event) => {
                opens(event);
                setSelectedId(null);
                setPlacing(true);
              }}
            />
          ) : null}
        </View>
      ) : null}

      {ready && !placing ? (
        <View style={[styles.knobs, { left: layout.margin.left + 8, top: layout.top + 8 }]}>
          <Slab
            icon={full ? IconList : IconArrowsMaximize}
            label={full ? SHOW_LIST : FULL_MAP}
            hint={full ? 'Brings the list back beside the map' : 'Gives the map the whole page'}
            onPress={() => showFull(!full)}
          />
        </View>
      ) : null}

      {chart.offMap > 0 && ready && !selected && !placing && heights && level === 'peek' ? (
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.offMap, { bottom: heights.peek + 40 }]}>{chart.offMap} with no place on the chart: they are in the list</Text>
      ) : null}

      {heights ? (
        <>
          <Tide level={level} onLevel={setLevel} heights={heights} width={layout.width} height={tideHeight} reduced={reduced} hidden={!!selected || placing} gone={gone || !shared.tide} afloat={ring}>
            {shared.tide ? drawer : null}
          </Tide>
          {selected || placing || !notice ? null : (
            <Animated.View pointerEvents="none" style={[styles.ride, riding]}>
              <LiveText maxFontSizeMultiplier={PAINTED} style={styles.notice}>
                {notice}
              </LiveText>
            </Animated.View>
          )}
        </>
      ) : null}
      {shared.panel ? (
        <Aside away={full} gone={gone} travel={-shared.panel.width - 24} reduced={reduced} style={[styles.panel, { left: shared.panel.left, top: shared.panel.top, bottom: shared.panel.bottom, width: shared.panel.width, paddingLeft: insets.left }]}>
          <View style={[styles.panelSky, { paddingTop: insets.top + 8 }]}>
            <ChromeButton kind="back" onPress={actions.back} color={DRY.ink} />
            {title}
            <ChromeButton kind="add" onPress={actions.add} color={DRY.ink} />
            <ChromeButton kind="flip" onPress={actions.flip} color={DRY.ink} />
          </View>
          <View style={styles.panelWater}>
            <Depths />
            <Shafts />
            <View style={styles.panelRing}>{ring}</View>
            {notice ? (
              <LiveText maxFontSizeMultiplier={PAINTED} style={[styles.notice, styles.panelNotice]}>
                {notice}
              </LiveText>
            ) : null}
            {drawer}
          </View>
        </Aside>
      ) : null}

      {placing ? (
        <>
          <View pointerEvents="none" style={[styles.target, { left: target.x - 32, top: targetY - 32 }]}>
            <Lifebuoy size={64} id="target" />
            <View style={styles.cross} />
            <View style={[styles.cross, styles.crossUp]} />
          </View>
          <Animated.View onLayout={(event) => setSlipHeight(Math.round(event.nativeEvent.layout.height))} entering={reduced ? FadeIn : FadeInDown.duration(220)} style={[styles.slip, panel ? { left: layout.card.left, width: layout.card.width, top: insets.top + 16 } : { left: 10, right: 10 + layout.tabs, top: layout.top + 4 }]}>
            <Placing words={words} where={where} onDrop={drop} onCancel={() => setPlacing(false)} />
          </Animated.View>
        </>
      ) : null}

      {card ? (
        <Animated.View
          key={selectedId}
          entering={reduced ? FadeIn : FadeInDown.duration(240)}
          exiting={FadeOut.duration(120)}
          style={[styles.card, { left: layout.card.left, width: layout.card.width, bottom: layout.card.bottom }]}>
          {card}
        </Animated.View>
      ) : null}

      <Surfacing count={surfaced} from={layout.height - (heights ? heights[level === 'full' ? 'half' : level] : 40)} width={layout.width} rise={Math.max(240, layout.height * 0.5)} reduced={reduced} />
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: DRY.sky, overflow: 'hidden' },
  map: { ...StyleSheet.absoluteFill },
  waiting: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28, paddingBottom: '40%' },
  waitingTitle: { fontFamily: font.cormorant.boldItalic, fontSize: 24, lineHeight: 28, color: DRY.ink, textAlign: 'center' },
  waitingText: { fontFamily: font.cormorant.semiboldItalic, fontSize: 18, lineHeight: 22, color: DRY.soft, textAlign: 'center' },
  retry: { minHeight: 44, paddingHorizontal: 18, justifyContent: 'center', borderRadius: 22, borderWidth: 1.4, borderColor: DRY.soft },
  retryText: { fontFamily: font.barlow.bold, fontSize: 13.5, letterSpacing: 1.3, color: DRY.ink },
  head: { position: 'absolute', left: 0, right: 0, top: 0 },
  sky: { position: 'absolute', left: 0, right: 0, top: 0 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingTop: 6 },
  titles: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  title: { fontFamily: font.barlow.bold, fontSize: 17, lineHeight: 21, letterSpacing: 3.4, paddingLeft: 3.4, color: DRY.ink, textAlign: 'center' },
  titleSmall: { fontSize: 14, letterSpacing: 1.4, paddingLeft: 1.4 },
  progress: { fontFamily: font.barlow.semibold, fontSize: 11.5, lineHeight: 15, letterSpacing: 1.5, color: DRY.soft, textAlign: 'center' },
  knobs: { position: 'absolute' },
  offMap: { position: 'absolute', left: 14, right: 70, fontFamily: font.cormorant.semiboldItalic, fontSize: 16, lineHeight: 19, color: DRY.soft },
  ring: { position: 'absolute', left: 12, top: 0, height: 56, flexDirection: 'row', alignItems: 'center', cursor: 'pointer' },
  ringArt: { width: 50, height: 50 },
  ringWords: { marginLeft: 8, marginTop: 26, paddingRight: 8 },
  ringText: { fontFamily: font.cormorant.boldItalic, fontSize: 18, lineHeight: 21, color: WET.cream, paddingRight: 4, textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
  ride: { position: 'absolute', right: 14, left: 14, alignItems: 'flex-end' },
  notice: { fontFamily: font.cormorant.boldItalic, fontSize: 19, lineHeight: 23, color: RING.redDeep, textAlign: 'right', paddingHorizontal: 5 },
  panel: { position: 'absolute', backgroundColor: WET.deep, borderRightWidth: 1, borderRightColor: DRY.coast, boxShadow: '3px 0px 14px rgba(40,50,62,0.3)' },
  panelSky: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingBottom: 30, backgroundColor: DRY.skyHigh },
  panelWater: { flex: 1 },
  panelRing: { position: 'absolute', left: 0, right: 0, top: -24, height: 56, zIndex: 2 },
  panelNotice: { color: RING.glow, textAlign: 'left', paddingHorizontal: 16, paddingTop: 34 },
  target: { position: 'absolute', width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  cross: { position: 'absolute', width: 16, height: 1.6, backgroundColor: DRY.ink },
  crossUp: { transform: [{ rotate: '90deg' }] },
  slip: { position: 'absolute' },
  card: { position: 'absolute' },
});

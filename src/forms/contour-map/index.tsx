import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Easing, useAnimatedReaction, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { hasShortlist, type ItemView } from '@/core';
import { useCamera } from '@/maps/canvas/useCamera';
import { FULL_MAP, SHOW_LIST, useFullMap, useWayBack } from '@/maps/fullMap';
import { clampView, type View as Look } from '@/maps/geo/view';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { useFormTab } from '../shared/tabs';
import { Compass } from './Compass';
import { Drawer } from './Drawer';
import { carriedTo, closeTo, layoutSheet, SHUT, type Layout } from './layout';
import { colour } from './palette';
import { HILL, sitesOf } from './parks';
import { onSheet } from './place';
import { openedBy, Row, ROW } from './Row';
import { SurveySheet } from './SurveySheet';
import { useColouring, type Painting } from './useColouring';
import { wording } from './wording';

const SPIN_MS = 2100;

/**
 * An old survey sheet of Britain. Each thing on the list is a nest of contours in
 * its real place, blank until it has been done and then coloured in by hand.
 */
export default function ContourMap(props: ListFormProps) {
  const { actions, collection, items, shortlist, rest, done, todo, next, stats } = props;
  const { width, height, fontScale } = useStageDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { full, gone, show: showFull } = useFullMap();
  // The sheet as it lies above its index (or beside it), and as large as the page.
  const [shared, alone] = useMemo(
    () => [layoutSheet(width, height, { top, bottom }, fontScale), layoutSheet(width, height, { top, bottom }, fontScale, true)],
    [width, height, top, bottom, fontScale],
  );
  const layout = full ? alone : shared;
  // From one to the other everything starts where it was in the room, and only then moves: until
  // it has arrived the sheet may be smaller than the page.
  const [came, setCame] = useState<{ to: Layout; as: Look; on: Look; arrived: boolean } | null>(null);
  const coming = came?.to === layout ? came : null;
  const loose = useMemo(() => ({ ...layout.limits, minK: 0.2, edge: undefined }), [layout]);
  const camera = useCamera(coming && !coming.arrived ? loose : layout.limits, coming?.as ?? layout.home, reduced);
  // The sheet is not told of each step of zoom on the way, only of where it stops.
  const { k, tx, ty, limits, moving, settled, flyTo, zoomBy, hold, rest: halt, current } = camera;
  const still = useMemo(
    () => ({ k, tx, ty, limits, moving, settled, level: 0, flyTo, zoomBy, hold, rest: halt, current }),
    [k, tx, ty, limits, moving, settled, flyTo, zoomBy, hold, halt, current],
  );
  const turnTo = (to: boolean) => {
    if (to === full) return;
    const [from, into] = [layout, to ? alone : shared];
    const as = carriedTo(camera.current(), from, into);
    // Moved in on something: that stays in the middle, as large as it was. Otherwise the whole sheet.
    const [x, y] = [(from.map.w / 2 - as.tx) / as.k, ((from.map.h - (from.beside || from.full ? 0 : 44)) / 2 - as.ty) / as.k];
    const on = camera.current().k > 1.06 && as.k > 1 ? { k: as.k, tx: into.map.w / 2 - x * as.k, ty: (into.map.h - (into.beside || into.full ? 0 : 44)) / 2 - y * as.k } : into.home;
    setCame({ to: into, as, on, arrived: false });
    showFull(to);
  };
  useEffect(() => {
    if (!coming || coming.arrived) return;
    const frame = requestAnimationFrame(() => flyTo(clampView(coming.on, coming.to.limits), reduced ? 0 : 420));
    const timer = setTimeout(() => setCame((was) => (was === coming ? { ...was, arrived: true } : was)), 520);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
    // Once for each time the page changes hands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coming]);
  const words = useMemo(() => wording(collection), [collection]);
  const tabs = useFormTab(props);

  // In the order the list was made, and not by what has been done, so that nothing changes places on the map.
  const ordered = useMemo(() => {
    const by = new Map(items.map((item) => [item.id, item]));
    const first = collection.items.flatMap(({ id }) => by.get(id) ?? []);
    const own = new Set(first.map(({ id }) => id));
    return [...first, ...items.filter(({ id }) => !own.has(id))];
  }, [items, collection.items]);
  const sites = useMemo(() => sitesOf(ordered, onSheet), [ordered]);
  const byId = useMemo(() => new Map(sites.map((site) => [site.item.id, site])), [sites]);
  const onMap = useMemo(() => new Set(byId.keys()), [byId]);

  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [tall, setTall] = useState(false);
  const [said, setSaid] = useState('');

  const washes = useCallback((id: string) => (byId.get(id)?.nest.rings.length ?? 3) + 1, [byId]);
  const finished = useCallback((id: string) => {
    actions.tick(id);
    setOpen(null);
    setPicked(null);
  }, [actions]);
  const colouring = useColouring(reduced, washes, finished);
  const painted = useMemo(() => new Set([...done.map(({ id }) => id), ...colouring.dry]), [done, colouring.dry]);

  // ── The compass, and the red ring it ends in ──────────────────────────────
  const needle = useSharedValue(24);
  const ring = useSharedValue(1);
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(spinTimer.current), []);
  const click = useCallback(() => haptic.step(), []);
  useAnimatedReaction(
    () => Math.floor(needle.get() / 90),
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(click);
    },
  );
  const ringed = spinning ? null : picked && byId.get(picked)?.item.status === 'todo' ? picked : next?.id ?? null;

  const drawRing = useCallback(() => {
    ring.set(0);
    ring.set(withTiming(1, { duration: reduced ? 1 : 700, easing: Easing.inOut(Easing.quad) }));
  }, [reduced, ring]);

  const go = useCallback((id: string, ms = 850) => {
    const site = byId.get(id);
    if (!site) return;
    const half = site.plain ? ([HILL * 1.6, HILL * 1.6] as const) : site.nest.size;
    flyTo(closeTo(layout, site.spot, half, site.plain ? 5 : Infinity), ms);
  }, [byId, flyTo, layout]);

  const spin = () => {
    if (spinning || colouring.active) return;
    const item = actions.pick(todo.length > 0 ? 'todo' : 'done');
    haptic.tap();
    if (!item) return;
    setPicked(null);
    setOpen(null);
    setTall(false);
    setSpinning(true);
    camera.flyTo(layout.home, 500);
    const site = byId.get(item.id);
    const { compass, origin, s } = layout;
    const middle = { x: compass.x + compass.size / 2, y: compass.y + compass.size / 2 };
    const bearing = site
      ? (Math.atan2(origin.x + site.spot.x * s - middle.x, middle.y - origin.y - site.spot.y * s) * 180) / Math.PI
      : 0;
    const from = needle.get();
    const turns = Math.ceil(from / 360) * 360 + 360 * 4 + ((bearing + 360) % 360);
    needle.set(reduced ? turns : withSequence(
      withTiming(turns + 13, { duration: SPIN_MS * 0.74, easing: Easing.out(Easing.cubic) }),
      withTiming(turns - 7, { duration: SPIN_MS * 0.12, easing: Easing.inOut(Easing.quad) }),
      withTiming(turns + 3, { duration: SPIN_MS * 0.08, easing: Easing.inOut(Easing.quad) }),
      withTiming(turns, { duration: SPIN_MS * 0.06, easing: Easing.out(Easing.quad) }),
    ));
    spinTimer.current = setTimeout(() => {
      haptic.thud();
      setSpinning(false);
      setPicked(item.id);
      setOpen(item.id);
      tabs.setTab(item.status);
      setSaid(words.landed(item));
      // Its card is about to come up over the foot of the sheet.
      if (full) go(item.id, 520);
      drawRing();
    }, reduced ? 200 : SPIN_MS + 60);
  };

  // ── Choosing one ──────────────────────────────────────────────────────────
  const setTab = useRef(tabs.setTab);
  useEffect(() => {
    setTab.current = tabs.setTab;
  });
  const choose = useCallback((item: ItemView) => {
    haptic.tap();
    setPicked(null);
    setTall(false);
    if (open === item.id) {
      setOpen(null);
      return;
    }
    setOpen(item.id);
    go(item.id);
  }, [go, open]);
  const tapped = useCallback((id: string | null) => {
    if (!id) {
      setOpen(null);
      return;
    }
    const site = byId.get(id);
    if (!site) return;
    haptic.tap();
    setPicked((was) => (was === id ? was : null));
    setTab.current(site.item.status);
    setOpen(id);
    go(id);
  }, [byId, go]);

  useWayBack(full, () => (open ? setOpen(null) : turnTo(false)));

  const { start } = colouring;
  const brushTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(brushTimer.current), []);
  const colourIn = useCallback((item: ItemView) => {
    setTall(false);
    const what: Painting = { id: item.id };
    if (!byId.has(item.id)) {
      // Nowhere on this sheet to paint: its own hills in the index are done instead.
      start(what);
      return;
    }
    go(item.id, 520);
    clearTimeout(brushTimer.current);
    brushTimer.current = setTimeout(() => start(what), reduced ? 0 : 560);
  }, [byId, go, reduced, start]);

  const next_ = useCallback((item: ItemView) => {
    actions.makeNext(item.id);
    setPicked(null);
    drawRing();
  }, [actions, drawRing]);
  const pencil = useCallback((item: ItemView) => {
    haptic.tap();
    if (item.shortlisted) actions.unshortlist(item.id);
    else actions.shortlist(item.id);
  }, [actions]);
  const rubOut = useCallback((item: ItemView) => {
    setOpen(null);
    actions.untick(item.id);
  }, [actions]);
  const openIt = useCallback((item: ItemView) => actions.openItem(item.id), [actions]);
  const spinAgain = useRef(spin);
  useEffect(() => {
    spinAgain.current = spin;
  });
  const again = useCallback(() => spinAgain.current(), []);
  const together = useMemo(() => actions.together && (() => {
    setPicked(null);
    actions.together?.();
  }), [actions]);

  const away = camera.settled.k > 1.06;
  const { compass, tools, chrome, map } = layout;
  // With the index away, whatever is chosen has its line of it on a card at the foot of the sheet.
  const chosen = full && open ? byId.get(open)?.item ?? items.find(({ id }) => id === open) : undefined;
  const cardH = chosen ? (ROW + openedBy(chosen, chosen.id === picked, onMap.has(chosen.id), layout.fontScale)) * layout.fontScale + 12 : 0;
  const slip = compass.size >= 100 ? words.pick.full : words.pick.short;
  return (
    <View style={styles.page}>
      <SurveySheet
        layout={layout} camera={still} sites={sites} painted={painted} colouring={colouring}
        title={words.title} tally={words.tally(painted.size, stats.total)} label={words.mapLabel(painted.size, stats.total)}
        ringed={ringed} word={ringed === next?.id ? 'next!' : 'this one!'} ring={ring} onTap={tapped} reduced={reduced}
      />
      <View pointerEvents="box-none" style={[styles.chrome, { top: chrome.top, left: layout.frame.x0 + 8, width: layout.frame.x1 - layout.frame.x0 - 16 }]}>
        <ChromeButton kind="back" color={colour.ink} background="rgba(247,240,222,.86)" onPress={actions.back} />
        <View style={styles.pair}>
          <ChromeButton kind="add" color={colour.ink} background="rgba(247,240,222,.86)" onPress={actions.add} />
          <ChromeButton kind="flip" color={colour.ink} background="rgba(247,240,222,.86)" onPress={actions.flip} />
        </View>
      </View>
      <Pressable
        accessibilityRole="button" accessibilityLabel={full ? SHOW_LIST : FULL_MAP}
        accessibilityHint={full ? 'Brings the index back' : 'Gives the map the whole page'}
        onPress={() => { haptic.tap(); turnTo(!full); }}
        style={({ pressed }) => [styles.whole, { left: layout.frame.x0 + 54, top: chrome.top - 2 }, pressed && { opacity: 0.6 }]}>
        <View style={styles.wholeSlip}>
          <Svg width={18} height={18} viewBox="0 0 18 18">
            <Path d={full ? 'M2 4H3M6 4H16M2 9H3M6 9H16M2 14H3M6 14H16' : 'M2.500 7V2.500H7M11 2.500H15.500V7M15.500 11V15.500H11M7 15.500H2.500V11'} fill="none" stroke={colour.ink} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.wholeText}>{full ? SHOW_LIST : FULL_MAP}</Text>
        </View>
      </Pressable>
      <View style={{ position: 'absolute', right: width - compass.x - compass.size, top: compass.y - cardH }}>
        <Compass size={compass.size} needle={needle} text={slip} label={words.pick.spoken} hint={`It chooses ${todo.length > 0 ? 'one that is still blank' : 'one to go back to'}`} onPress={spin} disabled={stats.total === 0} />
      </View>
      <View pointerEvents="box-none" style={[styles.tools, { left: tools.x, bottom: height - tools.y + cardH, top: undefined }]}>
        {away ? <Tool label="Show the whole sheet" d="M4 7L10 4.500L16 7L22 4.500V19L16 21.500L10 19L4 21.500ZM10 4.500V19M16 7V21.500" onPress={() => camera.flyTo(layout.home, 700)} /> : null}
        <Tool label="Closer" d={`${GLASS}M8 11H14M11 8V14`} onPress={() => camera.zoomBy(1.9)} />
        {away ? <Tool label="Farther" d={`${GLASS}M8 11H14`} onPress={() => camera.zoomBy(1 / 1.9)} /> : null}
      </View>
      <Drawer
        layout={shared} away={full} gone={gone} reduced={reduced} tabs={tabs} shortlist={shortlist} rest={rest} words={words} painted={painted} open={open} picked={picked}
        nextId={next?.id ?? null} onMap={onMap} pencils={hasShortlist(collection)} tall={tall} setTall={setTall} total={stats.total} bottom={bottom}
        onAdd={actions.add} onPress={choose} onColour={colourIn} onNext={next_} onOpen={openIt} onPencil={pencil} onRubOut={rubOut}
        onAgain={again} onTogether={together}
      />
      {chosen ? (
        <View style={[styles.card, { left: width < 360 ? 0 : 8, width: Math.min(460, width < 360 ? width : width - 16), bottom: bottom + 10 }]}>
          <Row
            item={chosen} words={words} painted={painted.has(chosen.id)} open picked={chosen.id === picked} next={chosen.id === next?.id}
            onMap={onMap.has(chosen.id)} pencils={hasShortlist(collection)} scale={layout.fontScale} wide={false}
            onPress={choose} onColour={colourIn} onNext={next_} onOpen={openIt} onPencil={pencil} onRubOut={rubOut} onAgain={again} onTogether={together}
          />
        </View>
      ) : null}
      <LiveText maxFontSizeMultiplier={PAINTED} style={[styles.said, { top: map.h }]}>{said}</LiveText>
    </View>
  );
}

/** A small key stuck to the corner of the sheet. */
/** A magnifying glass: a bare plus would read as the button that adds. */
const GLASS = 'M18 11A7 7 0 1 1 4 11A7 7 0 1 1 18 11M16 16L22 22';

function Tool({ label, d, onPress }: { label: string; d: string; onPress(): void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { haptic.tap(); onPress(); }} style={({ pressed }) => [styles.tool, pressed && { opacity: 0.6 }]}>
      <Svg width={36} height={36} viewBox="0 0 36 36">
        <Path d="M4.500 2.200L31.200 1.800Q34 2 34.200 5L33.800 31Q33.500 34 30.500 34.200L5 33.800Q2 33.500 1.800 30.500L2.200 5Q2.300 2.400 4.500 2.200Z" fill={colour.card} stroke={colour.ink} strokeWidth={0.9} />
        <Path d={d} transform="translate(5 5)" fill="none" stroke={colour.ink} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colour.paper, overflow: SHUT },
  chrome: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  pair: { flexDirection: 'row' },
  whole: { position: 'absolute', height: 44, justifyContent: 'center' },
  wholeSlip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: colour.card, borderWidth: 0.9, borderColor: colour.ink, borderRadius: 3 },
  wholeText: { fontFamily: font.fell.smallCaps, fontSize: 16, lineHeight: 20, color: colour.ink },
  card: { position: 'absolute', backgroundColor: colour.card, borderWidth: 1, borderColor: colour.ink, paddingVertical: 1, boxShadow: '0px 3px 10px rgba(60,42,16,.4)' },
  tools: { position: 'absolute' },
  tool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  said: { position: 'absolute', left: 0, width: 1, height: 1, opacity: 0 },
});

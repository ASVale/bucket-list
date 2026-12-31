import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Easing, useAnimatedReaction, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { hasShortlist, type ItemView } from '@/core';
import { useCamera } from '@/maps/canvas/useCamera';
import { LiveText } from '@/ui/a11y/Live';
import { PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { useFormTab } from '../shared/tabs';
import { Compass } from './Compass';
import { Drawer } from './Drawer';
import { closeTo, layoutSheet, SHUT } from './layout';
import { colour } from './palette';
import { HILL, sitesOf } from './parks';
import { onSheet } from './place';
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
  const layout = useMemo(() => layoutSheet(width, height, { top, bottom }, fontScale), [width, height, top, bottom, fontScale]);
  const camera = useCamera(layout.limits, layout.home, reduced);
  // The sheet is not told of each step of zoom on the way, only of where it stops.
  const { k, tx, ty, limits, moving, settled, flyTo, zoomBy, hold, rest: halt, current } = camera;
  const still = useMemo(
    () => ({ k, tx, ty, limits, moving, settled, level: 0, flyTo, zoomBy, hold, rest: halt, current }),
    [k, tx, ty, limits, moving, settled, flyTo, zoomBy, hold, halt, current],
  );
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
      drawRing();
    }, reduced ? 200 : SPIN_MS + 60);
  };

  // ── Choosing one ──────────────────────────────────────────────────────────
  const go = useCallback((id: string, ms = 850) => {
    const site = byId.get(id);
    if (!site) return;
    const half = site.plain ? ([HILL * 1.6, HILL * 1.6] as const) : site.nest.size;
    flyTo(closeTo(layout, site.spot, half, site.plain ? 5 : Infinity), ms);
  }, [byId, flyTo, layout]);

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
  return (
    <View style={styles.page}>
      <SurveySheet
        layout={layout} camera={still} sites={sites} painted={painted} colouring={colouring}
        title={words.title} tally={words.tally(painted.size, stats.total)} label={words.mapLabel(painted.size, stats.total)}
        ringed={ringed} word={ringed === next?.id ? 'next!' : 'this one!'} ring={ring} onTap={tapped} reduced={reduced}
      />
      <View pointerEvents="box-none" style={[styles.chrome, { top: chrome.top, left: layout.frame.x0 + 8, width: layout.frame.x1 - layout.frame.x0 - 16 }]}>
        <ChromeButton kind="back" color={colour.ink} background="rgba(247,240,222,.86)" onPress={actions.back} />
        <ChromeButton kind="flip" color={colour.ink} background="rgba(247,240,222,.86)" onPress={actions.flip} />
      </View>
      <View style={{ position: 'absolute', left: compass.x, top: compass.y }}>
        <Compass size={compass.size} needle={needle} label={words.spin} hint={`It chooses ${todo.length > 0 ? 'one that is still blank' : 'one to go back to'}`} onPress={spin} disabled={stats.total === 0} />
      </View>
      <View pointerEvents="box-none" style={[styles.tools, { left: tools.x, bottom: height - tools.y, top: undefined }]}>
        {away ? <Tool label="Show the whole sheet" d="M4 7L10 4.500L16 7L22 4.500V19L16 21.500L10 19L4 21.500ZM10 4.500V19M16 7V21.500" onPress={() => camera.flyTo(layout.home, 700)} /> : null}
        <Tool label="Closer" d="M13 6V20M6 13H20" onPress={() => camera.zoomBy(1.9)} />
        {away ? <Tool label="Farther" d="M6 13H20" onPress={() => camera.zoomBy(1 / 1.9)} /> : null}
      </View>
      <Drawer
        layout={layout} tabs={tabs} shortlist={shortlist} rest={rest} words={words} painted={painted} open={open} picked={picked}
        nextId={next?.id ?? null} onMap={onMap} pencils={hasShortlist(collection)} tall={tall} setTall={setTall} total={stats.total} bottom={bottom}
        onAdd={actions.flip} onPress={choose} onColour={colourIn} onNext={next_} onOpen={openIt} onPencil={pencil} onRubOut={rubOut}
        onAgain={again} onTogether={together}
      />
      <LiveText maxFontSizeMultiplier={PAINTED} style={[styles.said, { top: map.h }]}>{said}</LiveText>
    </View>
  );
}

/** A small key stuck to the corner of the sheet. */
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
  tools: { position: 'absolute' },
  tool: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  said: { position: 'absolute', left: 0, width: 1, height: 1, opacity: 0 },
});

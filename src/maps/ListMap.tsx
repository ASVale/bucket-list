import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ItemView } from '@/core';
import type { ListFormActions } from '@/forms/contract';
import { haptic } from '@/forms/shared/haptics';
import type { ListState } from '@/state/useList';
import type { FontName } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';
import { LiveText } from '@/ui/a11y/Live';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { opens, useModal } from '@/ui/a11y/useModal';
import { useLayout } from '@/ui/layout';

import { FlatMap } from './canvas/FlatMap';
import { Globe, type GlobeHandle } from './canvas/Globe';
import { useCamera } from './canvas/useCamera';
import { NoMap } from './chrome/NoMap';
import { Cartouche, Compass, Key, Knob, KnobStack, PillButton, ScaleBar, StackKnob } from './chrome/parts';
import { PlaceCard } from './chrome/PlaceCard';
import { PlaceList } from './chrome/PlaceList';
import { dressFor } from './dress';
import type { LngLat } from './geo/math';
import type { Size } from './geo/projections';
import { frameBox, type View as MapView, type ViewLimits } from './geo/view';
import { buildModel, passes, type Filter } from './model';
import { skPath } from './pins/SkiaArt';
import { buildScene, isWorldScene } from './scene';
import { useWorld } from './world/useWorld';
import { BucketMark } from '@/ui/brand/BucketLoad';

export interface ListMapProps {
  list: ListState;
  pick: ListFormActions['pick'];
  onBack(): void;
  onOpen(itemId: string): void;
  onMakeNext(itemId: string): void;
}

const PANEL = 364;
const UNIT: MapView = { k: 1, tx: 0, ty: 0 };
const NOWHERE: ViewLimits = { minK: 1, maxK: 1, content: { x0: 0, y0: 0, x1: 1, y1: 1 }, width: 1, height: 1 };

/**
 * The map of a list: one component for every list, dressed by the list's
 * form. Countries fill in on a globe or a flat sheet; places with a latitude
 * and longitude are pins on a sheet framed to hold them.
 */
export default function ListMap({ list, pick, onBack, onOpen, onMakeNext }: ListMapProps) {
  const { collection, items, next, stats } = list;
  const dress = dressFor(collection.formId);
  const { chrome, type } = dress;
  const layout = useLayout();
  const regular = layout.size === 'regular';
  const insets = useSafeAreaInsets();
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  // The title's plate is deeper in larger letters, and what hangs under it hangs lower.
  const lower = Math.round((text - 1) * 46);
  const reduced = useReducedMotion();

  const model = useMemo(() => buildModel(collection, items), [collection, items]);
  const regions = model.kind === 'regions';
  const words = useMemo(() => dress.words(collection.wording, regions ? 'regions' : 'pins'), [dress, collection.wording, regions]);
  const fontsReady = useFontsReady(
    useMemo(() => [type.title, type.label, type.strong, type.mono, ...(type.hand ? [type.hand] : [])] as FontName[], [type]),
  );

  const [size, setSize] = useState<Size | null>(null);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((was) => (was && was.width === width && was.height === height ? was : { width, height }));
  }, []);

  const [mode, setMode] = useState<'globe' | 'flat'>('globe');
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);
  const [flourish, setFlourish] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const sheet = useModal(() => setListOpen(false), { open: listOpen && !regular });
  const [notice, setNotice] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const world = useWorld(model.kind === 'none' || model.town ? null : isWorldScene(model) ? '110m' : '50m', attempt);
  const globe = regions && mode === 'globe';

  // The part of the map the title, the key and the buttons lie over.
  const margin = useMemo(
    () =>
      regular
        ? { top: 76 + lower, right: 64, bottom: 28 + insets.bottom, left: 16 }
        : { top: 66 + lower, right: 0, bottom: Math.round(150 * text) + insets.bottom, left: 0 },
    [regular, insets.bottom, lower, text],
  );
  // Three buttons, and two more where there is a globe to turn to.
  const clearTop = regular ? 0 : 68 + lower + 3 * 44 + (regions ? 2 * 44 + 10 : 0) + 8;
  const scene = useMemo(
    () => (size && model.kind !== 'none' ? buildScene(model, world.world, size, margin, clearTop) : null),
    [size, model, world.world, margin, clearTop],
  );
  const camera = useCamera(scene?.limits ?? NOWHERE, scene?.home ?? UNIT, reduced);
  const globeRef = useRef<GlobeHandle>(null);

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const selected = selectedId ? (byId.get(selectedId) ?? null) : null;
  const shown = useMemo(() => items.filter((item) => passes(filter, item)), [items, filter]);
  const nextId = next?.id ?? null;
  const startAt = useMemo<LngLat>(
    () => (next && typeof next.lng === 'number' && typeof next.lat === 'number' ? [next.lng, Math.max(-50, Math.min(50, next.lat))] : [12, 22]),
    [next],
  );

  /** Bring a place into view, clear of the card that describes it. */
  const showOnMap = useCallback(
    (item: ItemView, ms: number) => {
      if (globe) {
        const at = model.places.find((place) => place.item.id === item.id)?.at;
        const place: LngLat | null = at ?? (typeof item.lng === 'number' && typeof item.lat === 'number' ? [item.lng, item.lat] : null);
        if (place) globeRef.current?.flyTo(place, ms);
        return;
      }
      if (!scene) return;
      const clear = regular
        ? { top: 90, right: 80, bottom: 60, left: 40 }
        : { top: 80, right: 30, bottom: Math.round(250 * text) + insets.bottom, left: 30 };
      const node = scene.nodes.find((candidate) => candidate.id === item.id);
      const now = camera.current();
      if (node) {
        const close = scene.kind === 'town' ? 2.4 : scene.kind === 'world' ? 4 : 2.6;
        camera.flyTo(frameBox({ x0: node.x, y0: node.y, x1: node.x, y1: node.y }, scene.limits, clear, Math.max(now.k, close)), ms);
        return;
      }
      for (const region of scene.regions.values()) {
        if (region.item.id !== item.id) continue;
        const bounds = skPath(region.d)?.getBounds();
        if (!bounds) return;
        const box = { x0: bounds.x, y0: bounds.y, x1: bounds.x + bounds.width, y1: bounds.y + bounds.height };
        // Russia and its like span the sheet; frame the capital's side of them.
        const wide = bounds.width > scene.size.width * 0.5;
        camera.flyTo(
          wide
            ? frameBox({ x0: region.x, y0: region.y, x1: region.x, y1: region.y }, scene.limits, clear, 2.2)
            : frameBox(box, scene.limits, clear, 7),
          ms,
        );
        return;
      }
    },
    [camera, globe, insets.bottom, model.places, regular, scene, text],
  );

  const select = useCallback((id: string | null) => {
    setSelectedId(id);
    setPicked(false);
    setNotice(null);
    if (id) haptic.step();
  }, []);

  const choose = useCallback(
    (item: ItemView) => {
      setListOpen(false);
      if (model.offMap.some((off) => off.id === item.id)) {
        onOpen(item.id);
        return;
      }
      setSelectedId(item.id);
      setPicked(false);
      showOnMap(item, 800);
    },
    [model.offMap, onOpen, showOnMap],
  );

  const flight = reduced ? 0 : 1500;
  const roll = useCallback(() => {
    const item = pick('todo');
    if (!item) {
      setNotice(words.nothingLeft);
      haptic.warned();
      return;
    }
    setNotice(null);
    if (filter === 'done') setFilter('all');
    setSelectedId(item.id);
    setPicked(true);
    setFlourish((count) => count + 1);
    haptic.tap();
    showOnMap(item, flight);
  }, [filter, flight, pick, showOnMap, words.nothingLeft]);
  // The knock of landing, when the flight ends.
  useEffect(() => {
    if (flourish === 0) return;
    const timer = setTimeout(() => haptic.thud(), flight);
    return () => clearTimeout(timer);
  }, [flourish, flight]);

  const zoomBy = (factor: number) => (globe ? globeRef.current?.zoomBy(factor) : camera.zoomBy(factor));
  const fit = () => {
    if (globe) globeRef.current?.home();
    else if (scene) camera.flyTo(scene.whole, 600);
  };

  const title = collection.title;
  const subtitle = words.subtitle(title).replace(`${title} · `, '');
  const ready = fontsReady && size && (globe ? world.world : scene);

  const key = (
    <Key
      dress={dress}
      words={words}
      done={stats.done}
      total={stats.total}
      filter={filter}
      onFilter={setFilter}
      upright={regular}
      next={next ? { title: next.title, onPress: () => choose(next) } : null}
    />
  );
  const card = selected ? (
    <PlaceCard
      dress={dress}
      words={words}
      item={selected}
      isNext={selected.id === nextId}
      picked={picked}
      region={regions && model.regions.size > 0 && !model.places.some((place) => place.item.id === selected.id)}
      onOpen={() => onOpen(selected.id)}
      onMakeNext={() => {
        haptic.thud();
        onMakeNext(selected.id);
      }}
      onAgain={roll}
      onClose={() => select(null)}
    />
  ) : null;
  const pickButton = <PillButton dress={dress} label={words.pick} icon="pick" onPress={roll} />;
  const placeList = (
    <PlaceList dress={dress} words={words} items={shown} offMap={model.offMap} nextId={nextId} selectedId={selectedId} onSelect={choose} bottomInset={insets.bottom} />
  );
  const metres = scene ? scene.metresPerPoint / camera.settled.k : 0;

  return (
    <View style={[styles.page, { backgroundColor: dress.backdrop }]}>
      <StatusBar style={dress.statusBar} />
      <View style={styles.map} onLayout={onLayout}>
        {world.status === 'failed' ? (
          <NoMap
            title="The map would not unfold"
            body="Its shapes could not be loaded. Your list is fine; try again in a moment."
            action="Try again"
            onAction={() => setAttempt((count) => count + 1)}
          />
        ) : !ready ? (
          <View style={styles.waiting} accessibilityRole="progressbar" accessibilityLabel={words.loading}>
            <BucketMark size={96} dark={dress.statusBar === 'light'} />
            <Text maxFontSizeMultiplier={PAINTED} style={[styles.waitingText, { color: chrome.onBackdrop }]}>{words.loading}</Text>
          </View>
        ) : globe && world.world ? (
          <Globe
            ref={globeRef}
            world={world.world}
            size={size}
            margin={regular ? { ...margin, right: margin.left } : margin}
            dress={dress}
            regions={model.regions}
            dots={model.places}
            filter={filter}
            selectedId={selectedId}
            nextId={nextId}
            reduced={reduced}
            startAt={startAt}
            label={`Globe. ${words.progress(stats.done, stats.total)}. The list button gives every place as a list.`}
            onSelect={select}
          />
        ) : scene ? (
          <FlatMap
            scene={scene}
            world={world.world}
            dress={dress}
            words={words}
            camera={camera}
            filter={filter}
            selectedId={selectedId}
            nextId={nextId}
            reduced={reduced}
            margin={margin}
            flourish={flourish}
            flourishDelay={flight}
            onSelect={select}
          />
        ) : null}

        {/* The title and the way out. */}
        <View pointerEvents="box-none" style={[styles.head, regular && styles.headRegular]}>
          <Knob dress={dress} icon="back" label="Back to the list" onPress={onBack} />
          <View pointerEvents="none" style={styles.cartouche}>
            {fontsReady ? <Cartouche dress={dress} title={title} subtitle={subtitle} maxWidth={regular ? 420 : layout.width - 130} /> : null}
          </View>
          {regular ? null : (
            <Knob
              dress={dress}
              icon="list"
              label={`Every place as a list${model.offMap.length ? `, with ${model.offMap.length} not on the map` : ''}`}
              onPress={(event) => {
                opens(event);
                setListOpen(true);
              }}
            />
          )}
        </View>

        {ready ? (
          <>
            <View pointerEvents="box-none" style={[styles.controls, { top: (regular ? 78 : 68) + lower }]}>
              {regions ? (
                <KnobStack dress={dress}>
                  <StackKnob dress={dress} icon="globe" label="Globe" selected={mode === 'globe'} onPress={() => setMode('globe')} />
                  <StackKnob dress={dress} icon="sheet" label="Flat map" selected={mode === 'flat'} onPress={() => setMode('flat')} />
                </KnobStack>
              ) : null}
              <KnobStack dress={dress}>
                <StackKnob dress={dress} icon="plus" label="Zoom in" onPress={() => zoomBy(1.8)} />
                <StackKnob dress={dress} icon="minus" label="Zoom out" onPress={() => zoomBy(1 / 1.8)} />
                <StackKnob dress={dress} icon="fit" label={globe ? 'Turn the globe back' : 'Fit everything'} onPress={fit} />
              </KnobStack>
            </View>

            {!globe && scene ? (
              <View pointerEvents="none" style={[styles.rose, { top: (regular ? 84 : 72) + lower }]}>
                <Compass color={scene.kind === 'town' ? dress.sheet.coast : (dress.sheet.seaInk ?? dress.sheet.coast)} paper={scene.kind === 'town' ? dress.town.ground : dress.sheet.sea} size={regular ? 50 : 40} />
              </View>
            ) : null}

            {regular ? (
              !globe && scene ? (
                <View pointerEvents="none" style={[styles.scaleRegular, { bottom: 18 + insets.bottom }]}>
                  <ScaleBar metresPerPoint={metres} color={dress.sheet.seaInk ?? dress.sheet.coast} paper={dress.sheet.sea} font={type.mono} maxLength={130} />
                </View>
              ) : null
            ) : (
              <View pointerEvents="box-none" style={[styles.foot, { paddingBottom: 10 + insets.bottom }]}>
                {card ? (
                  <Animated.View key={selectedId} entering={reduced ? FadeIn : FadeInDown.duration(260)} exiting={FadeOut.duration(120)}>
                    {card}
                  </Animated.View>
                ) : (
                  <>
                    <View pointerEvents="box-none" style={styles.footRow}>
                      <View pointerEvents="none" style={styles.scale}>
                        {!globe && scene ? (
                          <ScaleBar metresPerPoint={metres} color={dress.sheet.seaInk ?? dress.sheet.coast} paper={dress.sheet.sea} font={type.mono} maxLength={Math.min(110, layout.width * 0.26)} />
                        ) : null}
                      </View>
                      <View style={styles.pick}>{pickButton}</View>
                    </View>
                    {notice ? (
                      <LiveText says={notice} maxFontSizeMultiplier={PAINTED} style={[styles.notice, { fontFamily: type.label, color: chrome.ink, backgroundColor: chrome.card, borderColor: chrome.edge }]}>
                        {notice}
                      </LiveText>
                    ) : null}
                    {key}
                  </>
                )}
              </View>
            )}
          </>
        ) : null}

        {listOpen && !regular ? (
          <Animated.View {...sheet} aria-label="Every place as a list" entering={reduced ? FadeIn : FadeInDown.duration(240)} exiting={FadeOut.duration(140)} style={[styles.sheet, { backgroundColor: chrome.card }]}>
            <View style={[styles.sheetHead, { borderBottomColor: chrome.edge }]}>
              <View style={styles.sheetTitle}>
                <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" numberOfLines={text > 1 ? 2 : 1} style={{ fontFamily: type.title, fontSize: 19, lineHeight: 24, color: chrome.ink }}>
                  {title}
                </Text>
                <Text maxFontSizeMultiplier={PAINTED} style={{ fontFamily: type.label, fontSize: 13, lineHeight: 17, color: chrome.soft }}>{words.progress(stats.done, stats.total)}</Text>
              </View>
              <Knob dress={dress} icon="close" label="Back to the map" onPress={() => setListOpen(false)} style={styles.flat} />
            </View>
            {placeList}
          </Animated.View>
        ) : null}
      </View>

      {regular ? (
        <View style={[styles.panel, { backgroundColor: chrome.card, borderLeftColor: chrome.edge, paddingBottom: insets.bottom }]}>
          <View style={styles.panelTop}>
            {key}
            {pickButton}
            {notice ? (
              <LiveText says={notice} maxFontSizeMultiplier={PAINTED} style={{ fontFamily: type.label, fontSize: 14, lineHeight: 20, color: chrome.ink }}>
                {notice}
              </LiveText>
            ) : null}
            {card ? (
              <Animated.View key={selectedId} entering={FadeIn.duration(180)}>
                {card}
              </Animated.View>
            ) : (
              <Text maxFontSizeMultiplier={PAINTED} style={{ fontFamily: type.label, fontSize: 13.5, lineHeight: 19, color: chrome.soft }}>
                Tap a place on the map, or pick one from the list below.
              </Text>
            )}
          </View>
          <View style={[styles.panelList, { borderTopColor: chrome.edge }]}>{placeList}</View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row' },
  map: { flex: 1, overflow: 'hidden' },
  waiting: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24 },
  waitingText: { fontSize: 15, lineHeight: 21, textAlign: 'center', opacity: 0.8 },
  head: { position: 'absolute', left: 10, right: 10, top: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headRegular: { left: 16, top: 16, right: 16 },
  cartouche: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  controls: { position: 'absolute', right: 10, gap: 10 },
  rose: { position: 'absolute', left: 14 },
  foot: { position: 'absolute', left: 10, right: 10, bottom: 0, gap: 8 },
  footRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  scale: { paddingLeft: 4, paddingBottom: 2 },
  scaleRegular: { position: 'absolute', left: 20 },
  pick: { flexShrink: 1, boxShadow: '0 3px 10px rgba(0,0,0,0.28)', borderRadius: 12 },
  notice: { fontSize: 14, lineHeight: 20, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderRadius: 8 },
  sheet: { ...StyleSheet.absoluteFill },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  sheetTitle: { flex: 1 },
  flat: { boxShadow: 'none' },
  panel: { width: PANEL, borderLeftWidth: 1 },
  panelTop: { padding: 16, gap: 12 },
  panelList: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth },
});

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasShortlist } from '@/core';
import type { Direction } from '@/data/terrain/lakes';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { useFormTab } from '../shared/tabs';
import { Book } from './Book';
import { Card } from './Card';
import { ChaseButton, Deck, type GuideTally } from './Deck';
import { layoutFor, TABS_H, type Layout } from './metrics';
import { Names } from './Names';
import { paper, sky } from './palette';
import { project } from './range/eye';
import { topUnder, viewOf, viewOfGroup } from './range/find';
import type { Standing } from './range/mesh';
import { acrossOf, depthOf, widthOf, type Range } from './range/model';
import { Skyline, type Mark } from './Skyline';
import { useFlight } from './useFlight';
import { useRange } from './useRange';
import { GUIDES, wording } from './wording';

/** How far in front of the first ridge the eye stands when the list is opened: the whole range, layer behind layer. */
const STAND_BACK = -9000;

const markOf = (range: Range | null, id: string | null): Mark | null => {
  const place = range && id ? range.places[id] : undefined;
  return place ? { across: acrossOf(place.column), depth: depthOf(place.band), heightM: place.heightM } : null;
};

/**
 * Where made-up hills are first looked at from: the next one in the middle of
 * what the book leaves of the picture, or as near to that as has hills, and not
 * the bare plain past the last of them, on both sides of it.
 */
function facing(range: Range, ahead: Mark | null, { beside, column, book, lens }: Layout): number {
  const tops = Object.values(range.places).map((place) => acrossOf(place.column));
  const [first, last] = [Math.min(...tops), Math.max(...tops)];
  const [left, right] = beside ? [column.left, book.left] : [0, lens.width];
  const perPixel = ((ahead?.depth ?? depthOf(range.bands / 2)) - STAND_BACK) / lens.focal;
  const half = ((right - left) / 2) * perPixel * 0.8;
  const middle = (first + last) / 2;
  const x = last - first < half * 2 ? middle : Math.min(last - half, Math.max(first + half, ahead?.across ?? middle));
  return x + (lens.width / 2 - (left + right) / 2) * perPixel;
}

export default function FellSkyline(props: ListFormProps) {
  const { collection, items, todo, shortlist, rest, done, next, stats, actions } = props;
  const { width, height, column, fontScale } = useStageDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { title, wording: said } = collection;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the words depend on what the list calls things, not on which object says so
  const w = useMemo(() => wording(collection), [collection.id, title, said.noun, said.done, said.todo]);
  const layout = useMemo(() => layoutFor(width, height, insets, column, grown(fontScale, PAINTED)), [width, height, insets, column, fontScale]);
  const keepsList = hasShortlist(collection);
  // A long name is lettered smaller, to go in whole between the buttons.
  const nameSize = Math.max(15, Math.min(width < 350 ? 16.5 : 23, (layout.column.width - 156) / (title.length * 0.47)));

  const tabs = useFormTab(props);
  const [flying, setFlying] = useState(false);
  const [direction, setDirection] = useState<Direction>('north');
  const ground = useRange(items, w.home, direction);
  const { range, real, outlineOf } = ground;

  const byId = useMemo(() => new Map(items.map((item) => [item.id, item] as const)), [items]);
  const standing = useMemo<Standing>(
    () => ({
      done: new Set(done.map((item) => item.id)),
      // Where everything is on the list, a flag on every top would say nothing.
      flagged: new Set(keepsList ? shortlist.map((item) => item.id) : []),
      next: next?.id ?? null,
    }),
    [done, shortlist, next, keepsList],
  );

  const chosen = useSharedValue<Mark | null>(null);
  const ring = useSharedValue(0);
  const beamAt = useSharedValue<Mark | null>(null);
  const beam = useSharedValue(0);
  const veil = useSharedValue(0);
  const sink = useSharedValue(0);

  const [picked, setPicked] = useState<string | null>(null);
  const [beamed, setBeamed] = useState(false);
  const pickedItem = picked ? (byId.get(picked) ?? null) : null;

  // ── The eye ───────────────────────────────────────────────────────────────
  const tapped = useRef<(x: number, y: number) => void>(() => {});
  const onTap = useCallback((x: number, y: number) => tapped.current(x, y), []);
  const flight = useFlight(
    range,
    layout.lens,
    { x: 0, z: STAND_BACK, zoom: 1, horizon: layout.reading.horizon, drop: layout.reading.drop },
    reduced,
    onTap,
  );

  // New ground (the list has just opened, or been turned to another quarter): stand somewhere sensible on it.
  const stoodOn = useRef<string | null>(null);
  const keep = useRef<string | null>(null);
  const nextId = next?.id ?? null;
  useEffect(() => {
    if (!range || stoodOn.current === range.key) return;
    const first = stoodOn.current === null;
    stoodOn.current = range.key;
    if (first) {
      const ahead = markOf(range, nextId);
      flight.flyTo({ x: range.direction ? (ahead?.across ?? widthOf(range) / 2) : facing(range, ahead, layout), z: STAND_BACK, zoom: 1 }, 0);
    } else {
      // Turned round: whatever was being looked at is looked at still, from its other side.
      const to = keep.current ? viewOf(range, keep.current, Math.max(1.3, flight.zoom.get())) : null;
      flight.flyTo(to ?? { x: widthOf(range) / 2, z: STAND_BACK, zoom: 1 }, 0);
    }
    veil.set(reduced ? 0 : withTiming(0, { duration: 480 }));
  }, [range, nextId, flight, veil, reduced, layout]);

  // The picture is composed for the page it shares: under the header and over the book, or all of the room.
  // A card that comes up from the foot of the page takes the book's place, and the picture makes room for it as it does for the book.
  const beside = layout.beside;
  const whole = flying && (beside || !picked);
  useEffect(() => {
    const to = whole ? layout.flying : layout.reading;
    flight.compose(to.horizon, to.drop);
  }, [whole, layout, flight]);
  useEffect(() => {
    sink.set(reduced ? (flying ? 1 : 0) : withTiming(flying ? 1 : 0, { duration: 460, easing: Easing.inOut(Easing.cubic) }));
  }, [flying, sink, reduced]);

  // The ring round whichever one's card is up.
  useEffect(() => {
    const mark = markOf(range, picked);
    if (mark) {
      chosen.set(mark);
      ring.set(0);
      ring.set(reduced ? 1 : withTiming(1, { duration: 420, easing: Easing.out(Easing.back(2)) }));
    } else {
      ring.set(reduced ? 0 : withTiming(0, { duration: 200 }));
    }
  }, [range, picked, chosen, ring, reduced]);

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = useCallback((work: () => void, ms: number) => void timers.current.push(setTimeout(work, ms)), []);
  const forget = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  useEffect(() => forget, [forget]);

  const close = useCallback(() => {
    setPicked(null);
    setBeamed(false);
    beam.set(reduced ? 0 : withTiming(0, { duration: 320 }));
  }, [beam, reduced]);

  // Where the book and the card stand beside the picture, "in front of the eye" is the middle of what is left between them.
  const aside = layout.beside
    ? layout.lens.width / 2 - (layout.card.left + layout.card.width + (flying ? layout.column.left + layout.column.width : layout.book.left)) / 2
    : 0;
  const before = useCallback(
    (id: string, zoom: number) => {
      // The page as it will be composed with that card up.
      const stage = flying && layout.beside ? layout.flying : layout.reading;
      const foot = layout.beside ? layout.height - 90 : layout.book.top - 26;
      const to = range ? viewOf(range, id, zoom, { ...layout.lens, ...stage, foot }) : null;
      if (!range || !to) return null;
      const ahead = depthOf(range.places[id].band) - to.z;
      return { ...to, x: to.x + (aside * ahead) / (layout.lens.focal * to.zoom) };
    },
    [range, aside, flying, layout],
  );

  const open = useCallback(
    (id: string, how: { fly: boolean; beamed?: boolean }) => {
      setPicked(id);
      setBeamed(!!how.beamed);
      if (!how.beamed) beam.set(reduced ? 0 : withTiming(0, { duration: 320 }));
      const to = how.fly ? before(id, Math.max(1.5, flight.zoom.get())) : null;
      if (to) flight.flyTo(to, 1100);
    },
    [before, flight, beam, reduced],
  );
  const openFromList = useCallback(
    (id: string) => {
      forget();
      open(id, { fly: true });
    },
    [open, forget],
  );

  useEffect(() => {
    tapped.current = (x, y) => {
      if (!range) return;
      forget();
      const id = topUnder(range, flight.eye(), layout.lens, x, y, 40, picked);
      if (id) {
        haptic.tap();
        open(id, { fly: true });
      } else close();
    };
  }, [range, flight, layout.lens, picked, open, close, forget]);

  // ── Turning to another quarter ────────────────────────────────────────────
  const turn = useCallback(
    (to: Direction) => {
      if (!range) return;
      forget();
      const eye = flight.eye();
      keep.current = picked ?? topUnder(range, eye, layout.lens, layout.lens.width / 2, eye.horizon + eye.drop * 0.4, 320);
      if (reduced) return setDirection(to);
      // Cloud comes across, and clears on the other view.
      veil.set(withTiming(1, { duration: 230 }));
      later(() => setDirection(to), 240);
    },
    [range, flight, layout.lens, picked, reduced, veil, later, forget],
  );

  // ── The randomiser: a sunbeam that wanders, and stops ─────────────────────
  const { pick, together } = actions;
  const chase = useCallback(() => {
    forget();
    const found = pick();
    if (!found) return;
    const mark = markOf(range, found.id);
    if (!range || !mark || reduced) {
      beamAt.set(mark);
      beam.set(mark ? 1 : 0);
      open(found.id, { fly: true, beamed: true });
      return;
    }
    setPicked(null);
    setBeamed(false);
    // Over a few tops that can be seen from here first.
    const eye = flight.eye();
    const { lens } = layout;
    const inSight = Object.keys(range.places).filter((id) => {
      if (id === found.id) return false;
      const place = range.places[id];
      const spot = project(eye, lens.focal, lens.width, acrossOf(place.column), depthOf(place.band), place.heightM);
      return spot.shown > 0.6 && spot.x > 16 && spot.x < lens.width - 16 && spot.y > 70 && spot.y < eye.horizon + eye.drop + 60;
    });
    const hops: string[] = [];
    while (hops.length < 4 && inSight.length > 0) hops.push(inSight.splice(Math.floor(Math.random() * inSight.length), 1)[0]);
    beam.set(withTiming(1, { duration: 180 }));
    const STEP = 190;
    hops.forEach((id, at) =>
      later(() => {
        beamAt.set(markOf(range, id));
        haptic.step();
      }, at * STEP));
    const leaves = hops.length * STEP;
    later(() => {
      beamAt.set(mark);
      const to = before(found.id, 1.5);
      if (to) flight.flyTo(to, 1200);
    }, leaves);
    later(() => {
      haptic.thud();
      open(found.id, { fly: false, beamed: true });
    }, leaves + 1250);
  }, [pick, range, reduced, flight, layout, beam, beamAt, open, before, later, forget]);

  // ── The index of the books, or of whatever the list is sorted into ────────
  const guides = useMemo<GuideTally[]>(() => {
    const seen = new Map<string, GuideTally>();
    for (const item of items) {
      if (!item.group) continue;
      const tally = seen.get(item.group) ?? { name: item.group, ids: [], done: 0 };
      tally.ids.push(item.id);
      if (item.status === 'done') tally.done++;
      seen.set(item.group, tally);
    }
    const order = (name: string) => {
      const at = GUIDES.indexOf(name as (typeof GUIDES)[number]);
      return at < 0 ? GUIDES.length : at;
    };
    const out = [...seen.values()];
    return w.lakeland ? out.sort((a, b) => order(a.name) - order(b.name)) : out;
  }, [items, w.lakeland]);
  const groupOf = useCallback((id: string) => byId.get(id)?.group, [byId]);
  const toGuide = useCallback(
    (guide: GuideTally) => {
      const to = range ? viewOfGroup(range, guide.ids) : null;
      if (to) flight.flyTo(to, 1300);
    },
    [range, flight],
  );

  // ── A word about how to fly, the first few seconds of it ──────────────────
  const [hint, setHint] = useState(false);
  const fly = useCallback(() => {
    setFlying(true);
    setHint(true);
  }, []);
  const read = useCallback(() => setFlying(false), []);
  useEffect(() => {
    if (!hint) return;
    const gone = setTimeout(() => setHint(false), 5200);
    return () => clearTimeout(gone);
  }, [hint]);

  const onTick = useCallback((id: string) => actions.tick(id), [actions]);
  const onShortlist = useCallback((id: string) => actions.shortlist(id), [actions]);
  const onUnshortlist = useCallback((id: string) => actions.unshortlist(id), [actions]);
  const onMakeNext = useCallback((id: string) => actions.makeNext(id), [actions]);
  const onOpenItem = useCallback((id: string) => actions.openItem(id), [actions]);

  // ── Where things go ───────────────────────────────────────────────────────
  const afloat = Math.max(insets.bottom, 6) + TABS_H + 10;
  const deckShown = (flying || beside) && !pickedItem;
  const deck = beside
    ? { left: layout.column.left + 4, width: layout.book.left - layout.column.left - 12, bottom: Math.max(insets.bottom, 14) }
    : { left: layout.column.left, width: layout.column.width, bottom: afloat };
  const cardBottom = beside ? layout.card.bottom : flying ? afloat : layout.card.bottom;
  const namesBottom = flying || beside ? height - (deckShown ? deck.bottom + 150 : cardBottom + 40) : layout.book.top - 4;
  // On a phone the card lies on the book's own pages.
  const covered = !!pickedItem && !beside && !flying;
  // Where the card stands, so that no name is written under it.
  const [cardHeight, setCardHeight] = useState(0);
  const carded = !!pickedItem && cardHeight > 0;
  const cardAt = useMemo(
    () =>
      carded
        ? { x0: layout.card.left - 8, x1: layout.card.left + layout.card.width + 8, y0: layout.height - cardBottom - cardHeight - 8, y1: layout.height }
        : null,
    [carded, layout, cardBottom, cardHeight],
  );
  const namesMost = flying || beside ? layout.names.most : layout.regular ? 7 : 4;
  const placed = pickedItem && range ? range.places[pickedItem.id] : undefined;

  return (
    <View style={styles.room}>
      <Skyline
        range={range}
        flight={flight}
        standing={standing}
        chosen={chosen}
        ring={ring}
        beamAt={beamAt}
        beam={beam}
        veil={veil}
        label={w.picture(stats.done, stats.total, real ? direction : null)}
      />
      <Names range={range} flight={flight} items={byId} must={picked} top={layout.names.top} bottom={namesBottom} right={beside && !flying ? layout.book.left : undefined} clear={cardAt} most={namesMost} />

      <View pointerEvents="box-none" style={[styles.header, { ...layout.header, left: layout.column.left, width: layout.column.width }]}>
        <ChromeButton kind="back" onPress={actions.back} color={paper.ink} background={glass} />
        <View pointerEvents="none" style={styles.titles}>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={[styles.title, { fontSize: nameSize }]}>
            {collection.title}
          </Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.tally}>{w.tally(stats.done, stats.total)}</Text>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <ChromeButton kind="add" onPress={actions.add} color={paper.ink} background={glass} />
          <ChromeButton kind="flip" onPress={actions.flip} color={paper.ink} background={glass} />
        </View>
      </View>

      {flying && hint && !pickedItem ? (
        <Animated.View
          pointerEvents="none"
          entering={reduced ? undefined : FadeIn.duration(300)}
          exiting={reduced ? undefined : FadeOut.duration(500)}
          style={[styles.hint, { top: layout.names.top + 6, left: layout.column.left + 16, width: Math.min(layout.column.width - 32, 420) }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.hintWords}>{w.flyHint}</Text>
        </Animated.View>
      ) : null}

      <Book
        layout={layout}
        w={w}
        tabs={tabs}
        flying={flying}
        covered={covered}
        onFly={fly}
        onRead={read}
        sink={sink}
        items={items}
        shortlist={shortlist}
        rest={rest}
        done={done}
        next={next}
        picked={picked}
        outlineOf={outlineOf}
        onOpen={openFromList}
        onAdd={actions.add}
      />

      {covered ? (
        // The card lies on the open book. A press on the page beside it puts it away.
        <Pressable
          accessible={false}
          aria-hidden
          importantForAccessibility="no"
          onPress={close}
          style={[styles.shade, { left: layout.book.left, top: layout.book.top + TABS_H, width: layout.book.width, height: layout.book.height - TABS_H }]}
        />
      ) : null}

      {!flying && !beside && !pickedItem && todo.length > 0 && tabs.tab === 'todo' ? (
        <View pointerEvents="box-none" style={[styles.chase, { top: layout.book.top - 54, right: width - layout.column.left - layout.column.width + 10 }]}>
          <ChaseButton w={w} onPress={chase} short={layout.column.width < 372} />
        </View>
      ) : null}

      {deckShown ? (
        <Deck
          left={deck.left}
          width={deck.width}
          bottom={deck.bottom}
          w={w}
          flight={flight}
          range={range}
          direction={real ? direction : null}
          onTurn={turn}
          guides={guides}
          groupOf={groupOf}
          onGuide={toGuide}
          onChase={chase}
          canChase={todo.length > 0}
          reduced={reduced}
        />
      ) : null}

      {pickedItem ? (
        <View
          pointerEvents="box-none"
          onLayout={(event) => setCardHeight(Math.round(event.nativeEvent.layout.height))}
          style={[styles.cardBox, { left: layout.card.left, bottom: cardBottom }]}>
          <Card
            item={pickedItem}
            w={w}
            heights={outlineOf(pickedItem.id)}
            from={real && range && placed && placed.column < range.inventedFrom ? direction : null}
            width={layout.card.width}
            isNext={pickedItem.id === nextId}
            keepsList={keepsList}
            beamed={beamed}
            reduced={reduced}
            onClose={close}
            onTick={onTick}
            onShortlist={onShortlist}
            onUnshortlist={onUnshortlist}
            onMakeNext={onMakeNext}
            onOpen={onOpenItem}
            onChaseAgain={chase}
            onTogether={together}
          />
        </View>
      ) : null}
    </View>
  );
}

const glass = 'rgba(243,236,218,0.86)';

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: sky.low, overflow: 'hidden' },
  header: { position: 'absolute', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  titles: { flex: 1, minWidth: 0, alignItems: 'center' },
  title: { fontFamily: font.dmSerif.regular, fontSize: 23, lineHeight: 27, color: paper.ink, letterSpacing: 0.2 },
  tally: { fontFamily: font.sofia.bold, fontSize: 12.5, letterSpacing: 1.6, textTransform: 'uppercase', color: paper.ink, opacity: 0.72, marginTop: -1 },
  hint: {
    position: 'absolute', backgroundColor: 'rgba(243,236,218,0.94)', borderRadius: 4, paddingHorizontal: 12, paddingVertical: 9,
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(16,28,29,0.45)',
  },
  hintWords: { fontFamily: font.franklin.mediumItalic, fontSize: 13, lineHeight: 18, color: paper.ink },
  chase: { position: 'absolute' },
  cardBox: { position: 'absolute' },
  shade: { position: 'absolute', backgroundColor: 'rgba(16, 28, 29, 0.16)' },
});

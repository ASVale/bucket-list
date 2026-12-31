import IconArrowsMaximize from '@tabler/icons-react-native/IconArrowsMaximize';
import IconList from '@tabler/icons-react-native/IconList';
import IconMapPinPlus from '@tabler/icons-react-native/IconMapPinPlus';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { ChromeButton } from '@/forms/shared/ChromeButton';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { useFormTab } from '@/forms/shared/tabs';
import { Aside, FULL_MAP, SHOW_LIST, useFullMap, useWayBack } from '@/maps/fullMap';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { opens, useModal } from '@/ui/a11y/useModal';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import Bell from './Bell';
import Check from './Check';
import { marksFor, markOf } from './cuisine';
import DrawnMap from './drawn/DrawnMap';
import { CHARING_CROSS, MAT, nearestArea } from './drawn/london';
import { fileName, MIME, tally as exportTally, toCsv, toKml, type ExportPlace } from './exportFiles';
import { applyFilters, describe, isFiltering, NO_FILTERS, prune, valuesOf, type Facet, type Filters } from './filter';
import { FilterPanel, FilterStrip, stripHeight } from './Filters';
import { clamp, inBox, seenCentre } from './geo';
import { info } from './info';
import Menu, { type MenuRow } from './Menu';
import { missingWords, pinsOf, placedOn, whyNot, type Placed } from './model';
import { openOn } from './opening';
import { ink } from './palette';
import { googleFacts, PIN_FACTS, placeIdOf } from './places';
import type { Camera, Covered, Flight, LatLng, MapPin, MapSurfaceProps, PlaceSearch, Rect } from './provider/types';
import { AddPlace, More, Notice, SearchPlace, TagEditor, TakeAway, WhichMap, type ExportFormat, type ExportScope, type Room } from './Sheets';
import { useMapChoice } from './useMapChoice';
import { MAP_NAMES, price, wordsOf } from './wording';
import { BucketScreen } from '@/ui/brand/BucketLoad';

/**
 * Map of tables: a list of places on a map you drag, with the list itself under
 * it as a menu card.
 *
 * Three maps can be under it (`provider/`): our own drawing of London, which
 * needs nothing and sends nothing; Google's, with the owner's key; Apple's, on
 * an iPhone. Everything in this file is the same whichever is showing.
 *
 * The form keeps nothing: tags, new places and positions go to the host through
 * `places`, and ticks through `actions`.
 */
const GoogleMap = lazy(() => import('./google/GoogleMap'));
const AppleMap = lazy(() => import('./apple/AppleMap'));

const NOWHERE_COVERED: Covered = { top: 0, bottom: 0, left: 0, right: 0 };
/** Room for the bar of words shown while a pin is being placed, with its gap. */
const DROP_BAR = 100;
/** The menu as it opens on a phone: its bar and tabs, how a place is ticked off, and four of them. */
const FOUR = 20 + 44 + 42 + 4 * 58 + 6;

type Sheet =
  | null
  | { kind: 'tags'; id: string }
  | { kind: 'add'; at: LatLng; typed: string; from: 'pin' | 'google'; facts: Record<string, string> }
  | { kind: 'pile'; ids: readonly string[] }
  | { kind: 'export' | 'which' | 'more' | 'search' };

/** Choosing a spot with the cross: for a new place, or for one on the list that has none. */
type Dropping = null | { for: 'new' } | { for: 'item'; id: string };

const VIEW_WORDS: Readonly<Record<string, string>> = {
  map: 'Every place on the app’s own map',
  timeline: 'What was done, in the order it was done',
  stats: 'The sums',
  settings: 'Name, style, sharing',
};

export default function TableMap(props: ListFormProps) {
  const { collection, items, todo, done, next, actions, views, places } = props;
  const stage = useStageDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { width: W, height: H } = stage;
  const column = useMemo(() => stage.column ?? { left: 0, width: W }, [stage.column, W]);
  const wide = column.width >= 600;
  /** The menu card stands beside the map where the room is wider than it is tall; under it otherwise, upright iPad included. */
  const aside = wide && column.width >= H * 0.95;
  const { full, gone, show: showFull } = useFullMap();
  const beside = aside && !full;

  const words = useMemo(() => wordsOf(collection), [collection]);
  const tabs = useFormTab(props);
  const choice = useMapChoice();
  const provider = choice.decision.provider;
  const today = useMemo(() => new Date(), []);
  const canEdit = !!places && collection.kind !== 'set';

  // ── What is where ──────────────────────────────────────────────────────────
  const marks = useMemo(() => marksFor(items.flatMap((item) => (item.group ? [item.group] : []))), [items]);
  const placed = useMemo(() => new Map<string, Placed>(items.map((item) => [item.id, placedOn(provider, item, today)])), [items, provider, today]);

  const [chosen, setFilters] = useState<Filters>(NO_FILTERS);
  const filters = useMemo(() => prune(chosen, items), [chosen, items]);
  const filtering = isFiltering(filters);
  const [openFacet, setOpenFacet] = useState<Facet | null>(null);

  const shown = useMemo(() => applyFilters(items, filters), [items, filters]);
  const { pins, tally } = useMemo(() => pinsOf(shown, placed, next?.id), [shown, placed, next?.id]);

  // ── The room ───────────────────────────────────────────────────────────────
  /** How much larger the lettering is than usual: the header, and what stands on the map, are as much bigger. */
  const text = grown(stage.fontScale, PAINTED);
  const [titleH, stripH] = [50 + Math.round(40 * (text - 1)), stripHeight(text)];
  const headerH = insets.top + titleH + stripH + 3;
  // Under the map on a phone, as much as shows the first four by name; but never so much that the map is only a strip.
  const lowH = (wide ? clamp(Math.round(H * 0.36), 236, 440) : Math.max(200, Math.min(Math.round(FOUR * text), H - headerH - insets.bottom - 226))) + insets.bottom;
  /** What is left under the map when it has the page to itself. */
  const footH = full ? insets.bottom : lowH;
  const raisedH = Math.max(lowH, H - headerH - 56);
  const cardH = Math.min(clamp(Math.round(H * 0.6), 300, 540), H - headerH - 70);
  const panelW = clamp(Math.round(column.width * 0.42), 320, 400);
  /** Under the map, a card is never wider than a hand of them: on an upright iPad it stands in the middle. */
  const cardW = Math.min(column.width, 620);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(() => (selectedId ? items.find((item) => item.id === selectedId) ?? null : null), [items, selectedId]);
  const [raised, setRaised] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [dropping, setDropping] = useState<Dropping>(null);
  const [wantNotice, setWantNotice] = useState(false);

  /** What always lies over the room: the header, and the menu card under or beside the map. */
  const base = useMemo<Covered>(
    () =>
      beside
        ? { top: headerH, bottom: 0, left: column.left + panelW, right: Math.max(0, W - column.left - column.width) }
        : { top: headerH, bottom: footH, left: column.left, right: Math.max(0, W - column.left - column.width) },
    [beside, headerH, footH, panelW, column, W],
  );
  const extra = !beside && selected && !dropping ? Math.max(0, cardH - footH) : 0;
  /**
   * Our drawing lies under everything, so the table shows round the card's
   * corners. Google's and Apple's maps are given only the part left clear,
   * because their names and small print have to stay in sight.
   */
  const under = provider === 'drawn';
  const mapBox = useMemo(
    () => (under ? { left: 0, top: 0, width: W, height: H } : { left: base.left, top: base.top, width: W - base.left - base.right, height: H - base.top - base.bottom }),
    [under, W, H, base],
  );
  /** While a pin is being placed, a bar of words lies along the top of the map: the keys and the cross keep clear of it. */
  // In larger letters its words take a second line.
  const bar = dropping ? DROP_BAR + (text > 1 ? Math.round(44 * text) - 22 : 0) : 0;
  const covered = useMemo<Covered>(
    () => (under ? { ...base, top: base.top + bar, bottom: base.bottom + extra } : { ...NOWHERE_COVERED, top: bar, bottom: extra }),
    [under, base, extra, bar],
  );
  const seen = {
    left: mapBox.left + covered.left,
    top: mapBox.top + covered.top,
    width: mapBox.width - covered.left - covered.right,
    height: mapBox.height - covered.top - covered.bottom,
  };

  /**
   * The view some places are best first seen in: laid out in the part of the map
   * nothing lies over, clear of the keys and the bell down the right-hand side,
   * and close enough that they stand apart (see `openOn`).
   */
  const compose = (these: readonly MapPin[]) => {
    const places = under ? these.filter((pin) => inBox(MAT, pin)) : these;
    const clear = under ? base : NOWHERE_COVERED;
    // On a short map the map's tag, the plus and the bell stand in a row along the bottom of it.
    const row = under && mapBox.height - clear.top - clear.bottom < 330 ? 50 : 0;
    return openOn(places, mapBox, { covered: { ...clear, right: clear.right + 58, bottom: clear.bottom + row }, closest: 13.4, margin: 30 });
  };
  const roomKey = under ? `${W}:${H}:${headerH}:${lowH}:${panelW}:${column.left}` : null;
  // Where the map opens: on the places themselves.
  const home = useMemo<Camera>(() => {
    return compose(pins)?.camera ?? { ...CHARING_CROSS, zoom: 11.2 };
    // Only where it opens: a map already open is not moved when a filter changes. Our own drawing is told again if
    // the room changes shape, because the host may not know the room's size on the way in; it only acts on that
    // while nobody has moved the map (see DrawnMap).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, roomKey]);
  const camera = useRef<Camera>(home);
  /** Where the map was last laid out by the form itself, to tell whether it has been moved since. */
  const laidFor = useRef({ full, home, until: 0 });
  useEffect(() => {
    laidFor.current = { ...laidFor.current, home, until: Date.now() + 1200 };
  }, [home]);
  const onRest = useCallback((at: Camera) => {
    camera.current = at;
    if (Date.now() < laidFor.current.until) laidFor.current.home = at;
  }, []);

  const [flight, setFlight] = useState<Flight | null>(null);
  const flights = useRef(0);
  const flyTo = useCallback((to: readonly LatLng[], zoom?: number) => {
    if (to.length === 0) return;
    setFlight({ n: ++flights.current, to, ...(zoom ? { zoom } : {}) });
  }, []);
  const positionOf = useCallback(
    (id: string): LatLng | null => {
      const at = placed.get(id);
      return at && !whyNot(at) && at.showing.shown ? { lat: at.showing.lat, lng: at.showing.lng } : null;
    },
    [placed],
  );

  // The list goes, or comes back: the places are laid out afresh for the room there is, unless the
  // map has been moved, and then what was in the middle of it stays there.
  const sawMiddle = useRef<LatLng | null>(null);
  const turnTo = (to: boolean) => {
    if (to === full) return;
    const at = camera.current;
    const { home: was } = laidFor.current;
    const moved = Math.abs(at.zoom - was.zoom) > 0.05 || Math.abs(at.lat - was.lat) > 0.002 || Math.abs(at.lng - was.lng) > 0.002;
    sawMiddle.current = moved || selectedId ? seenCentre(at, mapBox, covered) : null;
    setOpenFacet(null);
    setRaised(false);
    showFull(to);
  };
  useEffect(() => {
    if (laidFor.current.full === full) return;
    const middle = sawMiddle.current;
    if (middle) flyTo([middle], camera.current.zoom);
    else {
      const to = compose(pins);
      if (to?.places.length) flyTo(to.places);
    }
    laidFor.current = { full, home: camera.current, until: middle ? 0 : Date.now() + 1200 };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time the page changes hands
  }, [full]);

  // ── Choosing a place ───────────────────────────────────────────────────────
  const [bellFor, setBellFor] = useState<string | null>(null);
  const [hop, setHop] = useState<string | null>(null);
  const [rung, setRung] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopHops = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setHop(null);
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const open = useCallback(
    (item: ItemView, by: 'row' | 'pin' | 'bell') => {
      stopHops();
      setOpenFacet(null);
      setSelectedId(item.id);
      setBellFor(by === 'bell' ? item.id : null);
      setRaised(false);
      if (by !== 'row') tabs.setTab(item.status === 'done' ? 'done' : 'todo');
      const at = positionOf(item.id);
      if (at) flyTo([at]);
    },
    [stopHops, tabs, positionOf, flyTo],
  );
  const onPressRow = useCallback((item: ItemView) => open(item, 'row'), [open]);
  const onPressPin = useCallback(
    (id: string) => {
      const item = items.find((one) => one.id === id);
      if (item) open(item, 'pin');
    },
    [items, open],
  );
  const onPressPile = useCallback((ids: readonly string[]) => setSheet({ kind: 'pile', ids }), []);
  const close = useCallback(() => {
    setSelectedId(null);
    setBellFor(null);
  }, []);
  const onPressMap = useCallback(() => {
    setOpenFacet(null);
    if (!dropping) close();
  }, [dropping, close]);

  const ring = useCallback(() => {
    stopHops();
    setRung((n) => n + 1);
    const pool = applyFilters(todo, filters);
    if (pool.length === 0) return;
    const wanted = new Set(pool.map((item) => item.id));
    let winner: ItemView | null = null;
    // The host chooses. With filters on, it is asked again until it names one of those showing.
    for (const from of ['todo', 'undone'] as const) {
      for (let tries = 0; tries < todo.length * 2 + 6 && !winner; tries++) {
        const one = actions.pick(from);
        if (!one) break;
        if (wanted.has(one.id)) winner = one;
      }
      if (winner) break;
    }
    const won = winner ?? pool[Math.floor(Math.random() * pool.length)];
    const others = pool.filter((item) => item.id !== won.id && positionOf(item.id));
    if (reduced || others.length === 0) {
      open(won, 'bell');
      return;
    }
    // Round a few of the others first, then stop.
    setSelectedId(null);
    setBellFor(null);
    setOpenFacet(null);
    const round = [...others].sort(() => Math.random() - 0.5).slice(0, 4);
    const all = [...round, won].flatMap((item) => positionOf(item.id) ?? []);
    flyTo(all);
    round.forEach((item, at) => {
      timers.current.push(
        setTimeout(() => {
          haptic.step();
          setHop(item.id);
        }, 380 + at * 210),
      );
    });
    timers.current.push(
      setTimeout(() => {
        haptic.ticked();
        open(won, 'bell');
      }, 380 + round.length * 210 + 120),
    );
  }, [stopHops, todo, filters, actions, positionOf, reduced, open, flyTo]);

  // ── Adding a place ─────────────────────────────────────────────────────────
  /** Search by name: Google's map hands it over when it is ready, and takes it back when it goes. */
  const [search, setSearch] = useState<PlaceSearch | null>(null);
  const canSearch = provider === 'google' && !!search;
  const startAdding = useCallback(() => {
    close();
    setOpenFacet(null);
    if (canSearch) setSheet({ kind: 'search' });
    else setDropping({ for: 'new' });
  }, [close, canSearch]);
  const putHere = useCallback(() => {
    if (!dropping) return;
    const at = seenCentre(camera.current, mapBox, covered);
    if (dropping.for === 'item') {
      places?.setPlace(dropping.id, { ...at, facts: { ...PIN_FACTS } });
      setSelectedId(dropping.id);
      setDropping(null);
      return;
    }
    setDropping(null);
    setSheet({ kind: 'add', at, typed: '', from: 'pin', facts: { ...PIN_FACTS } });
  }, [dropping, mapBox, covered, places]);

  // A place Google found more than 30 days ago is asked for again, a few at a time, while its map is up.
  useEffect(() => {
    if (!canSearch || !search || !places) return;
    const stale = items.filter((item) => placed.get(item.id)?.showing.shown === false && whyNot(placed.get(item.id)!) === 'stale').slice(0, 8);
    if (stale.length === 0) return;
    let live = true;
    const timer = setTimeout(async () => {
      for (const item of stale) {
        const id = placeIdOf(item);
        if (!live || !id) return;
        const at = await search.locate(id).catch(() => null);
        if (live && at) places.setPlace(item.id, { ...at, facts: googleFacts(id, new Date()) });
      }
    }, 1500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time Google's map comes up
  }, [canSearch]);

  // ── The menu ───────────────────────────────────────────────────────────────
  const rows = useMemo<MenuRow[]>(() => {
    const row = (item: ItemView): MenuRow => {
      const at = placed.get(item.id);
      return { kind: 'place', id: item.id, item, why: at ? whyNot(at) : 'nowhere', next: item.id === next?.id };
    };
    if (tabs.tab === 'done') return applyFilters(done, filters).map(row);
    const first = applyFilters(props.shortlist ?? todo, filters);
    const others = applyFilters(props.rest ?? [], filters);
    if (first.length === 0 || others.length === 0) return [...first, ...others].map(row);
    return [...first.map(row), { kind: 'rest', id: 'and-the-rest', count: others.length }, ...others.map(row)];
  }, [tabs.tab, done, todo, props.shortlist, props.rest, filters, placed, next?.id]);

  const onTab = tabs.tab === 'todo' ? todo.length : done.length;
  const places_ = rows.reduce((sum, row) => sum + (row.kind === 'place' ? 1 : 0), 0);
  const empty = filtering && onTab > 0
    ? words.nothingMatches
    : tabs.tab === 'done' ? words.emptyDone : done.length > 0 ? words.allDone : words.emptyTodo;
  const summary = filtering ? `${places_} of ${onTab} · ${describe(filters)}` : '';
  const clearFilters = useCallback(() => {
    setFilters(NO_FILTERS);
    setOpenFacet(null);
  }, []);
  const footnote = useMemo(() => missingWords(tally, words.nouns), [tally, words.nouns]);

  // ── Taking it away ─────────────────────────────────────────────────────────
  const forExport = useCallback(
    (list: readonly ItemView[]): ExportPlace[] =>
      list.map((item) => ({
        title: item.title,
        ...(item.subtitle ? { area: item.subtitle } : {}),
        ...(item.group ? { cuisine: item.group } : {}),
        ...(price(item.facts?.price) ? { price: price(item.facts?.price) } : {}),
        tags: item.tags ?? [],
        done: item.status === 'done',
        ...(item.score !== undefined ? { score: score(item.score) } : {}),
        ...(item.doneAt ? { date: dayMonthYear(item.doneAt) } : {}),
        ...(item.note ? { note: item.note } : {}),
        where: placed.get(item.id)?.where ?? null,
      })),
    [placed],
  );
  const scopes = useMemo<Record<ExportScope, ItemView[]>>(
    () => ({ todo: props.shortlist?.length ? props.shortlist : todo, showing: filtering ? shown : items }),
    [props.shortlist, todo, filtering, shown, items],
  );
  const tallies = useMemo(() => ({ todo: exportTally(forExport(scopes.todo)), showing: exportTally(forExport(scopes.showing)) }), [scopes, forExport]);
  const onExport = useCallback(
    async (scope: ExportScope, format: ExportFormat) => {
      const list = forExport(scopes[scope]);
      const say = { title: collection.title, todo: words.todo, done: words.done, group: words.kind };
      const text = format === 'kml' ? toKml(list, say) : toCsv(list, say);
      try {
        const { handOverFile } = await import('@/ui/settings/data/handOver');
        return await handOverFile(fileName(collection.title, format), text, MIME[format]);
      } catch {
        return 'failed' as const;
      }
    },
    [forExport, scopes, collection.title, words],
  );

  // ── Drawing it ─────────────────────────────────────────────────────────────
  const room: Room = { width: W, height: H, wide, bottomInset: insets.bottom };
  const known = useMemo(() => {
    const count = new Map<string, number>();
    items.forEach((item) => valuesOf(item, 'tags').forEach((tag) => count.set(tag, (count.get(tag) ?? 0) + 1)));
    return [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([tag]) => tag);
  }, [items]);
  const kinds = useMemo(() => [...new Set(items.flatMap((item) => (item.group ? [item.group] : [])))].sort((a, b) => a.localeCompare(b)), [items]);

  // A filter rung or let go: the map goes to what is left, laid out the same way as when it opens.
  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);
  const filteredFor = useRef(filterKey);
  useEffect(() => {
    if (filteredFor.current === filterKey) return;
    filteredFor.current = filterKey;
    const to = compose(pins)?.places;
    if (to?.length) flyTo(to);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when what is rung changes: a place ticked or added does not move the map
  }, [filterKey]);

  // With a card open on a small phone the map is a strip: it keeps the plate and its name, and nothing else stands on it.
  const strip = !beside && !!selected && seen.height < 300;
  const furniture = !dropping && !(raised && !beside) && !strip;
  const atTop = !under;
  /** Where the map's tag, the plus and the bell stand, for a map that letters its own names to keep them clear. */
  const [seenLeft, seenTop, seenW, seenH] = [seen.left - mapBox.left, seen.top - mapBox.top, seen.width, seen.height];
  const keepClear = useMemo<Rect[]>(() => {
    if (!furniture) return [];
    const corner = !atTop && seenH < 330 ? { width: 160, height: 80 } : { width: 112 * text, height: 142 };
    const tag = { width: 144 * text, height: 58 + Math.round(33 * (text - 1)) };
    return [
      { left: seenLeft + 4, top: seenTop + (atTop ? 64 : 4), width: 140 * text, height: 52 },
      { left: seenLeft + 4, top: atTop ? seenTop + 4 : seenTop + seenH - tag.height - 4, ...tag },
      { left: seenLeft + seenW - corner.width - 2, top: atTop ? seenTop + 2 : seenTop + seenH - corner.height - 2, ...corner },
    ];
  }, [furniture, atTop, seenLeft, seenTop, seenW, seenH, text]);

  const onFailed = useCallback((why: string) => choice.failed(provider, why), [choice, provider]);
  const surface: MapSurfaceProps = {
    width: mapBox.width,
    height: mapBox.height,
    pins,
    selectedId: hop ?? selectedId,
    flight,
    home,
    covered,
    dropping: !!dropping,
    onPressPin,
    onPressPile,
    onPressMap,
    onRest,
    onFailed,
    marks,
    words,
    title: collection.title,
    front: tabs.tab,
    keepClear,
  };

  const panelModal = useModal(() => setOpenFacet(null), { open: !!openFacet });
  const drawer = useSharedValue(lowH);
  // Where a card is narrower than the menu (an upright iPad) the menu drops out of sight while the card is out, so the card lies on the map and not on half-covered lines.
  const slip = !beside && !!selected && !dropping && cardW < column.width;
  const drawerTo = slip || full ? 0 : raised ? raisedH : lowH;
  useEffect(() => {
    drawer.set(reduced ? drawerTo : withTiming(drawerTo, { duration: 240 }));
  }, [drawer, drawerTo, reduced]);
  const drawerStyle = useAnimatedStyle(() => ({ height: drawer.value }));

  const asking = wantNotice ? choice.decision.ask : null;
  useWayBack(full && !sheet && !asking && !openFacet, () => (dropping ? setDropping(null) : selectedId ? close() : turnTo(false)));
  const sheetItem = sheet?.kind === 'tags' ? items.find((item) => item.id === sheet.id) : undefined;
  const tagSays = choice.decision.ask ? `${MAP_NAMES[choice.decision.ask]} can be shown here` : 'which map?';

  const menu = (
    <Menu
      tabs={tabs}
      rows={rows}
      marks={marks}
      selectedId={selectedId}
      onPressRow={onPressRow}
      words={words}
      empty={empty}
      footnote={footnote}
      summary={summary}
      how={tabs.tab === 'todo' && todo.length > 0 ? info.howToTick : ''}
      {...(filtering ? { onClear: clearFilters } : {})}
      bottomPad={insets.bottom}
      {...(aside ? {} : { raised, onRaise: setRaised })}
    />
  );
  const check = selected && !dropping ? (
    <Check
      item={selected}
      placed={placed.get(selected.id) ?? { where: null, showing: { shown: false, why: 'nowhere' }, offMat: false }}
      why={placed.get(selected.id) ? whyNot(placed.get(selected.id)!) : 'nowhere'}
      mark={markOf(marks, selected.group)}
      isNext={selected.id === next?.id}
      words={words}
      actions={actions}
      canEdit={canEdit}
      onEditTags={() => setSheet({ kind: 'tags', id: selected.id })}
      onPutOnMap={() => {
        setDropping({ for: 'item', id: selected.id });
      }}
      onClose={close}
      {...(bellFor === selected.id ? { bell: { said: words.chosen, again: words.again, onAgain: ring } } : {})}
      width={beside ? panelW : cardW}
      height={beside ? H - headerH : cardH}
      bottomInset={insets.bottom}
    />
  ) : null;

  return (
    <View style={[styles.room, { width: W, height: H }]}>
      {/* The top of the menu folder: the list's name, and the index tabs that narrow it. */}
      <View style={[styles.header, { width: W, height: headerH, paddingTop: insets.top }]}>
        <View style={[styles.headRow, { height: titleH, marginLeft: column.left, width: column.width }]}>
          <ChromeButton kind="back" color={ink.card} onPress={actions.back} />
          <View style={styles.titles}>
            <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" numberOfLines={1} style={styles.title}>
              {collection.title}
            </Text>
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.counts}>
              {`${todo.length} ${words.todo} · ${done.length} ${words.done}`.toUpperCase()}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="More: a file to take away, which map, the plain list"
            onPress={(event) => {
              opens(event);
              haptic.tap();
              setSheet({ kind: 'more' });
            }}
            style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.moreText}>MORE</Text>
          </Pressable>
          <ChromeButton kind="add" color={ink.card} onPress={actions.add} />
          <ChromeButton kind="flip" color={ink.card} onPress={actions.flip} />
        </View>
        <View style={{ marginLeft: column.left, width: column.width, height: stripH }}>
          <FilterStrip filters={filters} open={openFacet} onOpen={setOpenFacet} onChange={setFilters} words={words} />
        </View>
        <View style={styles.headRule} />
      </View>
      {openFacet ? (
        // The map and the menu go on changing behind as options are ringed, but a press on them only puts the filters away.
        <View style={[styles.facetRoom, { top: headerH }]} pointerEvents="box-none">
          <View style={StyleSheet.absoluteFill} pointerEvents="box-none" {...panelModal} aria-label={words.facet[openFacet]}>
            <Pressable accessibilityRole="button" accessibilityLabel="Put the filters away" onPress={() => setOpenFacet(null)} style={StyleSheet.absoluteFill} />
            <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(100)} style={[styles.facet, { left: column.left, width: column.width, top: 0 }]}>
              <FilterPanel
                facet={openFacet}
                items={items}
                filters={filters}
                marks={marks}
                onChange={setFilters}
                onClose={() => setOpenFacet(null)}
                words={words}
                maxHeight={Math.min(360, H - headerH - 120)}
              />
            </Animated.View>
          </View>
        </View>
      ) : null}

      {dropping ? (
        <View style={[styles.dropBar, { left: seen.left + 10, width: seen.width - 20, top: seen.top - bar + 10 }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.dropText}>Move the map until the cross is on the spot.</Text>
          <View style={styles.dropKeys}>
            <Pressable accessibilityRole="button" accessibilityLabel="Never mind" onPress={() => setDropping(null)} style={({ pressed }) => [styles.dropKey, pressed && styles.pressed]}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.dropKeyText}>NEVER MIND</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Put it here" onPress={putHere} style={({ pressed }) => [styles.dropKey, styles.dropGo, pressed && styles.pressed]}>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.dropKeyText, styles.dropGoText]}>PUT IT HERE</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* The menu card: under the map on a phone, beside it on an iPad. */}
      {aside ? (
        <Aside away={full} gone={gone} travel={-column.left - panelW - 20} reduced={reduced} style={[styles.panel, { left: column.left, top: headerH, width: panelW, height: H - headerH }]}>
          <View style={styles.fill} aria-hidden={!!check && beside} pointerEvents={check && beside ? 'none' : 'auto'}>
            {menu}
          </View>
          {check && beside ? (
            <Animated.View key={selected?.id} entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.fill}>
              {check}
            </Animated.View>
          ) : null}
        </Aside>
      ) : (
        <Animated.View
          style={[styles.drawer, { left: column.left, width: column.width, height: drawerTo }, drawerStyle, gone && styles.gone]}
          aria-hidden={!!check || !!dropping || full}
          pointerEvents={check || dropping || full ? 'none' : 'auto'}>
          {menu}
        </Animated.View>
      )}
      {beside ? null : (
        <>
          {check ? (
            <Animated.View
              entering={reduced ? FadeIn.duration(120) : SlideInDown.duration(240)}
              exiting={reduced ? FadeOut.duration(100) : SlideOutDown.duration(180)}
              style={[styles.card, { left: column.left + (column.width - cardW) / 2, width: cardW }]}>
              {check}
            </Animated.View>
          ) : null}
        </>
      )}

      {/* What stands on the map: which map it is, the plus, the bell. */}
      {furniture ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={full ? SHOW_LIST : FULL_MAP}
            accessibilityHint={full ? 'Brings the menu back' : 'Gives the map the whole page'}
            onPress={() => {
              haptic.tap();
              turnTo(!full);
            }}
            style={({ pressed }) => [styles.whole, { left: seen.left + 10, top: seen.top + (atTop ? 68 : 10) }, pressed && styles.pressed]}>
            {full ? <IconList size={18} color={ink.sepia} strokeWidth={2.2} /> : <IconArrowsMaximize size={18} color={ink.sepia} strokeWidth={2} />}
            <Text maxFontSizeMultiplier={PAINTED} style={styles.wholeText}>{(full ? SHOW_LIST : FULL_MAP).toUpperCase()}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Which map is this? ${choice.decision.because}`}
            onPress={(event) => {
              opens(event);
              haptic.tap();
              if (choice.decision.ask) setWantNotice(true);
              else setSheet({ kind: 'which' });
            }}
            style={({ pressed }) => [
              styles.mapTag,
              { left: seen.left + 10 },
              atTop ? { top: seen.top + 10 } : { bottom: H - seen.top - seen.height + 10 },
              pressed && styles.pressed,
            ]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.mapTagName}>{MAP_NAMES[provider].toUpperCase()}</Text>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.mapTagWhy}>{tagSays}</Text>
          </Pressable>
          <View
            pointerEvents="box-none"
            style={[
              styles.corner,
              { right: W - seen.left - seen.width + 6 },
              atTop ? { top: seen.top + 6, flexDirection: 'column-reverse' } : { bottom: H - seen.top - seen.height + 6 },
              // Where the map is short, side by side: the keys above need the room.
              !atTop && seen.height < 330 && styles.cornerRow,
            ]}>
            {places ? (
              <Pressable accessibilityRole="button" accessibilityLabel={words.dropPin} onPress={(event) => {
                  opens(event);
                  startAdding();
                }}
                style={({ pressed }) => [styles.plus, pressed && styles.plusDown]}>
                <IconMapPinPlus size={23} color={ink.sepia} strokeWidth={1.9} />
              </Pressable>
            ) : null}
            <Bell label={words.pick.spoken} text={wide ? words.pick.full : words.pick.short} hint={words.bellHint} rung={rung} disabled={todo.length === 0} onPress={ring} />
          </View>
        </>
      ) : null}

      <View style={[styles.map, mapBox]}>
        {provider === 'google' && choice.apiKey ? (
          <Suspense fallback={<BucketScreen label="Fetching the map" quiet dark backdrop={ink.table} />}>
            <GoogleMap {...surface} apiKey={choice.apiKey} searchRef={setSearch} />
          </Suspense>
        ) : provider === 'apple' ? (
          <Suspense fallback={<BucketScreen label="Fetching the map" quiet dark backdrop={ink.table} />}>
            <AppleMap {...surface} />
          </Suspense>
        ) : (
          <DrawnMap {...surface} />
        )}
      </View>

      {dropping ? (
        <View pointerEvents="none" style={[styles.cross, { left: seen.left + seen.width / 2 - 22, top: seen.top + seen.height / 2 - 22 }]}>
          <Svg width={44} height={44} viewBox="0 0 44 44">
            <Path d="M22 4v14M22 26v14M4 22h14M26 22h14" stroke={ink.card} strokeWidth={4.4} strokeLinecap="round" />
            <Path d="M22 4v14M22 26v14M4 22h14M26 22h14" stroke={ink.tomato} strokeWidth={2.2} strokeLinecap="round" />
            <Path d="M22 20.6v2.8M20.6 22h2.8" stroke={ink.sepia} strokeWidth={1.4} strokeLinecap="round" />
          </Svg>
        </View>
      ) : null}

      {/* Laid over everything, one at a time. */}
      {asking ? (
        <Notice
          room={room}
          provider={asking}
          onYes={() => {
            choice.answer(asking, true);
            setWantNotice(false);
            setSheet(null);
          }}
          onNo={() => {
            choice.answer(asking, false);
            setWantNotice(false);
          }}
        />
      ) : sheet?.kind === 'tags' && sheetItem ? (
        <TagEditor room={room} item={sheetItem} known={known} onChange={(tags) => places?.setTags(sheetItem.id, tags)} onClose={() => setSheet(null)} />
      ) : sheet?.kind === 'add' ? (
        <AddPlace
          room={room}
          words={words}
          at={sheet.at}
          area={sheet.from === 'pin' && inBox(MAT, sheet.at) ? nearestArea(sheet.at)?.name ?? '' : ''}
          typed={sheet.typed}
          from={sheet.from}
          facts={sheet.facts}
          kinds={kinds}
          tags={known}
          onAdd={(place) => {
            const id = places?.addPlace(place) ?? null;
            setSheet(null);
            setFilters(NO_FILTERS);
            tabs.setTab('todo');
            if (id) setSelectedId(id);
            flyTo([sheet.at]);
          }}
          onClose={() => setSheet(null)}
        />
      ) : sheet?.kind === 'search' && search ? (
        <SearchPlace
          room={room}
          search={search}
          onFound={(found, typed) =>
            setSheet({ kind: 'add', at: { lat: found.lat, lng: found.lng }, typed, from: 'google', facts: googleFacts(found.placeId, new Date()) })
          }
          onDropPin={() => {
            search.cancel();
            setSheet(null);
            setDropping({ for: 'new' });
          }}
          onClose={() => setSheet(null)}
        />
      ) : sheet?.kind === 'export' ? (
        <TakeAway room={room} words={words} filtering={filtering} tallies={tallies} onExport={onExport} onClose={() => setSheet(null)} />
      ) : sheet?.kind === 'which' ? (
        <WhichMap
          room={room}
          decision={choice.decision}
          prefer={choice.prefer}
          key_={choice.keyKind}
          onPrefer={(prefer) => {
            choice.setPrefer(prefer);
            setWantNotice(prefer === 'google' || prefer === 'apple');
          }}
          onSaveKey={async (text) => {
            const result = await choice.saveKey(text);
            if (result.ok) setWantNotice(true);
            return result;
          }}
          onRemoveKey={choice.removeKey}
          onClose={() => setSheet(null)}
        />
      ) : sheet?.kind === 'pile' ? (
        <More
          room={room}
          kicker="One plate, several places"
          title={`${sheet.ids.length} at the same spot`}
          lines={sheet.ids.flatMap((id) => {
            const item = items.find((one) => one.id === id);
            if (!item) return [];
            return [{
              id: item.id,
              label: item.title,
              detail: [item.group, item.subtitle, item.status === 'done' ? words.done : words.todo].filter(Boolean).join(' · '),
              onPress: () => {
                setSheet(null);
                open(item, 'pin');
              },
            }];
          })}
          onClose={() => setSheet(null)}
        />
      ) : sheet?.kind === 'more' ? (
        <More
          room={room}
          title={collection.title}
          lines={[
            { label: words.takeAway, detail: 'A file for Google My Maps, or a spreadsheet', onPress: () => setSheet({ kind: 'export' }) },
            { label: 'Which map', detail: choice.decision.because, onPress: () => setSheet({ kind: 'which' }) },
            ...(wide ? [] : (views ?? []).filter((view) => view.id !== 'list').map((view) => ({
              label: view.label,
              detail: VIEW_WORDS[view.id] ?? '',
              onPress: () => {
                setSheet(null);
                view.onPress();
              },
            }))),
            {
              label: 'The plain list',
              detail: 'Turn this over, to put things in order or take them off',
              onPress: () => {
                setSheet(null);
                actions.flip();
              },
            },
          ]}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  room: { overflow: 'hidden', backgroundColor: ink.table },
  map: { position: 'absolute' },
  fill: { ...StyleSheet.absoluteFill },
  cross: { position: 'absolute', width: 44, height: 44 },

  // Written in the order they are read, the map last of all; these say what lies over what.
  panel: { position: 'absolute', zIndex: 1, backgroundColor: ink.card, boxShadow: '4px 0px 14px rgba(0,0,0,0.35)' },
  gone: { display: 'none' },
  drawer: { position: 'absolute', zIndex: 1, bottom: 0, overflow: 'hidden', backgroundColor: ink.card, boxShadow: '0px -3px 14px rgba(0,0,0,0.38)' },
  card: { position: 'absolute', zIndex: 1, bottom: 0 },

  header: { position: 'absolute', zIndex: 3, left: 0, top: 0, backgroundColor: ink.table, boxShadow: '0px 3px 10px rgba(0,0,0,0.4)' },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, gap: 2 },
  titles: { flex: 1, paddingLeft: 2 },
  title: { fontFamily: font.dmSerif.regular, fontSize: 22, lineHeight: 26, color: ink.card },
  counts: { fontFamily: font.sofia.semibold, fontSize: 11.5, lineHeight: 14, letterSpacing: 1.8, color: ink.tableLetter },
  more: { minWidth: 56, height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  moreText: { fontFamily: font.sofia.bold, fontSize: 13, letterSpacing: 2, color: ink.card, borderBottomWidth: 1.5, borderColor: ink.tomatoPale, paddingBottom: 1 },
  headRule: { height: 3, backgroundColor: ink.tomato },
  facetRoom: { position: 'absolute', zIndex: 4, left: 0, right: 0, bottom: 0 },
  facet: { position: 'absolute' },
  pressed: { opacity: 0.6 },

  mapTag: {
    position: 'absolute',
    zIndex: 2,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: ink.card,
    borderWidth: 1,
    borderColor: ink.sepia,
    borderRadius: 2,
    boxShadow: '1px 2px 0 rgba(46,34,27,0.35)',
    transform: [{ rotate: '-1.2deg' }],
  },
  mapTagName: { fontFamily: font.sofia.bold, fontSize: 11.5, lineHeight: 14, letterSpacing: 1.8, color: ink.sepia },
  mapTagWhy: { fontFamily: font.reenie.regular, fontSize: 19, lineHeight: 19, color: ink.biro, paddingRight: 5 },
  corner: { position: 'absolute', zIndex: 2, alignItems: 'flex-end', gap: 4 },
  whole: {
    position: 'absolute',
    zIndex: 2,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    backgroundColor: ink.card,
    borderWidth: 1.5,
    borderColor: ink.sepia,
    borderRadius: 2,
    boxShadow: '1px 2px 0 rgba(46,34,27,0.35)',
  },
  wholeText: { fontFamily: font.sofia.bold, fontSize: 13, lineHeight: 17, letterSpacing: 1.6, color: ink.sepia },
  cornerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  plus: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ink.card,
    borderWidth: 1.5,
    borderColor: ink.sepia,
    boxShadow: '1px 3px 0 rgba(46,34,27,0.4)',
  },
  plusDown: { transform: [{ translateY: 2 }], boxShadow: '0px 1px 0 rgba(46,34,27,0.4)' },

  dropBar: {
    position: 'absolute',
    zIndex: 2,
    backgroundColor: ink.card,
    borderWidth: 1,
    borderColor: ink.sepia,
    borderRadius: 2,
    paddingTop: 8,
    paddingHorizontal: 12,
    boxShadow: '2px 3px 0 rgba(46,34,27,0.35)',
  },
  dropText: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 18, lineHeight: 22, color: ink.sepia },
  dropKeys: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingVertical: 6 },
  dropKey: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderWidth: 1.5, borderColor: ink.sepia, borderRadius: 2 },
  dropGo: { backgroundColor: ink.tomato, borderColor: ink.tomatoDeep },
  dropKeyText: { fontFamily: font.sofia.bold, fontSize: 14, letterSpacing: 1.7, color: ink.sepia },
  dropGoText: { color: ink.card },
});

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { Easing, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font } from '@/theme/fonts';
import type { ItemId } from '@/core';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { wordsFor } from '../words';
import { useBoard, type BoardSlot } from '../engines/board';
import { catalogue } from '../catalogue';
import { pickWords } from '../shared/pickWords';
import { ChromeButton } from '../shared/ChromeButton';
import { Grain } from '../shared/Grain';
import { AlbumPage } from './AlbumPage';
import { AlbumPages, type AlbumPagesHandle } from './AlbumPages';
import { BlankAlbum } from './BlankAlbum';
import { ClosedPacket, CompleteStrip, PageMarks, WantedStrip } from './BottomBits';
import { FootballContext } from './crest';
import { SheenContext } from './HoloFoil';
import { HOW_H, measure, slotRect } from './metrics';
import { PacketOpening } from './PacketOpening';
import { OPEN_MS, OPEN_STEPS } from './PacketTear';
import { C } from './palette';
import { PeelSticker } from './PeelSticker';
import { useSticking } from './useSticking';

/** How long to let a page turn finish before doing something on the new page. */
const AFTER_TURN_MS = 680;

/**
 * Football grounds as a printed sticker album. Swipe to turn the pages, press
 * and hold a slot to stick its sticker in, open a packet to be given one.
 */
export default function StickerAlbum(props: ListFormProps) {
  return (
    <FootballContext value={wordsFor(props.collection, 'sticker-album').home}>
      <Album {...props} />
    </FootballContext>
  );
}

function Album(props: ListFormProps) {
  const { collection, stats, actions } = props;
  const { width, height, fontScale } = useStageDimensions();
  const larger = grown(fontScale, PAINTED);
  const words = wordsFor(collection, 'sticker-album');
  const wants = words.home ? 'away day' : words.noun;
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  const totalsOf = props.items.map((item) => item.group?.trim() ?? '').join('\n');
  const columns = useMemo(() => {
    const counts = new Map<string, number>();
    if (totalsOf) for (const group of totalsOf.split('\n')) counts.set(group, (counts.get(group) ?? 0) + 1);
    return measure(width, height, insets, [...counts.values()], larger).columns;
  }, [width, height, insets, totalsOf, larger]);
  const pageSize = useCallback(
    (totals: number[]) => measure(width, height, insets, totals, larger).rows * columns,
    [width, height, insets, columns, larger],
  );
  const board = useBoard(props, {
    pageSize,
    columns,
    minOnPage: columns * 2,
    shuffleMs: reduced ? 0 : OPEN_MS,
    shuffleSteps: OPEN_STEPS,
  });
  const { pages, nextSlot, pageOf, slotOf } = board;
  const totals = board.sections.map((section) => section.total).join();
  const m = useMemo(
    () => measure(width, height, insets, totals ? totals.split(',').map(Number) : [], larger),
    [width, height, insets, totals, larger],
  );

  // ---- pages ----------------------------------------------------------------
  const album = useRef<AlbumPagesHandle>(null);
  const [wantedPage, setCurrent] = useState(() => (nextSlot ? Math.max(0, pageOf(nextSlot.id)) : 0));
  const current = Math.min(wantedPage, Math.max(0, pages.length - 1));
  const [spotlight, setSpotlight] = useState<{ id: ItemId; beat: number } | null>(null);
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (later.current) clearTimeout(later.current);
    },
    [],
  );

  /** Turn to a slot's page if need be, then do something there. */
  const goTo = useCallback(
    (slot: BoardSlot, then: () => void) => {
      const page = pageOf(slot.id);
      if (page < 0) return;
      if (later.current) clearTimeout(later.current);
      if (page === current) {
        then();
        return;
      }
      album.current?.turnTo(page);
      later.current = setTimeout(then, AFTER_TURN_MS);
    },
    [current, pageOf],
  );
  const show = useCallback(
    (slot: BoardSlot) =>
      goTo(slot, () => setSpotlight((before) => ({ id: slot.id, beat: (before?.beat ?? 0) + 1 }))),
    [goTo],
  );

  // ---- sticking in ----------------------------------------------------------
  const isGot = useCallback((id: ItemId) => slotOf(id)?.got ?? true, [slotOf]);
  const sticking = useSticking({ tick: actions.tick, open: actions.openItem, isGot });
  const { inHand, take } = sticking;

  const stickAuto = useCallback(
    (slot: BoardSlot) =>
      goTo(slot, () => {
        const page = pages[pageOf(slot.id)];
        const at = page?.slots.findIndex((entry) => entry.id === slot.id) ?? -1;
        if (at >= 0) take(slot, slotRect(m, at, page.slots.length), true);
      }),
    [goTo, m, pageOf, pages, take],
  );

  // ---- the packet -----------------------------------------------------------
  const [packetOpen, setPacketOpen] = useState(false);
  const [doubles, setDoubles] = useState(false);
  const { startPick, acceptPick, dismissPick } = board;
  const pool = doubles ? 'both' : 'todo';
  const openPacket = useCallback(() => {
    setPacketOpen(true);
    startPick(pool);
  }, [pool, startPick]);
  const putAway = useCallback(() => {
    setPacketOpen(false);
    dismissPick();
  }, [dismissPick]);
  const accept = () => {
    const slot = acceptPick();
    setPacketOpen(false);
    if (slot) show(slot);
  };

  // ---- foil -----------------------------------------------------------------
  const sheen = useSharedValue(0.42);
  useEffect(() => {
    if (reduced) return;
    sheen.set(0);
    sheen.set(withRepeat(withTiming(1, { duration: 6500, easing: Easing.linear }), -1));
  }, [reduced, sheen]);

  const chrome = (
    <>
      <ChromeButton kind="back" onPress={actions.back} color={C.ink} style={[styles.back, { top: m.top + 2 + (m.grown - 1) * 22 }]} />
      <ChromeButton kind="add" onPress={actions.add} color={C.ink} style={[styles.add, { top: m.top + 2 + (m.grown - 1) * 22 }]} />
      <ChromeButton kind="flip" onPress={actions.flip} color={C.ink} style={[styles.flip, { top: m.top + 2 + (m.grown - 1) * 22 }]} />
    </>
  );

  if (pages.length === 0) {
    return (
      <View style={styles.cover}>
        {chrome}
        <BlankAlbum title={collection.title} noun={collection.wording.noun} metrics={m} onAdd={actions.add} />
        <PaperGrain />
      </View>
    );
  }

  return (
    <SheenContext.Provider value={sheen}>
      <View style={styles.cover}>
        {/* First, so that it is read before the pages; painted over them all the same. */}
        {chrome}
        <AlbumPages
          ref={album}
          count={pages.length}
          width={m.width}
          height={m.height}
          current={current}
          onChange={setCurrent}
          onTurnStart={sticking.onTurnStart}
          enabled={inHand === null}
          renderPage={(index) => (
            <AlbumPage
              page={pages[index]}
              title={collection.title}
              wording={collection.wording}
              stats={stats}
              metrics={m}
              live={index === current && !packetOpen}
              coveredId={inHand?.landed ? inHand.slot.id : null}
              spotlight={spotlight}
              onPressIn={sticking.onPressIn}
              onPressOut={sticking.release}
              onPress={sticking.onPress}
              onStick={stickAuto}
            />
          )}
        />
        <PaperGrain />
        <PageMarks pages={pages} current={current} metrics={m} onTurn={(index) => album.current?.turnTo(index)} />
        {nextSlot ? (
          <WantedStrip slot={nextSlot} metrics={m} wording={collection.wording} onShow={show} onStick={stickAuto} />
        ) : (
          <CompleteStrip metrics={m} total={stats.total} />
        )}
        <View pointerEvents="none" style={[styles.how, { left: m.dots.x, top: m.dots.y - HOW_H * m.grown, width: m.dots.w, height: HOW_H * m.grown }]}>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={styles.howWords}>{catalogue['sticker-album'].howToTick}</Text>
        </View>
        <ClosedPacket metrics={m} words={pickWords(collection)} nothingLeft={stats.todo === 0} onOpen={(event) => { opens(event); openPacket(); }} />

        {inHand ? (
          <PeelSticker
            key={inHand.key}
            slot={inHand.slot}
            rect={inHand.rect}
            metrics={m}
            released={inHand.released}
            auto={inHand.auto}
            onLand={sticking.onLand}
            onStuck={sticking.onStuck}
            onCancel={sticking.putDown}
          />
        ) : null}

        {packetOpen ? (
          <PacketOpening
            board={board}
            metrics={m}
            title={collection.title}
            noun={words.noun}
            next={wants}
            total={stats.total}
            doubles={doubles}
            onDoubles={setDoubles}
            onAccept={accept}
            onShow={(slot) => {
              putAway();
              show(slot);
            }}
            onAgain={() => startPick(pool)}
            onClose={putAway}
            onTogether={
              actions.together &&
              (() => {
                putAway();
                actions.together?.();
              })
            }
          />
        ) : null}
      </View>
    </SheenContext.Provider>
  );
}

/** Skia's canvas swallows touches on web whatever its own props say. */
function PaperGrain() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Grain opacity={0.05} />
    </View>
  );
}

const styles = StyleSheet.create({
  // Seen past the last page: the inside of the back cover.
  cover: { flex: 1, backgroundColor: C.blueDeep, overflow: 'hidden' },
  back: { position: 'absolute', left: 6, zIndex: 1 },
  how: { position: 'absolute', justifyContent: 'center' },
  howWords: { fontFamily: font.outfit.semibold, fontSize: 12, lineHeight: 14, color: C.ink, textAlign: 'center' },
  add: { position: 'absolute', right: 48, zIndex: 1 },
  flip: { position: 'absolute', right: 8, zIndex: 1 },
});

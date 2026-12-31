import { Anton_400Regular } from '@expo-google-fonts/anton/400Regular';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, type ListRenderItem } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { flags } from '@/config/flags';
import type { ItemView } from '@/core';
import { artworkFor, useLookupSetting } from '@/services/lookup';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { haptic } from '../shared/haptics';
import { PullOut, usePullOut, type PullFrom } from '../shared/PullOut';
import { paintAhead, paintFirst, type Sheet } from '../shared/sheets';
import { useFormTab } from '../shared/tabs';
import { whenStill } from '../shared/turns';
import { useSharedTypeface } from '../shared/typeface';
import { ClubhouseProvider, useGust, type Clubhouse } from './clubhouse';
import { Dock } from './Dock';
import { programmeSheet } from './draw/paper';
import { flatSheet } from './draw/scarves';
import { BigTag, bigTagSheet, Programme, scarfDepth, tagTrimmings } from './Fronts';
import { HangUp } from './HangUp';
import { Header, headerHeight } from './Header';
import { PinnedScarf } from './Held';
import { measure } from './metrics';
import { C } from './palette';
import { lookOf as knit, type Look } from './pattern';
import { plateSheet } from './Plate';
import { Row } from './Row';
import { beenRows, standings, toGoRows, type WallRow } from './rows';
import { HungScarf } from './Scarf';
import { crowdMittens, raisedSheet, ScarvesUp, standFrom } from './ScarvesUp';
import { latestSize, SideWall } from './SideWall';
import { Tag } from './Tag';
import { Wall } from './Wall';
import { railWords } from './wording';

/** Paint these now, and keep them long enough for whatever shows them to be on the page. */
function keepFor(sheets: Sheet[]) {
  setTimeout(paintFirst(sheets), 4000);
}

/** How long the wall is left alone before anything is painted that is not on it. */
const STILL_MS = 2500;

/** The most room each front takes. */
const CARD = { width: 372, height: 640 };
const TAG = { width: 306, height: 478 };
const BIG_CARD = { width: 470, height: 780 };
const BIG_TAG = { width: 360, height: 540 };

/**
 * Football grounds as a rail of scarves on a clubhouse wall. What is still to
 * do hangs there as luggage tags, the next one held up across the top; what is
 * done is a knitted scarf in its colours. One page to scroll down, a rail of
 * hooks at a time, and the divisions along the top to get anywhere at once.
 */
export default function ScarfRail(props: ListFormProps) {
  const { collection, items, shortlist, rest, done, next, stats, actions } = props;
  const { width, height, fontScale } = useStageDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const face = useSharedTypeface(Anton_400Regular);
  const tabs = useFormTab(props);
  const m = useMemo(() => measure(width, height, { top, bottom }, grown(fontScale, PAINTED)), [width, height, top, bottom, fontScale]);

  const { title, sharedWith } = collection;
  const { noun, done: doneWord, todo: todoWord } = collection.wording;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only what they are made from
  const words = useMemo(() => railWords(collection), [title, sharedWith, noun, doneWord, todoWord]);

  const lookingUp = useLookupSetting((s) => s.on && s.hydrated) && flags.realArtwork;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only what it is worked out from
  const badgeOf = useCallback((item: ItemView) => (lookingUp ? artworkFor(collection, item) : undefined), [lookingUp, title, noun]);

  const keepsOne = collection.kind === 'set';

  // ---- what hangs where ------------------------------------------------------
  const places = useMemo(() => new Map(collection.items.map(({ id }, at) => [id, at])), [collection.items]);
  const looks = useRef(new Map<string, { from: unknown; title: string; look: Look }>());
  const lookOf = useCallback(
    (item: ItemView) => {
      const known = looks.current.get(item.id);
      if (known && known.from === item.facts && known.title === item.title) return known.look;
      // One that was added has no place in the set: anywhere will do, so long as it is always the same.
      const look = knit(item, places.get(item.id) ?? item.id.length * 7 + item.title.length);
      looks.current.set(item.id, { from: item.facts, title: item.title, look });
      return look;
    },
    [places],
  );
  const hookOf = useCallback(
    (item: ItemView) => {
      const number = item.facts?.number;
      return typeof number === 'number' ? number : (places.get(item.id) ?? items.findIndex(({ id }) => id === item.id)) + 1;
    },
    [places, items],
  );
  const groups = useMemo(() => standings(items, collection.items), [items, collection.items]);
  const [wanted, setOnly] = useState<string | null>(null);
  const only = groups.some(({ group }) => group === wanted) ? wanted : null;
  const rows = useMemo(() => {
    const given = { m, words, groups, only, deep: m.height - headerHeight(m, groups.length > 1) - m.dock.h };
    return tabs.tab === 'todo' ? toGoRows(given, { shortlist, rest, next, total: stats.total, keeps: keepsOne }) : beenRows(given, done);
  }, [m, words, groups, only, tabs.tab, shortlist, rest, next, stats.total, done, keepsOne]);

  const [cardSize, tagSize] = useMemo(() => {
    const [card, tag] = m.wide ? [BIG_CARD, BIG_TAG] : [CARD, TAG];
    // As much taller as the words on them, and the tag wider. `PullOut` keeps them on the page.
    return [
      { width: card.width, height: Math.round(card.height * (1 + (m.grown - 1) * 0.6)) },
      { width: Math.round(tag.width * (1 + (m.grown - 1) * 0.5)), height: Math.round(tag.height * m.grown) },
    ];
  }, [m]);

  // ---- taking things down, and putting them up -------------------------------
  const pull = usePullOut(items);
  const [takenAs, setTakenAs] = useState<'scarf' | 'tag' | 'held'>('tag');
  const pulling = pull.take;
  const been = tabs.tab === 'done';
  // The room `PullOut` gives a front.
  const roomFor = useCallback(
    (most: typeof CARD) => [Math.min(most.width, width - 40), Math.min(most.height, height - top - bottom - 40)] as const,
    [width, height, top, bottom],
  );
  /** The card and paper that every tag, or every programme, is made of: only what is written on them differs. */
  const blanks = useCallback(
    (done: boolean, yellow: boolean): Sheet[] => {
      const [w, h] = roomFor(done ? cardSize : tagSize);
      if (!done) return [bigTagSheet(yellow, w, h), plateSheet(words.went, 'green', w - 44, Math.round(50 * m.grown)), plateSheet(words.makeNext, 'claret', w - 44, Math.round(46 * m.grown))];
      return [programmeSheet(w - 24, h - Math.round(scarfDepth(h) * 0.6)), plateSheet(words.hangBack, 'green', w - 64, Math.round(46 * m.grown))];
    },
    [roomFor, cardSize, tagSize, words, m.grown],
  );
  // Painted once the wall has been still a moment, so that the first to be pulled out is there at once.
  useEffect(() => {
    let stop: (() => void) | undefined;
    const callOff = whenStill(() => {
      stop = paintAhead(been ? blanks(true, false) : keepsOne ? [...blanks(false, true), ...blanks(false, false)] : blanks(false, true));
    }, STILL_MS);
    return () => {
      callOff();
      stop?.();
    };
  }, [been, blanks, keepsOne]);
  // And if a finger is quicker than that, then before anything else.
  const ready = useCallback(
    (item: ItemView) => {
      const done = item.status === 'done';
      const [w, h] = roomFor(done ? cardSize : tagSize);
      keepFor([
        ...(done && face ? [flatSheet(lookOf(item), Math.round(w), scarfDepth(h), 0, face)] : []),
        ...blanks(done, Boolean(item.shortlisted) || !keepsOne),
        ...(done ? [] : tagTrimmings(lookOf(item), w, h)),
      ]);
    },
    [face, lookOf, blanks, roomFor, keepsOne, cardSize, tagSize],
  );
  const take = useCallback(
    (item: ItemView, from: PullFrom, as: 'scarf' | 'tag' | 'held') => {
      setTakenAs(as);
      ready(item);
      pulling(item.id, from);
    },
    [pulling, ready],
  );
  const [hanging, setHanging] = useState<ItemView | null>(null);
  const hang = useCallback((item: ItemView) => setHanging((now) => now ?? item), []);

  // ---- scarves up! -----------------------------------------------------------
  const [picked, setPicked] = useState<{ item: ItemView; roll: number } | null>(null);
  const pick = () => {
    const item = actions.pick(stats.todo > 0 ? 'todo' : 'both');
    haptic.tap();
    if (item) setPicked((now) => ({ item, roll: (now?.roll ?? 0) + 1 }));
    else haptic.warned();
  };
  const names = items.map(({ id }) => id).join();
  // The same few fill the stand whoever is ticked, so that their scarves are there when it is time.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stand = useMemo(() => standFrom(items), [names]);
  const readyStand = () => {
    if (face && !reduced) keepFor([...stand.map((item) => raisedSheet(lookOf(item), m, face)), ...crowdMittens(m)]);
  };
  const live = picked && (items.find(({ id }) => id === picked.item.id) ?? picked.item);

  const gust = useGust(reduced || pull.item !== null || hanging !== null || picked !== null);
  const shortlistIt = actions.shortlist;
  const room = useMemo<Clubhouse>(
    () => ({ m, words, collection, badgeOf, lookOf, hookOf, face, gust, pull, ready, take, hang, list: (item) => shortlistIt(item.id) }),
    [m, words, collection, badgeOf, lookOf, hookOf, face, gust, pull, ready, take, hang, shortlistIt],
  );

  const list = useRef<FlatList<WallRow>>(null);
  // Another tab, or another division: from the top.
  useEffect(() => list.current?.scrollToOffset({ offset: 0, animated: false }), [tabs.tab, only]);
  const renderItem = useCallback<ListRenderItem<WallRow>>(
    ({ item }) => <Row row={item} groups={groups} only={only} onOnly={setOnly} />,
    [groups, only],
  );
  const above = headerHeight(m, groups.length > 1);

  return (
    <ClubhouseProvider value={room}>
      <View style={styles.wall}>
        {/* First, so that it is read before the wall; its `zIndex` keeps it on top. */}
        <Header title={title} m={m} tabs={tabs} groups={groups} all={stats} only={only} onOnly={setOnly} onBack={actions.back} onAdd={actions.add} onFlip={actions.flip} />
        <View style={{ position: 'absolute', left: 0, top: above, right: 0, bottom: m.dock.h }}>
          <Wall width={m.width} height={m.height - above - m.dock.h} />
        </View>
        {m.side ? (
          <View style={{ position: 'absolute', left: 0, top: above, width: m.side, bottom: m.dock.h }}>
            <SideWall groups={groups} only={only} onOnly={setOnly} latest={done[0] ?? null} />
          </View>
        ) : null}
        <FlatList
          ref={list}
          key={`${tabs.tab}-${m.list.w}-${m.grown}`}
          data={rows}
          extraData={room}
          keyExtractor={({ key }) => key}
          renderItem={renderItem}
          getItemLayout={(_, index) => ({ index, length: rows[index]?.h ?? 0, offset: rows[index]?.top ?? 0 })}
          initialNumToRender={4}
          maxToRenderPerBatch={3}
          windowSize={5}
          style={{ position: 'absolute', left: m.list.x, width: m.list.w, top: above, bottom: m.dock.h }}
        />
        <Dock onReady={readyStand} onPick={pick} onAdd={actions.add} empty={stats.total === 0} again={stats.todo === 0} />

        {hanging ? (
          <HangUp key={hanging.id} item={hanging} tag={hanging.shortlisted || !keepsOne ? 'big' : 'small'} onHung={() => actions.tick(hanging.id)} onGone={() => setHanging(null)} />
        ) : null}
        {picked && live ? (
          <ScarvesUp
            item={live}
            roll={picked.roll}
            crowd={stand.filter(({ id }) => id !== live.id)}
            onAccept={() => {
              actions.makeNext(live.id);
              setOnly(null);
              tabs.setTab('todo');
              list.current?.scrollToOffset({ offset: 0, animated: false });
              setPicked(null);
            }}
            onAgain={pick}
            onOpen={() => {
              setPicked(null);
              actions.openItem(live.id);
            }}
            onClose={() => setPicked(null)}
            onTogether={actions.together && (() => {
              setPicked(null);
              actions.together?.();
            })}
          />
        ) : null}
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.out]}>
        <PullOut
          pull={pull}
          label={(item) => [item.title, item.subtitle].filter(Boolean).join(', ')}
          size={pull.item?.status === 'done' ? cardSize : tagSize}
          dim="rgba(26,10,6,0.78)"
          shade={false}
          edge={(item) =>
            takenAs === 'scarf' ? <HungScarf item={item} still /> : takenAs === 'held' ? (
              item.status === 'done' ? <PinnedScarf look={lookOf(item)} {...latestSize(m)} /> : <PinnedScarf look={lookOf(item)} length={m.held.length} w={m.held.w} sag={m.held.sag} />
            ) : (
              <Tag item={item} big={Boolean(item.shortlisted) || !keepsOne} size={item.shortlisted || !keepsOne ? m.big : m.small} />
            )
          }
          front={(item, { width: w, height: h, putBack }) => {
            const shared = { item, width: w, height: h, onClose: () => putBack(), onOpen: () => actions.openItem(item.id) };
            return item.status === 'done' ? (
              <Programme {...shared} onTakeDown={() => putBack(() => actions.untick(item.id))} />
            ) : (
              <BigTag
                {...shared}
                isNext={item.id === next?.id && (Boolean(item.shortlisted) || !keepsOne)}
                listed={keepsOne ? Boolean(item.shortlisted) : null}
                onWent={() => putBack(() => hang(item))}
                onNext={() => putBack(() => actions.makeNext(item.id))}
                onList={() => putBack(() => (item.shortlisted ? actions.unshortlist : actions.shortlist)(item.id))}
              />
            );
          }}
        />
        </View>
      </View>
    </ClubhouseProvider>
  );
}

const styles = StyleSheet.create({
  // Over the panelling as well.
  out: { zIndex: 4 },
  wall: { flex: 1, backgroundColor: C.brick, overflow: 'hidden' },
});

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useStageDimensions } from '@/ui/shell/stage';
import Animated, { FadeIn, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ItemView } from '@/core';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import type { ListFormProps } from '../contract';
import { catalogue } from '../catalogue';
import { pickWords } from '../shared/pickWords';
import { oneOf, wordsFor } from '../words';
import { useQueue } from '../engines/queue/useQueue';
import { haptic } from '../shared/haptics';
import { BulbSwitch, Dock, MachineKey, NeverMind, TogetherSign } from './Dock';
import { slotSheet } from './fittings';
import { paintAhead, paintFirst } from '../shared/sheets';
import { Foyer } from './Foyer';
import { layoutFoyer } from './layout';
import { Marquee } from './Marquee';
import { colour } from './palette';
import { paperOrders, shadowSheet, stubSheet } from './paper';
import { Paper } from './PaperImage';
import { FlyingStub, Pile } from './Pile';
import { stockFor, tearFor, whoHas } from './print';
import { Riffle } from './Riffle';
import { EmptyFoyer, Label } from './Signs';
import { Strip } from './Strip';
import type { Pose } from './tear';
import { NoticeTicket, TonightTicket, type Arrival } from './Tonight';

/** How long the landed stub covers the real one in the pile while that loads. */
const HANDOVER_MS = 180;

/** Films as cinema tickets: tear the stub off tonight's once you have seen it. */
export default function CinemaTickets(props: ListFormProps) {
  const { collection, stats, actions, next } = props;
  const { width, height, column, fontScale } = useStageDimensions();
  const text = grown(fontScale, PAINTED);
  const insets = useSafeAreaInsets();
  // One object per screen size: the curtain behind is only repainted for a new one.
  const layout = useMemo(() => layoutFoyer(width, height, insets, column, text), [width, height, insets, column, text]);
  const still = useReducedMotion();

  const queue = useQueue(props, {
    steps: still ? 0 : 8,
    firstStepMs: 75,
    lastStepMs: 215,
    onStep: haptic.step,
  });
  const { featured, upcoming, pile, pick } = queue;

  const [withWatched, setWithWatched] = useState(false);
  // The torn stub's own copy of its film, held until it has settled.
  const [flight, setFlight] = useState<{ item: ItemView; ordinal: number; date: string } | null>(null);
  const pose = useSharedValue<Pose>({ x: 0, y: 0, turn: 0 });

  // The ticket already in the slot when the doors open makes no entrance.
  const [doors, setDoors] = useState<'opening' | 'open'>('opening');
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDoors('open'));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Then print the papers not on show yet, a little at a time, while all is still.
  const moving = queue.ticking || flight !== null || pick.phase === 'shuffling';
  useEffect(() => {
    if (doors !== 'open' || moving) return;
    let stop = () => {};
    const timer = setTimeout(() => {
      stop = paintAhead(paperOrders(layout));
    }, 500);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [doors, moving, layout]);

  // Torn off before it was painted: it goes first, so that it flies as itself.
  useEffect(() => {
    if (!flight) return;
    const { h, stubW } = layout.ticket;
    return paintFirst([stubSheet(h, stubW, stockFor(flight.item), tearFor(flight.item)), shadowSheet('stub', h, stubW)]);
  }, [flight, layout]);

  const onTorn = () => {
    const item = queue.beginTick();
    if (!item) return;
    haptic.slam();
    setFlight({ item, ordinal: pile.length, date: new Date().toISOString() });
  };

  const handover = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (handover.current && clearTimeout(handover.current)), []);
  const latest = useRef(queue);
  useEffect(() => {
    latest.current = queue;
  });
  const onLanded = useCallback(() => {
    latest.current.tickFeatured();
    handover.current = setTimeout(() => setFlight(null), HANDOVER_MS);
  }, []);

  // Leaving with a stub in the air must not lose the tick.
  const leaveBy = (exit: () => void) => () => {
    if (queue.ticking) queue.tickFeatured();
    exit();
  };
  const flip = leaveBy(actions.flip);
  const add = leaveBy(actions.add);
  const openItem = (item: ItemView) => actions.openItem(item.id);

  const { noun, done: doneWord, home } = wordsFor(collection, 'cinema-tickets');
  const empty = stats.total === 0;
  const allDone = !empty && stats.todo === 0;
  const pool = allDone ? 'done' : withWatched && stats.done > 0 ? 'both' : 'todo';
  const shuffling = pick.phase === 'shuffling';
  const revealed = pick.phase === 'revealed';
  const busy = shuffling || flight !== null;
  const arrival: Arrival = doors !== 'open' ? 'still' : revealed ? 'print' : 'rise';
  const hiddenStubs = pile.length - layout.pile.capacity;
  const inTheAir = flight ?? (featured?.status === 'todo' ? { item: featured, ordinal: pile.length, date: '' } : null);

  return (
    <View style={styles.room}>
      <Foyer layout={layout} />
      <Marquee
        layout={layout}
        collection={collection}
        stats={stats}
        onBack={leaveBy(actions.back)}
        onAdd={add}
        onFlip={flip}
      />
      <Animated.View entering={FadeIn.duration(220)} pointerEvents="box-none" style={styles.printed}>
        <Label layout={layout} y={layout.tonight.labelY}>
          {shuffling ? 'The machine is choosing' : revealed ? 'How about' : home ? 'Tonight' : 'Next up'}
        </Label>

        {empty ? (
          <EmptyFoyer layout={layout} noun={noun} home={home} />
        ) : (
          <>
            <Label
              layout={layout}
              y={layout.strip.labelY}
              at={layout.strip.down ? { left: layout.strip.x, width: layout.strip.itemW } : undefined}
              note={upcoming.length > 3 ? `${upcoming.length} waiting` : ''}>
              {home ? 'Up next' : 'In the queue'}
            </Label>
            <Strip upcoming={upcoming} layout={layout} onOpen={openItem} onFlip={add} />
            <Label
              layout={layout}
              y={layout.pile.labelY}
              note={hiddenStubs > 0 ? `+${hiddenStubs} more` : ''}
              noteLabel={`${hiddenStubs} more ${doneWord}. Turn over to see them all`}
              onNote={flip}>
              Stubs
            </Label>
            <Pile pile={pile} collection={collection} layout={layout} onOpen={openItem} />
          </>
        )}

        {shuffling ? (
          <Riffle
            sequence={pick.sequence}
            index={pick.index}
            before={featured}
            collection={collection}
            layout={layout}
          />
        ) : featured ? (
          <TonightTicket
            key={`${featured.id}-${featured.status}`}
            item={featured}
            collection={collection}
            layout={layout}
            arrival={arrival}
            pose={pose}
            torn={flight?.item.id === featured.id}
            onTorn={onTorn}
            onOpen={() => openItem(featured)}
          />
        ) : (
          <NoticeTicket
            layout={layout}
            onPress={add}
            hint="Adds to the list"
            copy={
              empty
                ? { head: home ? 'Screen one · doors open' : 'Doors open', title: 'Coming soon', foot: `Your first ${noun}` }
                : { head: `All ${stats.total} ${doneWord}`, title: home ? 'House full' : 'All torn', foot: 'Tap to add more' }
            }
          />
        )}
        <View pointerEvents="none" style={styles.through}>
          {layout.strip.down && !empty ? (
            <Paper sheet={slotSheet(layout.strip.itemW + 16)} x={layout.strip.x - 8} y={layout.tonight.slotY} />
          ) : null}
          <Paper
            sheet={slotSheet(layout.ticket.w + 16)}
            x={layout.ticket.x - 8}
            y={layout.tonight.slotY}
          />
        </View>

        {inTheAir ? (
          <FlyingStub
            item={inTheAir.item}
            collection={collection}
            layout={layout}
            pose={pose}
            ordinal={inTheAir.ordinal}
            date={inTheAir.date}
            flying={flight !== null}
            onLanded={onLanded}
          />
        ) : null}

        {empty ? (
          <Dock layout={layout}>
            <MachineKey label={`Add ${oneOf(noun)}`} icon="ticket" height={layout.dock.buttonH} onPress={add} />
          </Dock>
        ) : revealed ? (
          <Dock
            layout={layout}
            row={
              <>
                <NeverMind
                  label={next && next.id !== pick.pick.id ? `No, keep ${next.title}` : 'Never mind'}
                  onPress={queue.dismissPick}
                />
                {actions.together ? (
                  <TogetherSign
                    onPress={() => {
                      queue.dismissPick();
                      actions.together?.();
                    }}
                  />
                ) : null}
              </>
            }>
            {pick.pick.status === 'todo' ? (
              <MachineKey
                label={home ? `Make it tonight's ${noun}` : `Make it the next ${noun}`}
                icon="ticket"
                grow={1.7}
                height={layout.dock.buttonH}
                onPress={queue.acceptPick}
              />
            ) : (
              <MachineKey
                label="Look at the stub"
                icon="ticket"
                grow={1.4}
                height={layout.dock.buttonH}
                onPress={() => openItem(pick.pick)}
              />
            )}
            <MachineKey label="Pick again" icon="again" quiet height={layout.dock.buttonH} onPress={queue.rerollPick} />
          </Dock>
        ) : (
          <Dock
            layout={layout}
            how={allDone ? undefined : catalogue['cinema-tickets'].howToTick}
            row={
              allDone || stats.done === 0 ? null : (
                <BulbSwitch
                  label={`Include ones ${whoHas(collection)} ${doneWord}`}
                  on={withWatched}
                  onChange={setWithWatched}
                />
              )
            }>
            <MachineKey
              label={allDone ? pickWords(collection).again : pickWords(collection).full}
              icon="dice"
              height={layout.dock.buttonH}
              disabled={busy}
              onPress={() => void queue.startPick(pool)}
            />
          </Dock>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: colour.velvetMid, overflow: 'hidden' },
  printed: { ...StyleSheet.absoluteFill },
  through: { position: 'absolute', left: 0, top: 0 },
});

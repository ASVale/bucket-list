import IconArrowLeft from '@tabler/icons-react-native/IconArrowLeft';
import IconArrowRight from '@tabler/icons-react-native/IconArrowRight';
import IconCheck from '@tabler/icons-react-native/IconCheck';
import IconClock from '@tabler/icons-react-native/IconClock';
import IconListCheck from '@tabler/icons-react-native/IconListCheck';
import IconX from '@tabler/icons-react-native/IconX';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { durationsIn, type RecipeDetails } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { useLayout } from '../layout';
import { BrassButton, ChalkButton, RoundButton } from './controls';
import { clearCooking, setCooking, startTimer, timerFor, useCooking, useKitchen } from './kitchen';
import { Chalk, ChalkLine, kitchen, Slate, Worktop } from './paint';
import { Gathering, StepText } from './parts';
import { paths, Room, type AtHand } from './Room';
import { TimerRail } from './TimerRail';
import { useAwake } from './useAwake';
import { linesFor, portionsLabel, usePortions } from './useRecipe';
import { LiveView } from '../a11y/Live';

/** Cooking: one thing at a time, large enough to read from the other side of the worktop. */
export function CookRecipe({ listId, itemId }: { listId: string; itemId: string }) {
  return (
    <Room listId={listId} itemId={itemId}>
      {(at) => (at.recipe ? <Cooking {...at} recipe={at.recipe} /> : <Nothing {...at} />)}
    </Room>
  );
}

function Nothing({ list, item }: AtHand) {
  const router = useRouter();
  return (
    <View style={styles.room}>
      <Worktop />
      <View style={styles.nothing}>
        <Slate>
          <View style={styles.nothingIn}>
            <Chalk size={34}>There is no recipe to cook from yet.</Chalk>
            <BrassButton label="Write it down" onPress={() => router.replace(paths(list.collection.id, item.id).recipe as never)} />
          </View>
        </Slate>
      </View>
    </View>
  );
}

/** How far a page is dragged before it turns; a flick needs less. */
const TURN = 70;

function Cooking({ list, item, recipe }: AtHand & { recipe: RecipeDetails }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { size } = useLayout();
  const beside = size === 'regular';
  const reduced = useReducedMotion();
  const listId = list.collection.id;
  const to = paths(listId, item.id);
  useAwake();

  const portions = usePortions(listId, item.id, recipe);
  const { got, page: at = 0 } = useCooking(listId, item.id);
  const lines = linesFor(recipe, portions.factor);
  const things = lines.filter((line) => !line.heading);
  const { method } = recipe;
  const last = method.length + 1;
  const page = Math.min(at, last);
  const step = page >= 1 && page <= method.length ? method[page - 1] : undefined;
  const [looking, setLooking] = useState(false);
  const missing = things.filter(({ index }) => !got.includes(index)).length;

  const turnTo = (next: number) => {
    if (next < 0 || next > last) return;
    haptic.step();
    setLooking(false);
    setCooking(listId, item.id, { page: next });
  };
  const toggle = (index: number) =>
    setCooking(listId, item.id, { got: got.includes(index) ? got.filter((one) => one !== index) : [...got, index] });
  const leave = () => (router.canGoBack() ? router.back() : router.replace(to.recipe as never));
  const finish = () => {
    useStore.getState().tick(listId, item.id);
    haptic.ticked();
    clearCooking(listId, item.id);
    router.replace(`/list/${listId}/rate/${item.id}`);
  };
  const again = () => {
    useStore.getState().setDoneAt(listId, item.id, new Date());
    haptic.ticked();
    clearCooking(listId, item.id);
    leave();
  };

  // --- Turning the page by swiping ---
  const downX = useSharedValue(0);
  const x = useSharedValue(0);
  const turnBy = (by: number) => turnTo(page + by);
  const [canBack, canOn] = [page > 0, page < last];
  const pan = usePanGesture({
    enabled: !looking,
    activeOffsetX: [-14, 14],
    failOffsetY: [-14, 14],
    onBegin: (event) => {
      'worklet';
      downX.set(event.absoluteX);
    },
    onUpdate: (event) => {
      'worklet';
      const dx = event.absoluteX - downX.get();
      // Stiff at the first and last page: there is nothing past them.
      x.set((dx > 0 ? canBack : canOn) ? dx * 0.7 : dx * 0.12);
    },
    onDeactivate: (event) => {
      'worklet';
      const dx = event.absoluteX - downX.get();
      const sure = Math.abs(dx) > TURN || (Math.abs(dx) > 24 && Math.abs(event.velocityX) > 500 && event.velocityX * dx > 0);
      x.set(withSpring(0, { damping: 22, stiffness: 240 }));
      if (sure && !event.canceled && (dx > 0 ? canBack : canOn)) scheduleOnRN(turnBy, dx > 0 ? -1 : 1);
    },
  });
  const follow = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  const gathering = <Gathering lines={lines} got={got} onToggle={toggle} on="slate" />;
  const forWhom = `For ${portions.now} ${portionsLabel(portions)}. ${missing === 0 ? 'You have everything.' : missing === things.length ? 'Tick them off as you go.' : `${missing} to find.`}`;
  const heading = (
    <>
      <Chalk accessibilityRole="header" size={beside ? 42 : 38}>Get these out</Chalk>
      <ChalkLine width={190} />
      <LiveView says={forWhom} arrives={false}>
        <Chalk size={23} tone={kitchen.dusty}>{forWhom}</Chalk>
      </LiveView>
    </>
  );

  let body: ReactNode;
  if (step !== undefined) {
    body = (
      <>
        <Chalk accessibilityRole="header" size={beside ? 40 : 34} tone={kitchen.yellow}>{`Step ${page} of ${method.length}`}</Chalk>
        <LiveView says={step}>
          <StepText step={step} style={[styles.step, beside && styles.stepLarge, step.length > 260 && (beside ? styles.stepLongLarge : styles.stepLong)]} mark={styles.time} />
        </LiveView>
        <Timers step={step} number={page} listId={listId} itemId={item.id} title={item.title} />
        <Chalk size={22} numberOfLines={2} tone={kitchen.dusty} style={styles.after}>
          {page < method.length ? `Next: ${method[page]}` : 'That is the last step.'}
        </Chalk>
      </>
    );
  } else if (page === 0) {
    body = beside ? (
      <>
        <Chalk accessibilityRole="header" size={50}>{item.title}</Chalk>
        <ChalkLine width={240} />
        <Chalk size={29} tone={kitchen.dusty} style={styles.opening}>
          {`Get everything out first, and tick it off beside this. Then there ${method.length === 1 ? 'is one step' : `are ${method.length} steps`}, one at a time.`}
        </Chalk>
        <View role="list" style={styles.ahead}>
          {method.map((text, index) => (
            <View key={index} role="listitem" style={styles.aheadRow}>
              <Chalk size={27} tone={kitchen.pink} style={styles.aheadNumber}>{index + 1}</Chalk>
              <Chalk size={24} numberOfLines={1} style={styles.fill}>{text}</Chalk>
            </View>
          ))}
        </View>
      </>
    ) : (
      <>
        {heading}
        <View style={styles.gathering}>{gathering}</View>
      </>
    );
  } else {
    body = (
      <View style={styles.end}>
        <Chalk accessibilityRole="header" size={beside ? 66 : 54} style={styles.centred}>Dish up!</Chalk>
        <ChalkLine width={210} color={kitchen.pink} />
        <Chalk size={26} tone={kitchen.dusty} style={styles.centred}>
          {item.status === 'done'
            ? `${item.title} is on the board already${item.doneAt ? `, from ${dayMonthYear(item.doneAt)}` : ''}.`
            : `That was the last step of ${item.title}.`}
        </Chalk>
        {item.status === 'done' ? (
          <>
            <BrassButton label="All done" onPress={() => { clearCooking(listId, item.id); leave(); }} style={styles.finish} />
            <ChalkButton label="Change its date to today" onPress={again} style={styles.finish} />
          </>
        ) : (
          <BrassButton label="Cooked it" icon={IconCheck} onPress={finish} style={styles.finish} />
        )}
      </View>
    );
  }

  const nextLabel = page === 0 ? (method.length ? 'Start' : 'Finish') : page === method.length ? 'Finish' : 'Next';
  return (
    <View style={styles.room}>
      <Worktop />
      <View style={{ height: insets.top }} />
      <View style={[styles.bar, beside && { paddingHorizontal: 24 }]}>
        <RoundButton say="Stop cooking for now" icon={IconX} onPress={leave} />
        <Tally at={page} of={method.length} />
        {!beside && page > 0 ? (
          <RoundButton say={looking ? 'Back to the step' : 'Look at the ingredients'} icon={looking ? IconX : IconListCheck} onPress={() => setLooking(!looking)} />
        ) : (
          <View style={{ width: 44 }} />
        )}
      </View>
      <TimerRail itemId={item.id} />
      <View style={[styles.main, beside && styles.mainWide]}>
        {beside ? (
          <Slate style={styles.side}>
            <ScrollView contentContainerStyle={styles.sideInner}>
              {heading}
              <View style={styles.gathering}>{gathering}</View>
            </ScrollView>
          </Slate>
        ) : null}
        <Slate style={styles.board}>
          {looking ? (
            <ScrollView contentContainerStyle={styles.inner}>
              {heading}
              <View style={styles.gathering}>{gathering}</View>
            </ScrollView>
          ) : (
            <GestureDetector gesture={pan}>
              <Animated.View style={[styles.fill, follow]}>
                <Animated.View key={page} entering={reduced ? undefined : FadeIn.duration(200)} style={styles.fill}>
                  <ScrollView contentContainerStyle={[styles.inner, beside && styles.innerWide, page === last && styles.innerEnd]}>{body}</ScrollView>
                </Animated.View>
              </Animated.View>
            </GestureDetector>
          )}
          <View style={[styles.turns, { marginBottom: 10 }]}>
            <ChalkButton label="Back" say={page === 1 ? 'Back to the ingredients' : 'Back a step'} icon={IconArrowLeft} disabled={!canBack} onPress={() => turnBy(-1)} style={styles.turn} />
            {canOn ? (
              <BrassButton label={nextLabel} say={nextLabel === 'Next' ? 'Next step' : nextLabel} icon={IconArrowRight} onPress={() => turnBy(1)} style={styles.turnOn} />
            ) : (
              <View style={styles.turnOn} />
            )}
          </View>
        </Slate>
      </View>
      <View style={{ height: Math.max(insets.bottom, 12) }} />
    </View>
  );
}

/** A stroke of chalk for each step; the ones behind you are filled in. */
function Tally({ at, of }: { at: number; of: number }) {
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.tally}>
      {Array.from({ length: of }, (_, index) => (
        <View
          key={index}
          style={[styles.stroke, { backgroundColor: index + 1 < at ? kitchen.green : index + 1 === at ? kitchen.yellow : 'rgba(244,241,232,0.42)', transform: [{ rotate: `${((index * 7) % 5) - 2}deg` }] }]}
        />
      ))}
    </View>
  );
}

/** A timer for each length of time the step names. */
function Timers({ step, number, listId, itemId, title }: { step: string; number: number; listId: string; itemId: string; title: string }) {
  const timers = useKitchen((state) => state.timers);
  const times = durationsIn(step).filter(({ seconds }, index, all) => all.findIndex((one) => one.seconds === seconds) === index);
  if (times.length === 0) return null;
  return (
    <View style={styles.timers}>
      {times.map(({ text, seconds }) => {
        const running = timerFor(timers, listId, itemId, number, seconds);
        return (
          <Pressable
            key={seconds}
            accessibilityRole="button"
            accessibilityLabel={running ? `Timer for ${text}, ${running.rung ? 'up' : 'set'}. It is at the top of the page.` : `Set a timer for ${text}`}
            aria-disabled={!!running}
            disabled={!!running}
            onPress={() => {
              haptic.thud();
              startTimer({ listId, itemId, title, step: number, text, seconds });
            }}
            style={({ pressed }) => [styles.timer, running && styles.timerSet, pressed && { opacity: 0.6 }]}>
            {running ? <IconCheck size={22} color={kitchen.green} /> : <IconClock size={22} color={kitchen.yellow} />}
            <Chalk size={24} tone={running ? kitchen.green : kitchen.yellow}>{running ? (running.rung ? `${text}, up` : `${text}, set`) : `Time ${text}`}</Chalk>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  room: { flex: 1, backgroundColor: '#80512E' },
  nothing: { flex: 1, justifyContent: 'center', padding: 24, width: '100%', maxWidth: 520, alignSelf: 'center' },
  nothingIn: { padding: 22, gap: 18 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8 },
  tally: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 5, height: 26 },
  stroke: { flex: 1, maxWidth: 6, borderRadius: 3 },
  main: { flex: 1, paddingHorizontal: 12, paddingTop: 4 },
  mainWide: { flexDirection: 'row', gap: 20, paddingHorizontal: 24 },
  side: { width: '36%', maxWidth: 400 },
  sideInner: { padding: 18, paddingBottom: 26 },
  board: { flex: 1 },
  inner: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 24, gap: 8 },
  innerWide: { paddingHorizontal: 34, paddingTop: 30 },
  innerEnd: { flexGrow: 1, justifyContent: 'center' },
  gathering: { marginTop: 8 },
  opening: { marginTop: 10, maxWidth: 560 },
  ahead: { marginTop: 14 },
  aheadRow: { flexDirection: 'row', alignItems: 'center', minHeight: 42, borderBottomWidth: 1, borderBottomColor: 'rgba(191,211,201,0.18)' },
  aheadNumber: { width: 40 },
  // Printed, not chalked: this is read at arm's length with a pan in the other hand.
  step: { marginTop: 6, paddingHorizontal: 5, fontFamily: font.inter.semibold, fontSize: 27, lineHeight: 39, color: kitchen.chalk },
  stepLong: { fontSize: 23, lineHeight: 34 },
  stepLarge: { fontSize: 36, lineHeight: 52 },
  stepLongLarge: { fontSize: 30, lineHeight: 44 },
  time: { color: kitchen.yellow },
  after: { marginTop: 18 },
  timers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, paddingLeft: 4 },
  timer: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, borderWidth: 1.8, borderColor: kitchen.yellow, borderStyle: 'dashed',
    borderTopLeftRadius: 13, borderTopRightRadius: 8, borderBottomRightRadius: 15, borderBottomLeftRadius: 9,
  },
  timerSet: { borderColor: kitchen.green, borderStyle: 'solid' },
  end: { alignItems: 'center', gap: 14 },
  centred: { textAlign: 'center' },
  finish: { minWidth: 230, marginTop: 6 },
  turns: { flexDirection: 'row', gap: 12, paddingHorizontal: 14, paddingTop: 10 },
  turn: { flex: 1 },
  turnOn: { flex: 1.7 },
});

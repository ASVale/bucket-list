import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle } from 'react-native-reanimated';

import type { Collection } from '@/core';

import type { PickState } from '../engines/rows';
import { ArrivalsSign } from './Dock';
import { useFlaps } from './flaps/FlapOverlay';
import type { Board } from './metrics';
import { colour } from './palette';
import { Sign } from './Signs';

export interface TopSignsProps {
  collection: Collection;
  todo: number;
  done: number;
  pick: PickState;
  /** Where the Arrivals sign sits in the scrolling content. */
  arrivalsTop: number;
  metrics: Board;
  onTop: () => void;
}

/**
 * The sign for whichever section is under it. Departures is pushed off by
 * Arrivals as that scrolls up, and gives way to "Now boarding" for a pick.
 */
export function TopSigns(props: TopSignsProps) {
  const { collection, todo, done, pick, arrivalsTop, metrics, onTop } = props;
  const { scrollY } = useFlaps();
  const { listTop, signHeight, signGap, pad, width, words, grown } = metrics;
  const full = signHeight + signGap;
  const picking = pick.phase !== 'idle';

  const departures = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: picking
          ? 0
          : Math.max(-full - 40, Math.min(0, arrivalsTop - scrollY.get() - full)),
      },
    ],
  }));
  const arrivals = useAnimatedStyle(() => ({
    transform: [{ translateY: !picking && arrivalsTop - scrollY.get() <= 0 ? 0 : -full * 2 }],
  }));

  // The list's name goes on the sign in full: without the wording, or on two lines, if it has to.
  const count = `${todo} left`;
  const room = Math.floor((width - pad * 2 - 80 - count.length * 7.9 * grown) / (7 * grown));
  const same = words.todoSign.toLowerCase() === collection.wording.todo.toLowerCase();
  const worded = same ? collection.title : `${collection.title} · ${collection.wording.todo}`;
  const detail = worded.length <= room ? worded : collection.title;

  const lead = { width, height: full, paddingHorizontal: pad };
  return (
    <View pointerEvents="box-none" style={[styles.window, { top: listTop, width, height: full + 26 }]}>
      <Animated.View style={[styles.sign, lead, departures]}>
        {pick.phase === 'revealed' ? (
          <Animated.View key={pick.roll} entering={FadeIn.duration(160)}>
            <Sign
              kind={pick.item.status === 'done' ? 'arrivals' : 'departures'}
              title={pick.item.status === 'done' ? words.againSign : words.pickedSign}
              detail={pick.item.title}
              height={signHeight}
              trains={words.trains}
              grown={grown}
            />
          </Animated.View>
        ) : (
          <Sign
            kind="departures"
            title={words.todoSign}
            detail={detail}
            long={detail.length > room}
            count={count}
            height={signHeight}
            trains={words.trains}
            grown={grown}
          />
        )}
        <LinearGradient
          colors={['rgba(255,204,0,0.13)', 'rgba(255,204,0,0)']}
          style={[styles.spill, { top: signHeight, width }]}
        />
      </Animated.View>
      <Animated.View style={[styles.sign, lead, arrivals]}>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={`Scrolls to ${words.todoSign}`}
          onPress={onTop}>
          <ArrivalsSign collection={collection} count={done} metrics={metrics} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  /** Over the flaps, though it comes before the list. */
  window: { position: 'absolute', left: 0, overflow: 'hidden', zIndex: 1 },
  sign: { position: 'absolute', left: 0, top: 0, backgroundColor: colour.board },
  /** Light from the sign falling on the first row of flaps. */
  spill: { position: 'absolute', left: 0, height: 32, pointerEvents: 'none' },
});

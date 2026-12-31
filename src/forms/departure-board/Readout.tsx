import IconPlane from '@tabler/icons-react-native/IconPlane';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { pluralOf, type Collection, type ItemView, type Stats } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { LiveStrip } from './flaps/LiveStrip';
import { moreReadout, REGULAR, type Board } from './metrics';
import { colour } from './palette';
import { haptic } from '../shared/haptics';

/** The UN's 193 members: a country list this long really is the world. */
const WORLD = 193;

/** "17% of the world" only when the list is every country; else its noun. */
export function shareOf(collection: Collection, stats: Stats): string {
  const { noun } = collection.wording;
  const world =
    noun === 'country' &&
    stats.total >= WORLD &&
    collection.items.filter((item) => item.facts?.iso2).length >= WORLD;
  return `${stats.percent}% of ${world ? 'the world' : pluralOf(noun)}`;
}

/** Progress as the board tells it: a counter, a share, and a taxiing plane. */
export function Readout({
  collection,
  stats,
  metrics,
  landable,
  onLand,
}: {
  collection: Collection;
  stats: Stats;
  metrics: Board;
  /** The next one: the line under the share says how to land it. Null when there is none, or it is busy. */
  landable: ItemView | null;
  onLand: (id: string) => void;
}) {
  const { pad, width, status, readoutTop, words, grown } = metrics;
  /** Bigger words need more room above the track: the hint is on a line of its own there. */
  const more = moreReadout(grown);
  const reduced = useReducedMotion();
  const complete = stats.total > 0 && stats.done === stats.total;
  const track = width - pad * 2;
  const share = stats.total > 0 ? stats.done / stats.total : 0;

  const along = useSharedValue(0);
  useEffect(() => {
    along.set(
      reduced
        ? share
        : withDelay(350, withTiming(share, { duration: 900, easing: Easing.out(Easing.cubic) })),
    );
  }, [along, reduced, share]);

  // Finished: the runway lights chase, slowly, for as long as you look.
  const chase = useSharedValue(0);
  useEffect(() => {
    if (!complete || reduced) {
      chase.set(0);
      return;
    }
    chase.set(withRepeat(withTiming(1, { duration: 2200, easing: Easing.linear }), -1));
  }, [chase, complete, reduced]);

  const bar = useAnimatedStyle(() => ({ width: along.get() * track }));
  const plane = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.min(track - 18, Math.max(0, along.get() * track - 9)) }],
  }));
  const glint = useAnimatedStyle(() => ({
    opacity: chase.get() === 0 ? 0 : 1,
    transform: [{ translateX: chase.get() * (track + 80) - 80 }],
  }));

  // The share goes up a little, to make room for the hint on the line below.
  const digits = Math.max(2, String(stats.total).length);
  const phrase = complete
    ? words.complete
    : stats.total === 0
      ? words.nothing
      : shareOf(collection, stats);

  const hintSize = width < 360 ? 10.5 : width >= REGULAR ? 13 : 11.5;
  const room = Math.floor((track - 128 - (grown - 1) * 60) / (hintSize * grown * 0.52));
  const asked = landable ? words.hint(landable.title, room) : '';
  const hint = grown > 1 && asked.length > room ? 'Hold a row, or tap here' : asked;

  return (
    <>
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${stats.done} of ${stats.total} ${words.landed}, ${shareOf(collection, stats)}`}
      accessibilityValue={{ min: 0, max: 100, now: stats.percent }}
      style={{ position: 'absolute', left: pad, top: readoutTop, width: track }}>
      <View style={[styles.line, { paddingTop: more }]}>
        <LiveStrip
          text={String(stats.done).padStart(digits, ' ')}
          tone={complete ? 'landed' : 'white'}
          size={status}
          scale="small"
          x={pad}
          y={readoutTop + more}
          delay={120}
        />
        <Text maxFontSizeMultiplier={PAINTED} style={styles.total}>
          / {stats.total}
        </Text>
        <Text
          maxFontSizeMultiplier={PAINTED}
          numberOfLines={1}
          style={[styles.share, complete && { color: colour.landed }, hint ? { transform: [{ translateY: -8 - more * 0.75 }] } : null]}>
          {complete ? `100% · ${phrase}` : phrase}
        </Text>
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.bar, bar]} />
        <Animated.View style={[styles.glint, glint]} />
      </View>
      {stats.total > 0 ? (
        <Animated.View style={[styles.plane, plane]}>
          <IconPlane size={18} color={colour.board} fill={colour.landed} strokeWidth={1.4} />
        </Animated.View>
      ) : null}
    </View>
    {hint && landable ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.land(landable.title)}
        onPress={() => {
          haptic.tap();
          onLand(landable.id);
        }}
        style={({ pressed }) => [styles.hint, { right: pad, top: readoutTop - 5, height: 44 + more, opacity: pressed ? 0.6 : 1 }]}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.hintText, { fontSize: hintSize }]}>
          {hint.replace(/tap here$/, '')}
          <Text style={styles.tapHere}>tap here</Text>
        </Text>
      </Pressable>
    ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  hint: { position: 'absolute', minWidth: 140, alignItems: 'flex-end', justifyContent: 'flex-end', paddingBottom: 9 },
  hintText: { fontFamily: font.inter.medium, lineHeight: 15, color: '#C9C9CE' },
  tapHere: { color: colour.yellow, textDecorationLine: 'underline' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  total: { fontFamily: font.spaceMono.bold, fontSize: 15, color: colour.grey },
  share: {
    flex: 1,
    textAlign: 'right',
    fontFamily: font.mono.medium,
    fontSize: 12.5,
    color: '#A5A5AB',
  },
  track: {
    marginTop: 11,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#1E1E22',
    overflow: 'hidden',
  },
  bar: { height: 5, borderRadius: 3, backgroundColor: colour.landed },
  glint: {
    position: 'absolute',
    top: 0,
    width: 80,
    height: 5,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  plane: { position: 'absolute', left: 0, bottom: -6.5 },
});

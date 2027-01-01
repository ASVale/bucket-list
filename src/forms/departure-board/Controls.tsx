import IconDice5 from '@tabler/icons-react-native/IconDice5';
import IconListDetails from '@tabler/icons-react-native/IconListDetails';
import IconPlaneArrival from '@tabler/icons-react-native/IconPlaneArrival';
import IconPlaneDeparture from '@tabler/icons-react-native/IconPlaneDeparture';
import IconTrain from '@tabler/icons-react-native/IconTrain';
import IconX from '@tabler/icons-react-native/IconX';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import type { PickPool } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import type { PickState } from '../engines/rows';
import type { PickWords } from '../shared/pickWords';
import { haptic } from '../shared/haptics';
import type { Board } from './metrics';
import { REGULAR } from './metrics';
import { colour } from './palette';

const POOLS = ['todo', 'done', 'both'] as const satisfies readonly PickPool[];

export interface ControlsProps {
  metrics: Board;
  pick: PickState;
  pool: PickPool;
  poolSizes: Record<PickPool, number>;
  /** True while flaps are turning for something else. */
  busy: boolean;
  onPool: (pool: PickPool) => void;
  onSpin: () => void;
  onAgain: () => void;
  onAccept: () => void;
  onOpen: () => void;
  onDismiss: () => void;
  onTogether?: () => void;
  onAdd: () => void;
  pickWords: PickWords;
}

/** The desk under the board: choose what to spin, spin, then decide. */
export function Controls(props: ControlsProps) {
  const { metrics, pick, pool, poolSizes, busy } = props;
  const { words, grown, controlsHeight: height } = metrics;
  const position = {
    position: 'absolute' as const,
    left: metrics.pad,
    right: metrics.pad,
    top: metrics.controlsTop,
  };

  if (poolSizes.both === 0) {
    return (
      <View style={[position, styles.row]}>
        <Key height={height} label="Add some" lit onPress={props.onAdd}>
          <IconListDetails size={20} color={colour.ink} />
        </Key>
      </View>
    );
  }

  if (pick.phase === 'revealed') {
    const been = pick.item.status === 'done';
    return (
      <>
      {props.onTogether ? (
        // Where the share of the list is given the rest of the time.
        <Animated.View entering={FadeIn.duration(200)} // Clear of the counter at the other end of the line.
          style={[styles.together, { right: metrics.pad, top: metrics.readoutTop - 10, maxWidth: metrics.width - metrics.pad * 2 - metrics.status.pitch * 3 - 8 - 46 * grown }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose it together instead"
            hitSlop={{ left: 8 }}
            onPress={() => {
              haptic.tap();
              props.onTogether?.();
            }}
            style={({ pressed }) => [styles.togetherKey, { opacity: pressed ? 0.6 : 1 }]}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.togetherText}>Choose it together instead</Text>
          </Pressable>
        </Animated.View>
      ) : null}
      <Animated.View entering={FadeIn.duration(200)} style={[position, styles.row]}>
        <Key
          height={height}
          label={been ? 'Look back' : 'Make it next'}
          hint={been ? `Opens ${pick.item.title}` : `Moves ${pick.item.title} to the top`}
          lit
          onPress={been ? props.onOpen : props.onAccept}
        />
        <Key height={height} label="Pick again" onPress={props.onAgain} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to the full board"
          onPress={() => {
            haptic.tap();
            props.onDismiss();
          }}
          style={({ pressed }) => [styles.key, styles.close, { height }, pressed && styles.pressed]}>
          <IconX size={22} color={colour.white} />
        </Pressable>
      </Animated.View>
      </>
    );
  }

  const spinning = pick.phase === 'shuffling';
  return (
    <View style={[position, styles.row]}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="What to pick from"
        style={[styles.switch, { height }, spinning && styles.resting]}>
        {POOLS.map((value) => {
          const code = words.codes[value];
          const name = value === 'both' ? 'All' : value === 'todo' ? words.todoSign : words.doneSign;
          const on = value === pool;
          const none = poolSizes[value] === 0;
          const ink = on ? colour.ink : none ? '#4A4A50' : '#B4B4BA';
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={`${name}, ${poolSizes[value]}`}
              aria-checked={on}
              aria-disabled={none || spinning}
              disabled={none || spinning}
              onPress={() => {
                haptic.step();
                props.onPool(value);
              }}
              style={styles.stop}>
              {on ? <View style={styles.stopOn} /> : null}
              <View style={styles.icons}>
                {words.trains ? (
                  <IconTrain size={18} color={ink} />
                ) : value !== 'done' ? (
                  <IconPlaneDeparture size={value === 'both' ? 15 : 18} color={ink} />
                ) : null}
                {value !== 'todo' && !words.trains ? (
                  <IconPlaneArrival size={value === 'both' ? 15 : 18} color={ink} />
                ) : null}
              </View>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.code, { color: ink }]}>
                {code}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Key
        height={height}
        compact={metrics.width < 360}
        label={spinning ? 'Picking' : metrics.width < REGULAR ? props.pickWords.short : props.pickWords.full}
        spoken={spinning ? undefined : props.pickWords.spoken}
        disabled={spinning || busy}
        onPress={props.onSpin}>
        <IconDice5 size={21} color={colour.yellow} />
      </Key>
    </View>
  );
}

interface KeyProps {
  height: number;
  label: string;
  hint?: string;
  /** Read out in place of the label. */
  spoken?: string;
  lit?: boolean;
  /** For the narrowest phones. */
  compact?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children?: ReactNode;
}

/** A desk key: a dark cap with a lit legend, or lit all over. */
function Key({ height, label, spoken, hint, lit, compact, disabled, onPress, children }: KeyProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      accessibilityHint={hint}
      aria-disabled={!!disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.key,
        styles.wide,
        { height },
        lit && styles.keyLit,
        compact && styles.compact,
        pressed && styles.pressed,
      ]}>
      {children}
      <Text
        maxFontSizeMultiplier={PAINTED}
        numberOfLines={2}
        adjustsFontSizeToFit
        style={[
          styles.label,
          { textAlign: 'center', flexShrink: 1 },
          compact && { fontSize: 14.5 },
          { color: lit ? colour.ink : colour.yellow },
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  key: {
    borderRadius: 7,
    backgroundColor: '#1E1E22',
    borderTopWidth: 1,
    borderTopColor: '#3A3A41',
    borderBottomWidth: 3,
    borderBottomColor: '#050506',
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 8,
  },
  wide: { flex: 1 },
  compact: { gap: 6, paddingHorizontal: 4 },
  keyLit: {
    backgroundColor: colour.yellow,
    borderTopColor: '#FFE680',
    borderBottomColor: '#A88600',
  },
  /** The cap goes down: the lip under it closes up. */
  pressed: { transform: [{ translateY: 2 }], borderBottomWidth: 1, opacity: 0.88 },
  close: { width: 50 },
  together: { position: 'absolute', backgroundColor: colour.board, paddingLeft: 12 },
  togetherKey: { minHeight: 44, justifyContent: 'center' },
  togetherText: { fontFamily: font.inter.semibold, fontSize: 14, color: colour.yellow, textDecorationLine: 'underline', textAlign: 'right' },
  label: { fontFamily: font.inter.semibold, fontSize: 16, flexShrink: 1 },
  switch: {
    flexDirection: 'row',
    padding: 4,
    gap: 2,
    borderRadius: 7,
    backgroundColor: colour.slot,
    borderWidth: 1,
    borderColor: '#2A2A2F',
  },
  resting: { opacity: 0.5 },
  stop: {
    width: 44,
    marginHorizontal: -1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icons: { flexDirection: 'row', height: 19, alignItems: 'center' },
  code: { fontFamily: font.mono.bold, fontSize: 11, lineHeight: 14 },
  stopOn: { position: 'absolute', left: 1, right: 1, top: 0, bottom: 0, borderRadius: 4, backgroundColor: colour.yellow },
});

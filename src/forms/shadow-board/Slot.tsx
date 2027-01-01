import { memo, use, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeOut, useAnimatedStyle } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { font } from '@/theme/fonts';

import type { BoardSlot } from '../engines/board';
import { paintFirst } from '../shared/sheets';
import { Drawn, Words } from './Drawn';
import { discSheet, hazardSheet } from './draw/board';
import { glowSheet, outlineSheet, toolSheet } from './draw/tools';
import type { DueTag } from './dueTag';
import { accentOf, HungTool, Pegs } from './HungTool';
import { placeInSlot, type Metrics } from './metrics';
import { useBoardMotion } from './motion';
import { C } from './palette';
import { QUIET } from './quiet';
import { SwingTag } from './SwingTag';
import { TapeLabel, workOf } from './TapeLabel';
import { toolFor } from './tools/match';
import { TOOLS } from './tools/shapes';
import type { Hanging } from './useHanging';
import { BoardWordsContext } from './wording';

/**
 * A finger may scroll the page from here. On the web the detector's own `touchAction` is lost
 * whenever the gesture is set again (Gesture Handler 3), and with it all scrolling from a row.
 */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;

/**
 * One job is one stop for a screen reader: its card is opened from the actions on its checkbox.
 * A browser has no such actions, so there the tape is a button as well.
 */
const ACTS = Platform.OS !== 'web';
const OPEN = [{ name: 'open', label: 'Open its card' }];

/** A finger resting this long has picked the tool up. */
const HOLD_MS = 190;

export interface SlotProps {
  slot: BoardSlot;
  metrics: Metrics;
  x: number;
  w: number;
  /** Distance down the board of the slot's top edge. */
  boardY: number;
  tag: DueTag | null;
  /** The tool has just landed on it, and the list has not caught up yet. */
  landed: boolean;
  /** Its outline is, or is about to be, lit up. */
  glowing: boolean;
  hanging: Hanging;
  onOpen(id: string): void;
}

/** One job: its name on tape, and beside it the outline and hooks of its tool, with the tool on them if it is done. */
export const Slot = memo(function Slot({ slot, metrics: m, x, w, boardY, tag, landed, glowing, hanging, onOpen }: SlotProps) {
  const words = use(BoardWordsContext);
  const { item, got, isNext } = slot;
  const tool = toolFor(item.title, item.tags, words.list);
  const { toolX, tagX, labelW, labelX } = placeInSlot(m, w, tag !== null && !got);
  const { finger, held, takeHeld, hangUp } = hanging;
  const open = useCallback(() => onOpen(item.id), [item.id, onOpen]);

  // Under the finger: paint its tool now, so that it flies as itself and not as a grey shape.
  const [touched, setTouched] = useState(false);
  useEffect(
    () => (touched && !got ? paintFirst([toolSheet(tool, accentOf(item.id), m.tool.w)]) : undefined),
    [got, item.id, m.tool.w, tool, touched],
  );

  /** This touch became a hold, so lifting the finger is not a tap. */
  const spent = useRef(false);
  const grab = useCallback(() => {
    spent.current = true;
    takeHeld(slot);
  }, [slot, takeHeld]);
  const pan = usePanGesture({
    enabled: !got,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    activateAfterLongPress: HOLD_MS,
    onActivate: (event) => {
      'worklet';
      finger.set({ x: x + event.x, y: boardY + event.y, board: true });
      held.set(true);
      scheduleOnRN(grab);
    },
    onUpdate: (event) => {
      'worklet';
      finger.set({ x: x + event.x, y: boardY + event.y, board: true });
    },
    onFinalize: () => {
      'worklet';
      held.set(false);
    },
  });

  // Only when a tool lands on it: on a row that has slid away, the way out would be measured, copied and played to nobody.
  const leaves = glowing ? FadeOut.duration(180) : undefined;

  const says = [
    item.title,
    words.home ? TOOLS[tool].name : '',
    got ? words.up : isNext ? words.next.toLowerCase() : item.rank && item.shortlisted ? `number ${item.rank}` : '',
    tag?.says ?? '',
    got ? '' : workOf(item),
  ].filter(Boolean).join(', ');

  return (
    <View style={{ position: 'absolute', left: x, bottom: 0, width: w, height: m.rowHeight }}>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <View style={{ position: 'absolute', left: 0, top: 0, width: labelX, height: m.rowHeight }}>
          <Pressable
            accessibilityRole="checkbox"
            aria-checked={got}
            accessibilityLabel={says}
            accessibilityActions={got ? undefined : OPEN}
            onAccessibilityAction={open}
            accessibilityHint={got ? 'Opens it, where it can be undone' : words.hangs(TOOLS[tool].name)}
            onPressIn={() => {
              spent.current = false;
              setTouched(true);
            }}
            onPressOut={() => setTouched(false)}
            onPress={() => {
              if (spent.current) return;
              if (got) open();
              else hangUp(slot);
            }}
            style={StyleSheet.absoluteFill}>
            <View pointerEvents="none" style={{ position: 'absolute', left: toolX, top: m.tool.y }}>
              <Drawn sheet={outlineSheet(tool, m.tool.w)} opacity={0.93} />
              {got ? <HungTool tool={tool} id={item.id} width={m.tool.w} /> : null}
              {!got && (glowing || touched) ? <Glow id={item.id} tool={tool} width={m.tool.w} /> : null}
              <Pegs tool={tool} width={m.tool.w} />
            </View>
          </Pressable>
        </View>
      </GestureDetector>

      {!got && item.rank && item.shortlisted && !landed ? (
        <Animated.View exiting={leaves} pointerEvents="none" style={{ position: 'absolute', left: 0, top: Math.max(0, m.tool.y - 5) }}>
          <Disc rank={item.rank} size={m.disc} />
        </Animated.View>
      ) : null}
      {tag && !got ? (
        <SwingTag
          id={item.id}
          tag={tag}
          x={tagX}
          y={9}
          w={m.tag.w}
          h={m.tag.h}
          boardX={x}
          boardY={boardY}
          over={m.text > 1}
          falling={landed}
          onPress={open}
        />
      ) : null}
      <Pressable
        {...(ACTS ? QUIET : { accessibilityRole: 'button', accessibilityLabel: `Open ${item.title}` })}
        onPress={open}
        style={({ pressed }) => ({
          position: 'absolute',
          left: labelX,
          top: m.label.y,
          transform: [{ rotate: `${((slot.index * 7) % 5) * 0.4 - 0.8}deg` }, { scale: pressed ? 0.98 : 1 }],
        })}>
        <TapeLabel item={item} w={labelW} h={m.label.h} size={m.label.font} longest={m.label.longest} crown={isNext && !got && !landed ? 9 * m.text : 0} />
      </Pressable>
      {isNext && !got && !landed ? (
        <Animated.View exiting={leaves} pointerEvents="none" style={[styles.next, { left: labelX + 5, top: m.label.y - 5 }]}>
          <DoNext scale={m.text} />
        </Animated.View>
      ) : null}
    </View>
  );
});

/** The outline catching the light: its own tool is close, or the lamp is on it. Painted and mounted only for the one that is lit. */
function Glow({ id, tool, width }: { id: string; tool: Parameters<typeof glowSheet>[0]; width: number }) {
  const { litId, lit } = useBoardMotion();
  const style = useAnimatedStyle(() => ({ opacity: litId.get() === id ? lit.get() : 0 }));
  return (
    <Animated.View pointerEvents="none" style={[styles.glow, style]}>
      <Drawn sheet={glowSheet(tool, width)} first />
    </Animated.View>
  );
}

/** The stamped disc that gives the running order. */
export function Disc({ rank, size }: { rank: number; size: number }) {
  const digits = String(rank).length;
  return (
    <View style={{ width: size, height: size }}>
      <Drawn sheet={discSheet(size)} />
      <Words style={[styles.rank, { fontSize: size * (digits > 2 ? 0.48 : 0.64), lineHeight: size * 1.02 }]}>{rank}</Words>
    </View>
  );
}

function DoNext({ scale }: { scale: number }) {
  const { next } = use(BoardWordsContext);
  const w = 84 * scale;
  const h = 16 * scale;
  return (
    <View style={{ width: w, height: h }}>
      <Drawn sheet={hazardSheet(w, h)} />
      <Words style={[styles.doNext, { fontSize: 12.5 * scale, lineHeight: h }]}>{next}</Words>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', left: 0, top: 0 },
  rank: { fontFamily: font.barlow.bold, color: C.brassInk, textAlign: 'center' },
  next: { position: 'absolute', transform: [{ rotate: '-1.5deg' }] },
  doNext: { fontFamily: font.barlow.bold, color: C.black, textAlign: 'center', letterSpacing: 0.8, textTransform: 'uppercase' },
});

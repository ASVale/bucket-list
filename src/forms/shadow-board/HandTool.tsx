import { use, useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { Drawn } from './Drawn';
import { castSheet, toolSheet } from './draw/tools';
import { accentOf, hangOf, Pegs, swingOrigin } from './HungTool';
import type { Metrics } from './metrics';
import { KNOCK_MS, ROCK_MS, rockAt, useBoardMotion } from './motion';
import { toolFor } from './tools/match';
import type { Hand, Hanging } from './useHanging';
import { BoardWordsContext } from './wording';

const FLY_MS = 430;
const RISE_MS = 210;
const DROP_MS = 120;
/** How far off true it is when it hits the hooks. */
const KICK = 15;

export interface HandToolProps {
  hand: Hand;
  hanging: Hanging;
  metrics: Metrics;
  /** Top left of the tool's outline, measured down the board. */
  home: { x: number; y: number };
  /** Middle of the tool as it stands in the toolbox, on the glass. */
  box: { x: number; y: number; lean: number; scale: number };
  onLand(): void;
  onStill(slot: BoardSlot): void;
  onDropped(): void;
}

const near = () => haptic.step();

/**
 * The tool in the hand. It comes up out of the box, follows the finger (or
 * finds its own way), and over its outline it drops on to the hooks, knocks
 * the board and rocks until it is still. Let go anywhere else and it falls
 * back in the box.
 */
export function HandTool({ hand, hanging, metrics: m, home, box, onLand, onStill, onDropped }: HandToolProps) {
  const reduced = useReducedMotion();
  const { scrollY, knock, knockX, knockY, lit, litId } = useBoardMotion();
  const { finger, held } = hanging;
  const { slot, auto, fromBox } = hand;
  const id = slot.id;
  const tool = toolFor(slot.item.title, slot.item.tags, use(BoardWordsContext).list);
  const { w, h } = m.tool;
  const lean = hangOf(id);

  /** Out of the box and into the hand. */
  const rise = useSharedValue(0);
  /** From the hand on to the hooks. */
  const drop = useSharedValue(0);
  const rock = useSharedValue(0);
  /** Let go in mid-air. */
  const fall = useSharedValue(0);
  const settled = useSharedValue(false);
  const away = useSharedValue({ x: 0, y: 0 });

  const latest = useRef({ onLand, onStill, onDropped });
  useEffect(() => {
    latest.current = { onLand, onStill, onDropped };
  });
  const land = useCallback(() => {
    haptic.slam();
    latest.current.onLand();
  }, []);
  const still = useCallback(() => latest.current.onStill(slot), [slot]);
  const dropped = useCallback(() => {
    haptic.warned();
    latest.current.onDropped();
  }, []);

  /** Near enough to its outline for a finger to mean it. */
  const reach = Math.max(w * 0.8, 48);

  const homeX = home.x + w / 2;
  const homeY = home.y + h / 2 + m.boardTop;

  /** Where the hand has it, before it is let go. */
  const inHand = useDerivedValue(() => {
    const r = rise.get();
    const ty = homeY - scrollY.get();
    let x = homeX;
    let y = ty - 16;
    if (!auto) {
      const at = finger.get();
      x = at.x;
      // Held a little above the finger, so that it can be seen.
      y = (at.board ? at.y - scrollY.get() + m.boardTop : at.y) - h * 0.34 - 14;
      // The hooks draw it in when it is close.
      const gap = Math.hypot(x - homeX, y - ty);
      const pull = Math.max(0, 1 - gap / reach) * 0.45;
      x += (homeX - x) * pull;
      y += (ty - 10 - y) * pull;
    }
    const arc = Math.sin(r * Math.PI) * (auto ? 34 : 10);
    return {
      x: box.x + (x - box.x) * r + (auto ? Math.sin(r * Math.PI) * 18 : 0),
      y: box.y + (y - box.y) * r - arc,
    };
  });

  const close = useDerivedValue(() => {
    if (auto) return rise.get() > 0.72;
    if (rise.get() < 0.6) return false;
    const at = finger.get();
    const fy = at.board ? at.y - scrollY.get() + m.boardTop : at.y;
    const ty = homeY - scrollY.get();
    const { x, y } = inHand.get();
    // Either the tool or the finger being over the outline will do.
    return Math.hypot(x - homeX, y - ty) < reach || Math.hypot(at.x - homeX, fy - ty) < reach;
  });

  useAnimatedReaction(
    () => close.get(),
    (now, before) => {
      if (before === null || now === before) return;
      litId.set(id);
      lit.set(withTiming(now ? 1 : 0.45, { duration: 130 }));
      if (now && !auto) scheduleOnRN(near);
    },
  );

  const hangIt = useCallback(() => {
    'worklet';
    if (settled.get()) return;
    settled.set(true);
    drop.set(withTiming(1, { duration: DROP_MS, easing: Easing.in(Easing.quad) }, () => {
      scheduleOnRN(land);
      lit.set(withTiming(0, { duration: 260 }));
      knockX.set(homeX);
      knockY.set(home.y);
      knock.set(0);
      knock.set(withTiming(1, { duration: KNOCK_MS, easing: Easing.linear }));
      rock.set(withTiming(1, { duration: ROCK_MS, easing: Easing.linear }, () => {
        scheduleOnRN(still);
      }));
    }));
  }, [drop, home.y, homeX, knock, knockX, knockY, land, lit, rock, settled, still]);

  useEffect(() => {
    litId.set(id);
    if (reduced) {
      rise.set(1);
      drop.set(withTiming(1, { duration: 200 }, () => {
        scheduleOnRN(land);
        lit.set(0);
        rock.set(1);
        scheduleOnRN(still);
      }));
      return;
    }
    haptic.tap();
    lit.set(withTiming(0.45, { duration: 160 }));
    rise.set(withTiming(1, { duration: auto ? FLY_MS : RISE_MS, easing: auto ? Easing.bezier(0.35, 0, 0.3, 1) : Easing.out(Easing.cubic) }, (done) => {
      if (done && auto) hangIt();
    }));
    // Runs once per tool; the parent gives each one its own key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Let go, once it is properly in the hand.
  useAnimatedReaction(
    () => !auto && !reduced && !held.get() && rise.get() > 0.98,
    (loose) => {
      if (!loose || settled.get()) return;
      if (close.get()) {
        hangIt();
        return;
      }
      settled.set(true);
      away.set(inHand.get());
      lit.set(withTiming(0, { duration: 200 }));
      fall.set(withTiming(1, { duration: 380, easing: Easing.in(Easing.quad) }, () => {
        scheduleOnRN(dropped);
      }));
    },
  );

  const place = useAnimatedStyle(() => {
    const d = drop.get();
    const f = fall.get();
    const from = f > 0 ? away.get() : inHand.get();
    const ty = homeY - scrollY.get();
    const rested = lean + (rock.get() > 0 ? rockAt(rock.get(), KICK) : KICK * d);
    const carried = box.lean * (1 - rise.get()) + 7 * rise.get();
    const lifted = box.scale + ((auto ? 1.14 : 1.2) - box.scale) * rise.get();
    if (reduced) {
      return {
        opacity: d,
        transform: [{ translateX: homeX - w / 2 }, { translateY: ty - h / 2 }, { rotate: `${lean}deg` }, { scale: 1 }],
      };
    }
    // Back into the box: across to it, then down inside.
    const x = from.x + (homeX - from.x) * d + (box.x - from.x) * Math.min(1, f * 1.3);
    const y = from.y + (ty - from.y) * d + (box.y + 26 - from.y) * f - Math.sin(Math.min(1, f) * Math.PI) * 26;
    return {
      opacity: fromBox ? 1 : Math.min(1, rise.get() * 5) * (f > 0.85 ? (1 - f) / 0.15 : 1),
      transform: [
        { translateX: x - w / 2 },
        { translateY: y - h / 2 },
        { rotate: `${carried + (rested - carried) * d + (box.lean - 7) * f}deg` },
        { scale: lifted + (1 - lifted) * d + (box.scale - lifted) * f },
      ],
    };
  });
  // The higher it is held, the further its shadow falls from it.
  const shadow = useAnimatedStyle(() => {
    const up = reduced ? 0 : (1 - drop.get()) * rise.get();
    return { opacity: 0.62 - up * 0.24, transform: [{ translateX: up * 11 }, { translateY: up * 17 }] };
  });
  const hooks = useAnimatedStyle(() => ({
    opacity: drop.get() > 0.9 ? 1 : 0,
    transform: [{ translateX: homeX - w / 2 }, { translateY: homeY - scrollY.get() - h / 2 }],
  }));

  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.tool, { width: w, height: h, transformOrigin: swingOrigin(tool, w) }, place]}>
        <Animated.View style={[StyleSheet.absoluteFill, shadow]}>
          <Drawn sheet={castSheet(tool, w, 2)} x={3} y={4.5} />
        </Animated.View>
        <Drawn sheet={toolSheet(tool, accentOf(id), w)} first />
      </Animated.View>
      <Animated.View style={[styles.tool, { width: w, height: h }, hooks]}>
        <Pegs tool={tool} width={w} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ tool: { position: 'absolute', left: 0, top: 0 } });

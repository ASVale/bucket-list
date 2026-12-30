/**
 * Pulling a thing out of its row to see its front: a book from a shelf, a tape
 * from the pile by the telly, a scarf from its rail. It comes up out of the row,
 * turns on its edge until its front faces you, and comes to rest in the middle
 * of the room with the lights down. A press outside it, a swipe down, Escape or
 * the back button sends it back to where it came from.
 *
 *   const pull = usePullOut(props.items);
 *
 *   // In the row. `extraData={pull.item}` if the row is a FlatList.
 *   <Pressable onPress={(event) => pull.take(item.id, event)} style={{ opacity: pull.isOut(item.id) ? 0 : 1 }}>
 *     <Spine item={item} />
 *   </Pressable>
 *
 *   // Last inside the form's outermost View, so that it lies over everything.
 *   <PullOut
 *     pull={pull}
 *     label={(item) => item.title}
 *     size={{ width: 300, height: 440 }}
 *     edge={(item) => <Spine item={item} />}
 *     front={(item, { width, height, putBack }) => <Cover item={item} width={width} height={height} onClose={putBack} />}
 *   />
 *
 * Worth knowing:
 *  - `edge` is drawn at the size the thing has in its row, so give it the very
 *    same component; `front` is drawn at the size it is told, which is `size` or
 *    less where the room is smaller. Both should fill the box they are given.
 *  - `turn`: `side` for what stands upright (the default for anything taller than
 *    it is wide), `over` for what lies flat and tips towards you (the default for
 *    the rest), `stand` for a book in a pile, which is stood up first.
 *  - A thing that leans in its row: `pull.take(id, event, { tilt: -6 })`.
 *  - To tick it, put it back first: `putBack(() => actions.tick(item.id))`. To open
 *    it, just open it: it is still out when the person comes back.
 *  - Pass `items`, not one tab of them, so that it stays known once it is ticked.
 *    If its place has gone by the time it is put back, it sinks out of sight.
 *  - Keep the front from scrolling: a swipe down is what puts it back. Cut a long
 *    note short; the item's own card has all of it.
 *  - Its shade follows the turn. For a front with round corners give `corner`; for
 *    one that is not a rectangle, `shade={false}`.
 *  - With reduced motion it fades in where it would have come to rest.
 */
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, BackHandler, Platform, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { NavigationContext } from 'expo-router/react-navigation';

import { useStageDimensions } from '@/ui/shell/stage';

import { poseAt, trackOf, type PullTurn, type Rect } from './pullPose';
import type { Pulled, PullOutHandle } from './usePullOut';

export { usePullOut, type PullFrom, type PullOutHandle } from './usePullOut';
export type { PullTurn } from './pullPose';

const OUT_MS = 680;
const HOME_MS = 480;
const FADE_MS = 160;
/** Room left round the front, and for the thumb above and below it. */
const MARGIN = 20;
/** A swipe this far, or this fast, puts it back. */
const FAR = 90;
const FAST = 700;

export interface PullOutFront {
  width: number;
  height: number;
  /** Send it back. `after` is called once it is in its place. */
  putBack(after?: () => void): void;
}

export interface PullOutProps<T extends { id: string }> {
  pull: PullOutHandle<T>;
  /** What it is, for a screen reader. */
  label(item: T): string;
  /** The thing as it is in its row. */
  edge(item: T): ReactNode;
  front(item: T, how: PullOutFront): ReactNode;
  /** The most the front takes; less in a smaller room. */
  size?: { width: number; height: number };
  turn?: PullTurn;
  /** The room with the lights down. */
  dim?: string;
  corner?: number;
  shade?: boolean;
}

export function PullOut<T extends { id: string }>(props: PullOutProps<T>) {
  const { item, layer: { pulled, stand } } = props.pull;
  return (
    <View ref={stand} collapsable={false} pointerEvents={pulled ? 'auto' : 'none'} style={StyleSheet.absoluteFill}>
      {pulled && item ? <Out key={pulled.id} {...props} item={item} pulled={pulled} /> : null}
    </View>
  );
}

function Out<T extends { id: string }>({
  pull, item, pulled, label, edge, front, size, turn, dim = 'rgba(10,8,6,0.68)', corner = 0, shade = true,
}: PullOutProps<T> & { item: T; pulled: Pulled }) {
  const { putBack, layer } = pull;
  const { home } = layer;
  const { going, tilt } = pulled;
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const stage = useStageDimensions();
  const dialog = useRef<ViewInstance>(null);
  const [settled, setSettled] = useState(false);

  const width = stage.width;
  const height = pulled.room.height || stage.height;
  const left = stage.column?.left ?? 0;
  const across = stage.column?.width ?? width;
  const [wide, high] = [size?.width ?? 320, size?.height ?? 460];
  const at = useMemo<Rect>(() => {
    const w = Math.min(wide, across - MARGIN * 2);
    const h = Math.min(high, height - insets.top - insets.bottom - MARGIN * 2);
    return { width: w, height: h, x: left + (across - w) / 2, y: insets.top + (height - insets.top - insets.bottom - h) / 2 };
  }, [wide, high, left, across, height, insets.top, insets.bottom]);
  const track = useMemo(() => {
    // Nobody knows where it was: up from the foot of the room.
    const from = pulled.from ?? { x: at.x + at.width / 2 - 15, y: height - 60, width: 30, height: 120 };
    return trackOf(from, tilt, turn ?? (from.height >= from.width ? 'side' : 'over'), at);
  }, [pulled.from, tilt, turn, at, height]);
  const { over, depth, edgeScale } = track;
  const lying = turn === 'stand';

  /** 0 in its row, 1 at rest. */
  const out = useSharedValue(0);
  const drag = useSharedValue(0);
  const seen = useSharedValue(1);

  useEffect(() => {
    if (!going) {
      out.set(withTiming(1, { duration: reduced ? FADE_MS : OUT_MS, easing: Easing.linear }));
      const timer = setTimeout(() => setSettled(true), reduced ? FADE_MS : OUT_MS);
      return () => clearTimeout(timer);
    }
    const ms = reduced || going === 'away' ? FADE_MS * 1.5 : HOME_MS;
    if (going === 'away') {
      seen.set(withTiming(0, { duration: ms }));
      drag.set(withTiming(drag.get() + 60, { duration: ms }));
    } else {
      out.set(withTiming(0, { duration: ms, easing: Easing.linear }));
      drag.set(withTiming(0, { duration: ms }));
    }
    const timer = setTimeout(home, ms + 30);
    return () => clearTimeout(timer);
  }, [going, reduced, home, out, drag, seen]);

  // The screen may have a sheet over it (its card, the rating): then a key or the back button is not for this.
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    const ours = () => navigation?.isFocused() ?? true;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!ours()) return false;
      putBack();
      return true;
    });
    const node = dialog.current;
    if (Platform.OS !== 'web') {
      if (node) AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
      return () => back.remove();
    }
    const page = node as unknown as HTMLElement | null;
    page?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !ours()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        putBack();
      } else if (event.key === 'Tab' && page) keepInside(page, event);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      back.remove();
      document.removeEventListener('keydown', onKey);
    };
  }, [navigation, putBack]);

  const startY = useSharedValue(0);
  const pan = usePanGesture({
    enabled: settled && !going,
    activeOffsetY: [-100000, 14],
    failOffsetX: [-24, 24],
    onBegin: (event) => {
      'worklet';
      startY.set(event.absoluteY);
    },
    onUpdate: (event) => {
      'worklet';
      drag.set(Math.max(0, event.absoluteY - startY.get()));
    },
    onDeactivate: (event) => {
      'worklet';
      if (!event.canceled && (drag.get() > FAR || event.velocityY > FAST)) scheduleOnRN(putBack);
      else drag.set(withTiming(0, { duration: 180 }));
    },
  });

  // On the web a style only follows the values read in its own body, so each reads `out` and hands it on.
  const lights = useAnimatedStyle(() => {
    const t = out.value;
    return { opacity: Math.min(1, t * 1.6) * seen.value * (1 - Math.min(0.6, drag.value / 500)) };
  });
  const whole = useAnimatedStyle(() => {
    const t = out.value;
    const pose = poseAt(track, reduced ? 1 : t);
    return {
      opacity: seen.value * (reduced ? t : 1),
      transform: [
        { translateX: pose.x - track.to.x },
        { translateY: pose.y - track.to.y + drag.value },
        { rotate: `${pose.roll}deg` },
        { scale: pose.scale },
      ],
    };
  });
  const edgeStyle = useAnimatedStyle(() => {
    const { angle, hinge } = poseAt(track, reduced ? 1 : out.value);
    const hidden = angle > 89.5 ? 0 : 1;
    return over
      ? { opacity: hidden, transform: [{ translateY: track.height / 2 + hinge }, { perspective: 1400 }, { rotateX: `${-angle}deg` }] }
      : { opacity: hidden, transform: [{ translateX: track.width / 2 + hinge }, { perspective: 1400 }, { rotateY: `${-angle}deg` }] };
  });
  const frontStyle = useAnimatedStyle(() => {
    const { angle, hinge } = poseAt(track, reduced ? 1 : out.value);
    const hidden = angle < 0.5 ? 0 : 1;
    return over
      ? { opacity: hidden, transform: [{ translateY: hinge - track.height / 2 }, { perspective: 1400 }, { rotateX: `${90 - angle}deg` }] }
      : { opacity: hidden, transform: [{ translateX: track.width / 2 + hinge }, { perspective: 1400 }, { rotateY: `${90 - angle}deg` }] };
  });
  const edgeShade = useAnimatedStyle(() => ({ opacity: 0.5 * (poseAt(track, out.value).angle / 90) }));
  const frontShade = useAnimatedStyle(() => ({ opacity: reduced ? 0 : 0.42 * (1 - poseAt(track, out.value).angle / 90) }));

  const box = lying
    ? { left: (depth - track.edge.width) / 2, top: (at.height - track.edge.height) / 2 }
    : over
      ? { left: (at.width - track.edge.width) / 2, top: (depth - track.edge.height) / 2 }
      : { left: (depth - track.edge.width) / 2, top: (at.height - track.edge.height) / 2 };
  const moving = !settled || going !== null;

  return (
    <View
      ref={dialog}
      role="dialog"
      aria-modal
      aria-label={label(item)}
      accessibilityViewIsModal
      onAccessibilityEscape={() => putBack()}
      tabIndex={-1}
      style={[StyleSheet.absoluteFill, styles.dialog]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: dim }, lights]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Put it back"
        // The second tap of a double tap is not somebody changing their mind.
        onPress={() => settled && putBack()}
        style={StyleSheet.absoluteFill}
      />
      <Animated.View
        pointerEvents="box-none"
        style={[styles.piece, { left: at.x, top: at.y, width: at.width, height: at.height }, whole]}>
        <Animated.View
          pointerEvents="none"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          renderToHardwareTextureAndroid={moving}
          style={[
            styles.piece,
            over
              ? { left: 0, top: 0, width: at.width, height: depth, transformOrigin: 'top center' }
              : { left: -depth, top: 0, width: depth, height: at.height, transformOrigin: 'right center' },
            edgeStyle,
          ]}>
          <View style={[styles.piece, box, track.edge, { transform: [{ rotate: lying ? '90deg' : '0deg' }, { scale: edgeScale }] }]}>
            {edge(item)}
          </View>
          {shade ? <Animated.View style={[StyleSheet.absoluteFill, styles.shade, edgeShade]} /> : null}
        </Animated.View>
        <GestureDetector gesture={pan}>
          <Animated.View
            pointerEvents={moving ? 'none' : 'auto'}
            renderToHardwareTextureAndroid={moving}
            style={[
              styles.piece,
              { left: 0, top: 0, width: at.width, height: at.height, transformOrigin: over ? 'bottom center' : 'left center' },
              frontStyle,
            ]}>
            {front(item, { width: at.width, height: at.height, putBack })}
            {shade ? (
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, { borderRadius: corner }, frontShade]} />
            ) : null}
          </Animated.View>
        </GestureDetector>
      </Animated.View>
    </View>
  );
}

/** Tab goes round what is in the dialog, and not on to the row behind it. */
function keepInside(dialog: HTMLElement, event: KeyboardEvent) {
  const stops = [...dialog.querySelectorAll<HTMLElement>('a[href], button, input, textarea, [tabindex="0"]')];
  if (stops.length === 0) return;
  const [first, last] = [stops[0], stops[stops.length - 1]];
  const now = document.activeElement;
  const inside = dialog.contains(now) && now !== dialog;
  if (event.shiftKey ? now === first || !inside : now === last || !inside) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

const styles = StyleSheet.create({
  dialog: { overflow: 'hidden', outlineWidth: 0 },
  piece: { position: 'absolute' },
  shade: { backgroundColor: '#000' },
});

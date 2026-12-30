import { useEffect, type ComponentRef, type RefObject } from 'react';
import { Platform, type View as Box } from 'react-native';
import {
  useExclusiveGestures,
  useLongPressGesture,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { withDecay } from 'react-native-reanimated';

import { clampView, panRange, zoomAbout } from '../geo/view';
import type { Camera } from './useCamera';

/**
 * Every way of moving a flat map with a hand, for a map that draws itself:
 * one finger drags and throws, two pinch, a double tap goes in, a wheel or a
 * trackpad zooms in a browser. A single tap and a long press are handed back
 * with where they fell. The same touch as `FlatMap` has, taken out of it so
 * that a sheet with its own drawing does not have to copy it.
 *
 *   const holder = useRef<View>(null);
 *   const gesture = useMapTouch({ holder, camera, reduced, onTap, onHold });
 *   <GestureDetector gesture={gesture}><View ref={holder} collapsable={false}>…
 */
export function useMapTouch(input: {
  /** The view the detector wraps: a wheel and a mouse are listened for on it in a browser. */
  holder: RefObject<ComponentRef<typeof Box> | null>;
  camera: Camera;
  reduced: boolean;
  onTap(x: number, y: number): void;
  /** Leave out for a map with nothing to hold. */
  onHold?(x: number, y: number): void;
  /** The finger that was holding has lifted or moved off (also called when a touch that never held ends). */
  onHoldEnd?(): void;
  holdMs?: number;
  /**
   * Count a drag as `moving` too, for a sheet with so much on it that smoothing
   * every edge on every frame of a drag would drop frames. (`FlatMap` keeps its
   * smoothing while it is dragged, and only drops it for a zoom or a flight.)
   */
  plainWhileDragged?: boolean;
}) {
  const { holder, camera, reduced, onTap, onHold, onHoldEnd, holdMs = 480, plainWhileDragged = false } = input;
  const { k, tx, ty, limits, moving, hold, rest, flyTo, current } = camera;

  const pan = usePanGesture({
    maxPointers: 2,
    minDistance: 4,
    onActivate: () => {
      'worklet';
      hold();
      if (plainWhileDragged) moving.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      const view = clampView({ k: k.get(), tx: tx.get() + event.changeX, ty: ty.get() + event.changeY }, limits);
      tx.set(view.tx);
      ty.set(view.ty);
    },
    onDeactivate: (event) => {
      'worklet';
      const speed = Math.hypot(event.velocityX, event.velocityY);
      if (reduced || speed < 120) {
        rest();
        return;
      }
      const range = panRange(k.get(), limits);
      tx.set(withDecay({ velocity: event.velocityX, deceleration: 0.994, clamp: range.tx }));
      ty.set(
        withDecay({ velocity: event.velocityY, deceleration: 0.994, clamp: range.ty }, () => {
          'worklet';
          rest();
        }),
      );
    },
  });

  // In a browser the two fingers are followed directly (below): the handler's
  // own pinch there waits for them to part by some 45 points before it begins.
  const pinch = usePinchGesture({
    enabled: Platform.OS !== 'web',
    onActivate: () => {
      'worklet';
      hold();
      moving.set(true);
    },
    onUpdate: (event) => {
      'worklet';
      const view = zoomAbout({ k: k.get(), tx: tx.get(), ty: ty.get() }, event.scaleChange, event.focalX, event.focalY, limits);
      k.set(view.k);
      tx.set(view.tx);
      ty.set(view.ty);
    },
    onDeactivate: () => {
      'worklet';
      rest();
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 24,
    runOnJS: true,
    onActivate: (event) => {
      flyTo(zoomAbout(current(), 2, event.x, event.y, limits), 320);
    },
  });
  const singleTap = useTapGesture({
    maxDistance: 10,
    runOnJS: true,
    onActivate: (event) => {
      onTap(event.x, event.y);
    },
  });
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const longPress = useLongPressGesture({
    enabled: !!onHold,
    minDuration: holdMs,
    maxDistance: 8,
    runOnJS: true,
    onActivate: (event) => {
      onHold?.(event.x, event.y);
    },
    onFinalize: () => {
      onHoldEnd?.();
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch, taps, longPress);

  // A mouse wheel or a trackpad pinch, in a browser.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = holder.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      const view = zoomAbout(current(), Math.exp(-step * (event.ctrlKey ? 0.012 : 0.0022)), event.clientX - bounds.left, event.clientY - bounds.top, limits);
      hold();
      moving.set(true);
      k.set(view.k);
      tx.set(view.tx);
      ty.set(view.ty);
      clearTimeout(timer);
      timer = setTimeout(rest, 160);
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      clearTimeout(timer);
      element.removeEventListener('wheel', onWheel);
    };
  }, [holder, current, hold, k, limits, moving, rest, tx, ty]);

  // Two fingers, in a browser: the map grows by exactly as much as they part,
  // about the point between them, from the first movement.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = holder.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const fingers = new Map<number, { x: number; y: number }>();
    let span = 0;
    const apart = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const down = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size === 2) {
        span = apart();
        hold();
        moving.set(true);
      }
    };
    const move = (event: PointerEvent) => {
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      finger.x = event.clientX;
      finger.y = event.clientY;
      if (fingers.size !== 2) return;
      const now = apart();
      if (span > 0 && now > 0 && now !== span) {
        const bounds = element.getBoundingClientRect();
        const [a, b] = [...fingers.values()];
        const view = zoomAbout(current(), now / span, (a.x + b.x) / 2 - bounds.left, (a.y + b.y) / 2 - bounds.top, limits);
        k.set(view.k);
        tx.set(view.tx);
        ty.set(view.ty);
      }
      span = now;
    };
    const up = (event: PointerEvent) => {
      const was = fingers.size;
      if (!fingers.delete(event.pointerId)) return;
      if (was === 2) {
        span = 0;
        rest();
      }
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', up);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', up);
    };
  }, [holder, current, hold, k, limits, moving, rest, tx, ty]);

  return gesture;
}

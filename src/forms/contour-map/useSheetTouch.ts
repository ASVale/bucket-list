import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Platform, type View } from 'react-native';
import {
  useExclusiveGestures, useLongPressGesture, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture,
} from 'react-native-gesture-handler';
import { useSharedValue, withDecay } from 'react-native-reanimated';

import type { Camera } from '@/maps/canvas/useCamera';
import { clampView, panRange, zoomAbout } from '@/maps/geo/view';

import type { Layout } from './layout';
import type { Site } from './parks';
import type { Colouring } from './useColouring';

/** Held this long, it is a brush and not a finger passing over. */
const HOLD_MS = 280;

export interface Drawn {
  site: Site;
  /** Half its true size on the whole sheet, in points. */
  half: { x: number; y: number };
  /** How much larger than true it is drawn there. */
  more: number;
}

/** Drag, pinch, double-tap and wheel move the sheet; a tap chooses; holding on something blank colours it in. */
export function useSheetTouch({ layout, camera, drawn, onTap, colouring, painted, reduced }: {
  layout: Layout;
  camera: Camera;
  drawn: readonly Drawn[];
  onTap(id: string | null): void;
  colouring: Colouring;
  painted: ReadonlySet<string>;
  reduced: boolean;
}) {
  const { k, tx, ty, limits, moving, hold, rest, flyTo, current } = camera;
  const { s, origin } = layout;
  const brushDown = useSharedValue(false);

  /** What is under a finger: the one whose own ground it is on, or else the nearest within reach. */
  const under = useCallback((x: number, y: number) => {
    const view = current();
    let best: { site: Site; x: number; y: number; size: number } | null = null;
    let nearest = Infinity;
    for (const { site, half, more } of drawn) {
      const [cx, cy] = [(origin.x + site.spot.x * s) * view.k + view.tx, (origin.y + site.spot.y * s) * view.k + view.ty];
      const grow = site.plain ? 1 : view.k * Math.max(1, more / view.k ** 0.8);
      const [rx, ry] = [Math.max(23, half.x * grow + 6), Math.max(23, half.y * grow + 6)];
      const far = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (far < 1 && far < nearest) {
        nearest = far;
        best = { site, x: cx, y: cy, size: Math.max(half.x, half.y) * grow };
      }
    }
    return best;
  }, [current, drawn, origin, s]);

  const pan = usePanGesture({
    maxPointers: 2,
    minDistance: 5,
    onActivate: () => {
      'worklet';
      if (!brushDown.get()) hold();
    },
    onUpdate: (event) => {
      'worklet';
      if (brushDown.get()) return;
      const view = clampView({ k: k.get(), tx: tx.get() + event.changeX, ty: ty.get() + event.changeY }, limits);
      tx.set(view.tx);
      ty.set(view.ty);
    },
    onDeactivate: (event) => {
      'worklet';
      if (brushDown.get()) return;
      if (reduced || Math.hypot(event.velocityX, event.velocityY) < 120) {
        rest();
        return;
      }
      const range = panRange(k.get(), limits);
      tx.set(withDecay({ velocity: event.velocityX, deceleration: 0.994, clamp: range.tx }));
      ty.set(withDecay({ velocity: event.velocityY, deceleration: 0.994, clamp: range.ty }, () => {
        'worklet';
        rest();
      }));
    },
  });

  const pinch = usePinchGesture({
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

  const { start, lift_: lift } = colouring;
  const press = useLongPressGesture({
    minDuration: HOLD_MS,
    maxDistance: 26,
    runOnJS: true,
    onActivate: (event) => {
      const found = under(event.x, event.y);
      if (!found || found.site.item.status === 'done' || painted.has(found.site.item.id)) return;
      brushDown.set(true);
      const view = current();
      const { site } = found;
      const scale = site.plain ? found.size / Math.max(...site.nest.size) : view.k * s;
      const reach = (value: number, size: number) => Math.max(-size * 0.7, Math.min(size * 0.7, value));
      start({
        id: site.item.id,
        brush: { x: reach((event.x - found.x) / scale, site.nest.size[0]), y: reach((event.y - found.y) / scale, site.nest.size[1]) },
        glass: found.size < 62 ? { x: event.x, y: event.y } : undefined,
      });
    },
    onFinalize: () => {
      if (!brushDown.get()) return;
      brushDown.set(false);
      lift();
    },
  });

  const twice = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 24,
    runOnJS: true,
    onActivate: (event) => flyTo(zoomAbout(current(), 2, event.x, event.y, limits), 320),
  });
  const once = useTapGesture({
    maxDistance: 10,
    maxDuration: HOLD_MS - 20,
    runOnJS: true,
    onActivate: (event) => onTap(under(event.x, event.y)?.site.item.id ?? null),
  });
  const taps = useExclusiveGestures(twice, once);
  const gesture = useSimultaneousGestures(pan, pinch, press, taps);

  // A mouse wheel or a trackpad pinch, in a browser.
  const holder = useRef<ComponentRef<typeof View>>(null);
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
    // A long press on a phone's browser would bring up its own menu over the brush.
    const quiet = (event: Event) => event.preventDefault();
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('contextmenu', quiet);
    return () => {
      clearTimeout(timer);
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('contextmenu', quiet);
    };
  }, [current, hold, k, limits, moving, rest, tx, ty]);

  return { gesture, holder };
}

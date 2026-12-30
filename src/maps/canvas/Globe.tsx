import { Canvas, Fill, ImageShader, Path, Shader, Skia } from '@shopify/react-native-skia';
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { cancelAnimation, Easing, useDerivedValue, useSharedValue, withDecay, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { InUse, own, useOwned } from '@/forms/shared/owned';

import type { MapDress } from '../dress';
import { MAX_TILT, nearestTurn, screenToGlobe } from '../geo/globe';
import { clamp, haversineM, RAD, type LngLat } from '../geo/math';
import type { Size } from '../geo/projections';
import type { Filter, Place } from '../model';
import { skPath } from '../pins/SkiaArt';
import type { World } from '../world/loadWorld';
import { shapeAt } from '../world/shapes';
import { globeEffect } from './globeShader';
import { CHOSEN_WIDTH, disposePictures, drawChosen, drawPictures, MASK_WIDTH } from './globeTextures';
import { patternPath } from './ground';

export interface GlobeHandle {
  /** Turn the globe to face a place. */
  flyTo(place: LngLat, ms?: number): void;
  zoomBy(factor: number): void;
  home(): void;
}

export interface GlobeProps {
  ref?: Ref<GlobeHandle>;
  world: World;
  size: Size;
  margin: { top: number; right: number; bottom: number; left: number };
  dress: MapDress;
  regions: ReadonlyMap<string, ItemView>;
  dots: readonly Place[];
  filter: Filter;
  selectedId: string | null;
  nextId: string | null;
  reduced: boolean;
  /** The place the globe opens facing. */
  startAt: LngLat;
  label: string;
  onSelect(id: string | null): void;
}

const MAX_ZOOM = 5;
const rgb = (color: string) => Array.from(Skia.Color(color)).slice(0, 3);

/**
 * The world as a globe you can spin. It is one shader over three flat
 * pictures (see globeShader.ts); a finger changes the longitude and latitude
 * it faces and the size it is drawn, all on the UI thread.
 */
export function Globe(props: GlobeProps) {
  const { ref, world, size, margin, dress, regions, dots, filter, selectedId, nextId, reduced, startAt, label, onSelect } = props;
  const innerW = Math.max(40, size.width - margin.left - margin.right);
  const innerH = Math.max(40, size.height - margin.top - margin.bottom);
  const cx = margin.left + innerW / 2;
  const cy = margin.top + innerH / 2;
  const base = (Math.min(innerW, innerH) / 2) * 0.93;
  const tiltLimit = MAX_TILT * base;

  // How far the surface has been dragged, in points at zoom 1: the globe
  // faces longitude -sx / base and latitude sy / base (radians).
  const sx = useSharedValue(-startAt[0] * RAD * base);
  const sy = useSharedValue(clamp(startAt[1] * RAD * base, -tiltLimit, tiltLimit));
  const zoom = useSharedValue(1);

  const effect = useMemo(() => globeEffect(), []);
  const pictures = useOwned(
    useCallback(() => {
      const drawn = drawPictures(world, regions, dots, nextId);
      return drawn && own(drawn, disposePictures);
    }, [world, regions, dots, nextId]),
  );
  const chosen = useOwned(
    useCallback(() => {
      const drawn = drawChosen(world, regions, dots, selectedId);
      return drawn && own(drawn, (image) => image.dispose());
    }, [world, regions, dots, selectedId]),
  );

  const colours = useMemo(() => {
    const { sheet, globe } = dress;
    return {
      cSea: rgb(sheet.sea),
      cSeaDeep: rgb(sheet.seaDeep),
      cLand: rgb(sheet.land),
      cDone: rgb(sheet.done),
      cTodo: rgb(sheet.todo),
      cNext: rgb(sheet.next),
      cNextStripe: rgb(sheet.nextStripe),
      cSelected: rgb(sheet.selected),
      cCoast: rgb(sheet.coast),
      cGrat: rgb(sheet.graticule),
      cRim: rgb(globe.rim),
      cGlow: rgb(globe.glow),
      glow: globe.glowStrength,
      shade: globe.shade,
      gloss: globe.gloss,
    };
  }, [dress]);
  const seekTodo = filter === 'todo' ? 1 : 0;

  const uniforms = useDerivedValue(() => ({
    centre: [cx, cy],
    radius: base * zoom.get(),
    lam0: -sx.get() / base,
    phi0: sy.get() / base,
    maskSize: [MASK_WIDTH, MASK_WIDTH / 2],
    chosenSize: [CHOSEN_WIDTH, CHOSEN_WIDTH / 2],
    ...colours,
    seekTodo,
    hideDone: seekTodo,
  }));

  // It arrives turning, and comes to rest facing where it should.
  const arrived = useRef(false);
  useEffect(() => {
    if (arrived.current || reduced) return;
    arrived.current = true;
    const rest = sx.get();
    sx.set(rest - 1.1 * base);
    sx.set(withTiming(rest, { duration: 1700, easing: Easing.out(Easing.cubic) }));
  }, [base, reduced, sx]);

  const flyTo = useCallback(
    (place: LngLat, ms = 1100) => {
      const lam = nearestTurn(-sx.get() / base, place[0]);
      const toX = -lam * base;
      const toY = clamp(place[1] * RAD * base, -tiltLimit, tiltLimit);
      if (reduced || ms <= 0) {
        cancelAnimation(sx);
        cancelAnimation(sy);
        sx.set(toX);
        sy.set(toY);
        return;
      }
      const timing = { duration: ms, easing: Easing.inOut(Easing.cubic) };
      sx.set(withTiming(toX, timing));
      sy.set(withTiming(toY, timing));
    },
    [base, reduced, sx, sy, tiltLimit],
  );
  const zoomTo = useCallback(
    (value: number) => {
      const to = clamp(value, 1, MAX_ZOOM);
      if (reduced) zoom.set(to);
      else zoom.set(withTiming(to, { duration: 260 }));
    },
    [reduced, zoom],
  );
  useImperativeHandle(
    ref,
    () => ({
      flyTo,
      zoomBy: (factor) => zoomTo(zoom.get() * factor),
      home: () => {
        zoomTo(1);
        flyTo(startAt, 700);
      },
    }),
    [flyTo, startAt, zoom, zoomTo],
  );

  const pan = usePanGesture({
    maxPointers: 2,
    minDistance: 4,
    onActivate: () => {
      'worklet';
      cancelAnimation(sx);
      cancelAnimation(sy);
    },
    onUpdate: (event) => {
      'worklet';
      sx.set(sx.get() + event.changeX / zoom.get());
      sy.set(clamp(sy.get() + event.changeY / zoom.get(), -tiltLimit, tiltLimit));
    },
    onDeactivate: (event) => {
      'worklet';
      if (reduced) return;
      sx.set(withDecay({ velocity: event.velocityX / zoom.get(), deceleration: 0.9975 }));
      sy.set(withDecay({ velocity: event.velocityY / zoom.get(), deceleration: 0.994, clamp: [-tiltLimit, tiltLimit] }));
    },
  });
  const pinch = usePinchGesture({
    onUpdate: (event) => {
      'worklet';
      zoom.set(clamp(zoom.get() * event.scaleChange, 1, MAX_ZOOM));
    },
  });

  const tapped = useCallback(
    (x: number, y: number) => {
      const radius = base * zoom.get();
      const place = screenToGlobe(x, y, -sx.get() / base, sy.get() / base, cx, cy, radius);
      if (!place) {
        onSelect(null);
        return;
      }
      // A small country is a 44 point target, whatever the zoom.
      const reach = Math.max(120_000, (22 / radius) * 6_371_000);
      let near: Place | null = null;
      let nearest = reach;
      for (const dot of dots) {
        const distance = haversineM(place, dot.at);
        if (distance < nearest) {
          nearest = distance;
          near = dot;
        }
      }
      const shape = shapeAt(world, place);
      const item = shape?.iso2 ? regions.get(shape.iso2) : undefined;
      // On open water a nearby small country wins; on land, the land does unless the dot is right there.
      if (near && (!item || nearest < reach / 3)) onSelect(near.item.id);
      else onSelect(item ? item.id : null);
    },
    [base, cx, cy, dots, onSelect, regions, sx, sy, world, zoom],
  );
  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 24,
    runOnJS: true,
    onActivate: () => zoomTo(zoom.get() > 1.6 ? 1 : 2.4),
  });
  const singleTap = useTapGesture({
    maxDistance: 10,
    runOnJS: true,
    onActivate: (event) => tapped(event.x, event.y),
  });
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pan, pinch, taps);

  const holder = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const element = holder.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const step = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
      zoom.set(clamp(zoom.get() * Math.exp(-step * (event.ctrlKey ? 0.012 : 0.0022)), 1, MAX_ZOOM));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [zoom]);

  const pattern = useMemo(() => {
    const d = patternPath(dress.sheet.pattern, size.width, size.height);
    return d ? skPath(d) : null;
  }, [dress.sheet.pattern, size.width, size.height]);

  return (
    <GestureDetector gesture={gesture}>
      <View ref={holder} collapsable={false} accessible accessibilityRole="image" accessibilityLabel={label} style={styles.fill}>
        <Canvas style={styles.canvas}>
          <Fill color={dress.backdrop} />
          {pattern ? (
            <Path
              path={pattern}
              color={dress.sheet.patternInk}
              style={dress.sheet.pattern === 'dots' ? 'fill' : 'stroke'}
              strokeWidth={dress.sheet.pattern === 'wood' ? 1.1 : 0.7}
            />
          ) : null}
          {effect && pictures && chosen ? (
            <Fill>
              <InUse of={pictures} />
              <InUse of={chosen} />
              <Shader source={effect} uniforms={uniforms}>
                <ImageShader image={pictures.value.masks} tx="repeat" ty="clamp" fit="fill" rect={MASK_RECT} />
                <ImageShader image={pictures.value.lines} tx="repeat" ty="clamp" fit="fill" rect={MASK_RECT} />
                <ImageShader image={chosen.value} tx="repeat" ty="clamp" fit="fill" rect={CHOSEN_RECT} />
              </Shader>
            </Fill>
          ) : null}
        </Canvas>
      </View>
    </GestureDetector>
  );
}

const MASK_RECT = { x: 0, y: 0, width: MASK_WIDTH, height: MASK_WIDTH / 2 };
const CHOSEN_RECT = { x: 0, y: 0, width: CHOSEN_WIDTH, height: CHOSEN_WIDTH / 2 };

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  canvas: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
});

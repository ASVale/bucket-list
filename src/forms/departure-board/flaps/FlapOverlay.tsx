import { SpaceMono_700Bold } from '@expo-google-fonts/space-mono/700Bold';
import { Canvas, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { PixelRatio, Platform, StyleSheet, View } from 'react-native';
import {
  Easing,
  useAnimatedReaction,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { own, useOwned } from '../../shared/owned';
import { useSharedTypeface } from '../../shared/typeface';
import { REGULAR, type BoardMetrics } from '../metrics';
import { CHARSET } from '../text';
import { buildAtlas, PHASES } from './atlas';
import type { CellRun } from './sequence';

/** A strip of flaps to turn. Drawn over the resting strip it covers. */
export interface StripRun {
  /** Left of the strip, in screen points. */
  x: number;
  y: number;
  /**
   * What `y` is measured from: the top of the scrolling content, the top of
   * the list window, or the top of the screen. The first two are clipped to
   * the list window.
   */
  space: 'content' | 'window' | 'screen';
  size: 'big' | 'small';
  cells: CellRun[];
}

interface Batch {
  id: number;
  strips: StripRun[];
  end: number;
  /** Clock reading when it was added. */
  startedAt: number;
  /** True once a frame of it has been drawn. */
  drawn: boolean;
}

export interface FlapEngine {
  /** False while the flap pictures load, or if they could not be made. */
  ready: boolean;
  /** True when the device asks for less motion: flaps fade instead of turning. */
  reduced: boolean;
  /**
   * Turn some flaps. `onCover` fires once the overlay is on screen, hiding
   * the strips beneath, so that is the moment to change what they say.
   * `onSettle` fires when the last flap has landed.
   */
  run(strips: StripRun[], callbacks: { onCover?: () => void; onSettle?: () => void }): void;
  scrollY: SharedValue<number>;
  /** Bottom of the visible rows, from the top of the list window. */
  floorY: SharedValue<number>;
  picture: SharedValue<SkPicture>;
}

const FlapContext = createContext<FlapEngine | null>(null);

export function useFlaps(): FlapEngine {
  const engine = useContext(FlapContext);
  if (!engine) throw new Error('useFlaps must be used inside FlapProvider');
  return engine;
}

/** Most sprites a frame can need: 16 rows of 21 cells, three pictures each; on an iPad, 20 rows of 33. */
const POOL = 1200;
const WIDE_POOL = 2100;
const CHARS = CHARSET.length;

/**
 * Every picture of the flaps keeps the atlas alive, and a turning board makes
 * sixty a second. A browser has one thread, so the old one can go the moment
 * the new one is in place. On a phone the other thread may be reading it, and
 * there the garbage collector knows its size and sees to it.
 */
const ONE_THREAD = Platform.OS === 'web';

const blankPicture = () => {
  const recorder = Skia.PictureRecorder();
  recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
  return recorder.finishRecordingAsPicture();
};

/** Two frames: long enough for the overlay's first picture to reach the screen. */
const COVER_MS = 34;

/** The settled flaps stay a moment, so the rows beneath are surely ready. */
const TAIL_MS = 60;

export function FlapProvider({
  metrics,
  children,
}: {
  metrics: BoardMetrics;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const typeface = useSharedTypeface(SpaceMono_700Bold);
  const { name, status } = metrics;
  const draw = useCallback(() => {
    if (!typeface || reduced) return null;
    try {
      const drawn = buildAtlas(typeface, name, status, PixelRatio.get());
      return drawn && own(drawn, ({ image }) => image.dispose());
    } catch {
      // No atlas means no turning flaps, but the board still reads correctly.
      return null;
    }
  }, [typeface, reduced, name, status]);
  const ownedAtlas = useOwned(draw);
  const atlas = ownedAtlas?.value ?? null;

  const scrollY = useSharedValue(0);
  const floorY = useSharedValue(metrics.listHeight);
  const clock = useSharedValue(0);
  const batches = useSharedValue<Batch[]>([]);
  const [first] = useState(blankPicture);
  const picture = useSharedValue<SkPicture>(first);
  const most = metrics.width >= REGULAR ? WIDE_POOL : POOL;
  const pool = useMemo(() => ({
    from: Array.from({ length: most }, () => Skia.XYWHRect(0, 0, 0, 0)),
    to: Array.from({ length: most }, () => Skia.RSXform(1, 0, 0, 0)),
  }), [most]);

  const callbacks = useRef(new Map<number, { onCover?: () => void; onSettle?: () => void }>());
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const nextId = useRef(1);

  const cover = useCallback((id: number) => {
    const entry = callbacks.current.get(id);
    if (!entry?.onCover) return;
    const { onCover } = entry;
    entry.onCover = undefined;
    onCover();
  }, []);
  const covered = useCallback(
    (id: number) => {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        cover(id);
      }, COVER_MS);
      timers.current.add(timer);
    },
    [cover],
  );
  const settled = useCallback(
    (id: number) => {
      // After a long stall a run can finish before it was ever seen.
      cover(id);
      const entry = callbacks.current.get(id);
      callbacks.current.delete(id);
      entry?.onSettle?.();
    },
    [cover],
  );

  const { width, height, listTop, signHeight } = metrics;
  // The clock is an ordinary linear animation that only runs while something
  // is turning, so the board costs nothing at rest.
  useAnimatedReaction(
    () => clock.get(),
    (now, previous) => {
      const running = batches.get();
      if (now === previous || running.length === 0) return;

      let changed = false;
      const current: Batch[] = [];
      for (const batch of running) {
        if (now - batch.startedAt >= batch.end + TAIL_MS) {
          scheduleOnRN(settled, batch.id);
          changed = true;
        } else if (!batch.drawn) {
          scheduleOnRN(covered, batch.id);
          current.push({ ...batch, drawn: true });
          changed = true;
        } else {
          current.push(batch);
        }
      }
      if (changed) batches.set(current);

      const recorder = Skia.PictureRecorder();
      const canvas = recorder.beginRecording(Skia.XYWHRect(0, 0, width, height));
      if (atlas) {
        const paint = Skia.Paint();
        const shrink = 1 / atlas.scale;
        // Rows first, clipped to the list window; then the free-standing strips.
        for (let pass = 0; pass < 2; pass++) {
          let count = 0;
          const put = (sx: number, sy: number, w: number, h: number, x: number, y: number) => {
            if (count >= most) return;
            pool.from[count].setXYWH(sx, sy, w, h);
            pool.to[count].set(shrink, 0, x, y);
            count++;
          };
          for (const batch of current) {
            const time = now - batch.startedAt;
            for (const strip of batch.strips) {
              if ((strip.space === 'screen') !== (pass === 1)) continue;
              const part = strip.size === 'big' ? atlas.big : atlas.small;
              const top =
                strip.space === 'screen'
                  ? strip.y
                  : listTop + strip.y - (strip.space === 'content' ? scrollY.get() : 0);
              const halfPt = part.half * shrink;
              for (const cell of strip.cells) {
                const last = cell.seq.length - 1;
                const raw = Math.min(1, Math.max(0, (time - cell.delay) / cell.duration));
                const turned = (cell.ease === 1 ? 1 - Math.pow(1 - raw, 1.55) : raw) * last;
                const step = Math.min(last, Math.floor(turned));
                const x = strip.x + cell.x;
                const here = cell.seq[step];
                const hereX = part.x + (here % CHARS) * part.stepX;
                const hereY = part.y + Math.floor(here / CHARS) * part.group;
                const fall = turned - step;
                if (step === last || fall === 0) {
                  put(hereX, hereY, part.width, part.height, x, top);
                  continue;
                }
                const after = cell.seq[step + 1];
                const afterX = part.x + (after % CHARS) * part.stepX;
                const afterY = part.y + Math.floor(after / CHARS) * part.group;
                // The next letter's top is already behind the falling flap, and
                // this letter's bottom stays until the flap covers it.
                put(afterX, afterY, part.width, part.half, x, top);
                put(hereX, hereY + part.half, part.width, part.half, x, top + halfPt);
                const phase = Math.min(
                  PHASES * 2 - 1,
                  Math.floor(Math.pow(fall, 1.25) * PHASES * 2),
                );
                const flapX = phase < PHASES ? hereX : afterX;
                const flapY =
                  (phase < PHASES ? hereY : afterY) + part.height + 2 + phase * (part.half + 2);
                put(flapX, flapY, part.width, part.half, x, top + (phase < PHASES ? 0 : halfPt));
              }
            }
          }
          if (count === 0) continue;
          canvas.save();
          if (pass === 0) {
            const ceiling = listTop + signHeight;
            canvas.clipRect(
              Skia.XYWHRect(0, ceiling, width, Math.max(0, listTop + floorY.get() - ceiling)),
              1,
              true,
            );
          }
          canvas.drawAtlas(atlas.image, pool.from.slice(0, count), pool.to.slice(0, count), paint);
          canvas.restore();
        }
        paint.dispose();
      }
      const before = picture.get();
      picture.set(recorder.finishRecordingAsPicture());
      recorder.dispose();
      if (ONE_THREAD) before.dispose();
    },
    [atlas, covered, floorY, height, listTop, most, picture, pool, scrollY, settled, signHeight, width],
  );

  // The frames above use the atlas until they have been told to stop.
  useEffect(() => ownedAtlas?.hold(), [ownedAtlas]);
  useEffect(
    () => () => {
      if (!ONE_THREAD) return;
      // Swapped, not just disposed of: effects may be run twice, and then the
      // canvas is still here and draws whatever this holds.
      const last = picture.get();
      picture.set(blankPicture());
      last.dispose();
    },
    [picture],
  );

  const run = useCallback<FlapEngine['run']>(
    (strips, handlers) => {
      const live = strips.filter((strip) => strip.cells.length > 0);
      if (live.length === 0 || !atlas) {
        handlers.onCover?.();
        handlers.onSettle?.();
        return;
      }
      const id = nextId.current++;
      const end = Math.max(
        ...live.flatMap((strip) => strip.cells.map((cell) => cell.delay + cell.duration)),
      );
      callbacks.current.set(id, { ...handlers });
      const batch: Batch = { id, strips: live, end, startedAt: 0, drawn: false };
      scheduleOnUI((added: Batch) => {
        'worklet';
        const now = clock.get();
        const all = [...batches.get(), { ...added, startedAt: now }];
        batches.set(all);
        const until = Math.max(...all.map((one) => one.startedAt + one.end)) + TAIL_MS + 1;
        clock.set(withTiming(until, { duration: until - now, easing: Easing.linear }));
      }, batch);
    },
    [atlas, batches, clock],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const engine = useMemo<FlapEngine>(
    () => ({ ready: atlas !== null, reduced, run, scrollY, floorY, picture }),
    [atlas, reduced, run, scrollY, floorY, picture],
  );
  return <FlapContext.Provider value={engine}>{children}</FlapContext.Provider>;
}

/** The one canvas every turning flap is drawn on. Sits above the rows. */
export function FlapCanvas() {
  const { picture } = useFlaps();
  return (
    <View style={[StyleSheet.absoluteFill, styles.canvas]}>
      {/* On the web Skia takes one plain style object, not an array. */}
      <Canvas style={StyleSheet.absoluteFill}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({ canvas: { pointerEvents: 'none' } });

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, type ViewInstance } from 'react-native';

import { haptic } from './haptics';
import type { Rect } from './pullPose';

/** What was pressed: its press event, the view itself, or where it is in the window. */
export type PullFrom = { currentTarget?: unknown } | Rect | ViewInstance | null | undefined;

export interface Pulled {
  id: string;
  /** Where it stands, from the top left of the `PullOut` layer. Null when that could not be found out. */
  from: Rect | null;
  room: { width: number; height: number };
  tilt: number;
  /** On its way back: `home` to its place, `away` when that is no longer there. */
  going: 'home' | 'away' | null;
}

export interface PullOutHandle<T> {
  /** The one that is out, as it is now, or null. */
  item: T | null;
  /**
   * Pull one out. Give the press event straight from `onPress`.
   * `tilt`: degrees it leans in its row, clockwise.
   */
  take(id: string, from?: PullFrom, options?: { tilt?: number }): void;
  /** Send it back to its place. `after` is called once it is there. */
  putBack(after?: () => void): void;
  /** Whether this one is out: draw its place empty (`opacity: 0`) while it is. */
  isOut(id: string): boolean;
  /** For `<PullOut>` only. */
  layer: { pulled: Pulled | null; stand(node: ViewInstance | null): void; home(): void };
}

const isRect = (from: object): from is Rect => !('measureInWindow' in from) && 'width' in from && 'height' in from && 'x' in from && typeof from.x === 'number';

/** Where a view is in the window, or null if it is not on the page (or does not answer). */
function find(node: unknown): Promise<Rect | null> {
  const seen = (x: number, y: number, width: number, height: number) => (width > 0 && height > 0 ? { x, y, width, height } : null);
  if (typeof node !== 'object' || node === null) return Promise.resolve(null);
  if (Platform.OS === 'web' && 'getBoundingClientRect' in node) {
    const { left, top, width, height } = (node as Element).getBoundingClientRect();
    return Promise.resolve(seen(left, top, width, height));
  }
  if (!('measureInWindow' in node)) return Promise.resolve(null);
  return new Promise((done) => {
    // One that has been taken off the page may never answer.
    const late = setTimeout(() => done(null), 100);
    (node as ViewInstance).measureInWindow((x, y, width, height) => {
      clearTimeout(late);
      done(seen(x, y, width, height));
    });
  });
}

/** Which one is out. `items` is everything that could be, so that what is shown keeps up with it. */
export function usePullOut<T extends { id: string }>(items: readonly T[]): PullOutHandle<T> {
  const [pulled, setPulled] = useState<Pulled | null>(null);
  const [taken, setTaken] = useState<T | null>(null);
  const root = useRef<ViewInstance | null>(null);
  const source = useRef<unknown>(null);
  const busy = useRef(false);
  const then = useRef<(() => void) | undefined>(undefined);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const where = useCallback(async () => {
    const from = source.current;
    const [spot, room] = await Promise.all([
      typeof from === 'object' && from !== null && isRect(from) ? from : find(from),
      find(root.current),
    ]);
    return { spot: spot && { ...spot, x: spot.x - (room?.x ?? 0), y: spot.y - (room?.y ?? 0) }, room };
  }, []);

  const take = useCallback<PullOutHandle<T>['take']>(
    (id, from, { tilt = 0 } = {}) => {
      const item = items.find((one) => one.id === id);
      if (busy.current || !item) return;
      busy.current = true;
      // An event forgets its target as soon as it is over, so it is read now.
      source.current = from && 'currentTarget' in from ? from.currentTarget : from;
      haptic.tap();
      void where().then(({ spot, room }) => {
        if (!live.current) return;
        setTaken(item);
        setPulled({ id, from: spot, room: { width: room?.width ?? 0, height: room?.height ?? 0 }, tilt, going: null });
      });
    },
    [items, where],
  );

  const putBack = useCallback(
    (after?: () => void) => {
      if (!busy.current) {
        if (typeof after === 'function') after();
        return;
      }
      // Not when it is given straight to `onPress`, which hands over an event.
      if (typeof after === 'function') then.current = after;
      void where().then(({ spot }) => {
        if (!live.current) return;
        // Looked for again, because it may have moved, or gone to the other tab.
        setPulled((now) => now && (now.going ? now : { ...now, from: spot ?? now.from, going: spot ? 'home' : 'away' }));
      });
    },
    [where],
  );

  const home = useCallback(() => {
    busy.current = false;
    setPulled(null);
    setTaken(null);
    const after = then.current;
    then.current = undefined;
    const place = source.current as (ViewInstance & { focus?(options?: object): void }) | null;
    source.current = null;
    haptic.step();
    // Its place is there to be seen again only after the next drawing.
    if (place && !isRect(place)) {
      setTimeout(() => {
        if (Platform.OS === 'web') place.focus?.({ preventScroll: true });
        else AccessibilityInfo.sendAccessibilityEvent(place, 'focus');
      }, 0);
    }
    after?.();
  }, []);

  const stand = useCallback((node: ViewInstance | null) => {
    root.current = node;
  }, []);

  const out = pulled?.id;
  return useMemo(
    () => ({
      item: out === undefined ? null : (items.find((one) => one.id === out) ?? taken),
      take,
      putBack,
      isOut: (id: string) => id === out,
      layer: { pulled, stand, home },
    }),
    [items, out, taken, take, putBack, pulled, stand, home],
  );
}

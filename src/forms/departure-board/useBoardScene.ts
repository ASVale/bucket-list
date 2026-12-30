import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useFlaps } from './flaps/FlapOverlay';
import type { BoardMetrics } from './metrics';
import { blankRow, stripsBetween, type Scene } from './scene';

/** The same board before anything has been spelled out on it. */
function blanked(scene: Scene, metrics: BoardMetrics): Scene {
  const blank = blankRow(metrics);
  if (scene.kind === 'pick') return { ...scene, rows: scene.rows.map(() => blank) };
  return {
    ...scene,
    entries: scene.entries.map((entry) => ('text' in entry ? { ...entry, text: blank } : entry)),
  };
}

/** How long to wait for the flap pictures before showing the board anyway. */
const PATIENCE_MS = 900;

/**
 * Turns the flaps from whatever the board says to whatever it should say.
 *
 * The rows on screen always render `shown`, which lags the data: the overlay
 * starts turning from the old text, and only once it covers the rows is the
 * new text put in place underneath. That one rule is what stops a row
 * flashing or appearing twice when `tick` moves it between sections.
 *
 * `still` is true when nothing is turning. `onSettle` is called with a scene once it is fully on show.
 */
export function useBoardScene(
  scene: Scene,
  metrics: BoardMetrics,
  onSettle: (scene: Scene) => void,
): { shown: Scene; still: boolean } {
  const { ready, reduced, run, scrollY } = useFlaps();
  const [opened, setOpened] = useState(false);
  const [shown, setShown] = useState<Scene>(scene);
  const [still, setStill] = useState(false);
  const target = useRef<Scene | null>(null);
  const settle = useRef(onSettle);
  useEffect(() => {
    settle.current = onSettle;
  });

  const go = useCallback(
    (to: Scene) => {
      const first = target.current === null;
      const from = target.current ?? blanked(to, metrics);
      target.current = to;
      setStill(false);
      const spin = to.kind === 'pick' && (from.kind !== 'pick' || from.roll !== to.roll);
      const scroll = {
        from: from.kind === 'list' ? scrollY.get() : 0,
        to: to.kind === 'list' && from.kind === 'list' ? scrollY.get() : 0,
      };
      const strips = ready
        ? stripsBetween(from, to, scroll, spin ? 'spin' : first ? 'arrive' : 'ripple', metrics)
        : [];
      run(strips, {
        onCover: () => {
          setShown(to);
          setOpened(true);
        },
        onSettle: () => {
          if (target.current === to) setStill(true);
          settle.current(to);
        },
      });
    },
    [metrics, ready, run, scrollY],
  );

  useEffect(() => {
    if (target.current === scene) return;
    if (target.current === null && !ready && !reduced) {
      const timer = setTimeout(() => go(scene), PATIENCE_MS);
      return () => clearTimeout(timer);
    }
    go(scene);
  }, [scene, ready, reduced, go]);

  const board = useMemo(
    () => (opened ? shown : blanked(shown, metrics)),
    [metrics, opened, shown],
  );
  return { shown: board, still };
}

import { useCallback, useEffect, useRef, useState } from 'react';

import { stamp } from '../shared/dates';
import { haptic } from '../shared/haptics';
import type { Landing, Scene } from './scene';

/** How long LANDED stands before the date turns up. */
const LANDED_MS = 420;
/** How long the date stands before the row is handed over to Arrivals. */
const DATED_MS = 260;

/**
 * The signature tick, in stages: the status flaps turn to LANDED, then to
 * today's date, and only then is `tick` called. Each stage waits for the
 * flaps to settle (`settled`), so it runs at the flaps' own pace.
 */
export function useLanding(tick: (id: string) => void) {
  const [landing, setLanding] = useState<Landing | null>(null);
  const handled = useRef<Landing | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const owed = useRef<string | null>(null);
  const report = useRef(tick);
  useEffect(() => {
    report.current = tick;
  });

  const land = useCallback((id: string) => {
    // One runway: a second plane waits for the first to clear it.
    if (owed.current) return;
    owed.current = id;
    setLanding({ id, phase: 'landed', date: stamp(new Date().toISOString()) });
  }, []);

  const settled = useCallback((scene: Scene) => {
    const stage = scene.kind === 'list' ? scene.landing : null;
    if (!stage || handled.current === stage) return;
    handled.current = stage;
    if (stage.phase === 'landed') {
      haptic.thud();
      timer.current = setTimeout(() => setLanding({ ...stage, phase: 'dated' }), LANDED_MS);
    } else {
      timer.current = setTimeout(() => {
        owed.current = null;
        report.current(stage.id);
        setLanding(null);
      }, DATED_MS);
    }
  }, []);

  // Leaving mid-landing must not lose the tick: the user has already done it.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (owed.current) report.current(owed.current);
      owed.current = null;
    },
    [],
  );

  return { landing, land, settled };
}

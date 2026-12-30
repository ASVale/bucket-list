/**
 * Presents what has just been earned, over whatever is on screen. Mounted once,
 * by the root layout. Everything drawn is fetched only when there is something
 * to show, so this costs nothing at start-up.
 */
import { useSegments } from 'expo-router';
import { lazy, Suspense, useEffect, useState } from 'react';

import type { Unlock } from '@/core/rewards/types';
import { usePendingUnlocks } from '@/state/rewards';

import { isBusy, isTyping } from './ceremony/when';

const Stage = lazy(() => import('./ceremony/Stage').then((module) => ({ default: module.Stage })));

/**
 * How long things must have been quiet. A tick has its own flourish, and the
 * rating card opens about half a second after it: that goes first.
 */
const SETTLE_MS = 1200;

export function CeremonyHost() {
  const pending = usePendingUnlocks();
  const path = useSegments().join('/');
  const [settled, setSettled] = useState<string | null>(null);
  const waiting = pending.length > 0 && !isBusy(path);
  // What is on stage stays the same thing while newer ones join behind it.
  const [onStage, setOnStage] = useState<Unlock | null>(null);

  useEffect(() => {
    if (!waiting) return;
    let quietSince = Date.now();
    const timer = setInterval(() => {
      // Nobody is interrupted while writing; the wait begins again after it.
      if (isTyping()) quietSince = Date.now();
      else if (Date.now() - quietSince >= SETTLE_MS) {
        clearInterval(timer);
        setSettled(path);
      }
    }, 150);
    return () => clearInterval(timer);
  }, [waiting, path, pending]);

  const first = pending[0] ?? null;
  if (!onStage && waiting && settled === path && first) setOnStage(first);
  if (!onStage) return null;
  return (
    <Suspense fallback={null}>
      <Stage
        key={onStage.id}
        unlock={onStage}
        behind={pending.filter(({ id }) => id !== onStage.id)}
        onGone={(next) => {
          // The next one follows straight on; otherwise wait for quiet again.
          setOnStage(next);
          if (!next) setSettled(null);
        }}
      />
    </Suspense>
  );
}

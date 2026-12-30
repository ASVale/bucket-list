import { useEffect, useMemo, useState } from 'react';

import { loadWorld, type Detail, type World } from './loadWorld';

export type WorldState =
  | { status: 'idle' | 'loading' | 'failed'; world: null }
  | { status: 'ready'; world: World };

interface Loaded {
  detail: Detail;
  attempt: number;
  world: World | null;
}

/**
 * The shapes of the world at a level of detail; pass null when none are
 * needed. Raise `attempt` to try again after a failure.
 */
export function useWorld(detail: Detail | null, attempt = 0): WorldState {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    if (!detail) return;
    let live = true;
    loadWorld(detail).then(
      (world) => live && setLoaded({ detail, attempt, world }),
      () => live && setLoaded({ detail, attempt, world: null }),
    );
    return () => {
      live = false;
    };
  }, [detail, attempt]);

  return useMemo<WorldState>(() => {
    if (!detail) return { status: 'idle', world: null };
    if (!loaded || loaded.detail !== detail || loaded.attempt !== attempt) return { status: 'loading', world: null };
    return loaded.world ? { status: 'ready', world: loaded.world } : { status: 'failed', world: null };
  }, [detail, attempt, loaded]);
}

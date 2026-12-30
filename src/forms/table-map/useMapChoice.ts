import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { envKey, NO_CHOICES, readChoices, readKey, removeKey, saveChoices, saveKey, type Choices, type Preference, type SaveResult } from './keyStore';
import { decide, type Decision } from './provider/decide';
import type { ProviderId } from './provider/types';

/**
 * Which map is showing, and everything that decides it: the key (the person's
 * own, or one the app was built with), which map they would rather have, and
 * what they said to each first-use notice.
 *
 * Until all of that has been read from the device the answer is our own
 * drawing, so nothing is ever asked of Google or Apple by accident. The key is
 * handed to Google's map and to nothing else: it is never put on screen.
 */
export interface MapChoice {
  decision: Decision;
  prefer: Preference;
  /** Only for Google's map to be given. */
  apiKey: string | null;
  keyKind: 'none' | 'saved' | 'build';
  setPrefer(prefer: Preference): void;
  /** The answer to a first-use notice. */
  answer(provider: 'google' | 'apple', yes: boolean): void;
  saveKey(text: string): Promise<SaveResult>;
  removeKey(): void;
  /** The map on screen could not be shown: fall back to the drawing and say why. */
  failed(provider: ProviderId, why: string): void;
}

const platform = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'web' ? 'web' : 'android';

export function useMapChoice(): MapChoice {
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [choices, setChoices] = useState<Choices>(NO_CHOICES);
  const [failure, setFailure] = useState<{ provider: ProviderId; why: string } | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([readKey().catch(() => null), readChoices().catch(() => NO_CHOICES)]).then(([key, kept]) => {
      if (!live) return;
      setSaved(key);
      setChoices(kept);
      setLoaded(true);
    });
    return () => {
      live = false;
    };
  }, []);

  const built = useMemo(() => envKey(), []);
  const apiKey = saved ?? built;
  const keyKind = saved ? 'saved' : built ? 'build' : 'none';

  const decision = useMemo<Decision>(
    () =>
      loaded
        ? decide({ platform, hasKey: apiKey !== null, keyFrom: saved ? 'saved' : 'build', prefer: choices.prefer, agreed: choices.agreed, failed: failure })
        : { provider: 'drawn', ask: null, because: 'Showing our own drawing.' },
    [loaded, apiKey, saved, choices, failure],
  );

  const keep = useCallback((next: Choices) => {
    setChoices(next);
    saveChoices(next).catch(() => {});
  }, []);

  const setPrefer = useCallback(
    (prefer: Preference) => {
      setFailure(null);
      keep({ ...choices, prefer });
    },
    [choices, keep],
  );
  const answer = useCallback(
    (provider: 'google' | 'apple', yes: boolean) => keep({ ...choices, agreed: { ...choices.agreed, [provider]: yes } }),
    [choices, keep],
  );
  const save = useCallback(async (text: string): Promise<SaveResult> => {
    const result = await saveKey(text).catch((): SaveResult => ({ ok: false, why: 'The key could not be kept on this device.' }));
    if (result.ok) {
      setSaved(await readKey().catch(() => null));
      setFailure(null);
    }
    return result;
  }, []);
  const remove = useCallback(() => {
    setSaved(null);
    removeKey().catch(() => {});
  }, []);
  const failed = useCallback((provider: ProviderId, why: string) => setFailure({ provider, why }), []);

  return { decision, prefer: choices.prefer, apiKey, keyKind, setPrefer, answer, saveKey: save, removeKey: remove, failed };
}

/**
 * Tells somebody with an account that the privacy notice has changed. Mounted
 * once, by the root layout, below the ceremony. It asks nothing of anybody else,
 * and the note itself is fetched only when there is one to show.
 */
import { useSegments } from 'expo-router';
import { lazy, Suspense, useEffect, useState } from 'react';

import { usePendingUnlocks } from '@/state/rewards';
import { useSession } from '@/state/session';

import { isBusy, isTyping } from '../rewards/ceremony/when';
import { hasBar } from '../shell/screens';

const NoticeNote = lazy(() => import('./NoticeNote').then((module) => ({ default: module.NoticeNote })));

/** How long things must have been quiet: the same as for a ceremony. */
export const SETTLE_MS = 1200;
/** How often to look whether they are. */
export const LOOK_MS = 150;

export function NoticeHost() {
  const changed = useSession((state) => state.noticeChanged);
  const userId = useSession((state) => state.session?.userId);
  // By person, so that the next to sign in is told as well.
  return changed ? <Waiting key={userId} /> : null;
}

function Waiting() {
  const path = useSegments().join('/');
  const ceremonyDue = usePendingUnlocks().length > 0;
  // Only in memory: it is back the next time the app is opened.
  const [aside, setAside] = useState(false);
  const [out, setOut] = useState(false);
  const clear = !aside && !ceremonyDue && !isBusy(path);

  if (out && !clear) setOut(false);
  useEffect(() => {
    if (!clear || out) return;
    let quietSince = Date.now();
    const timer = setInterval(() => {
      if (isTyping()) quietSince = Date.now();
      else if (Date.now() - quietSince >= SETTLE_MS) {
        clearInterval(timer);
        setOut(true);
      }
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [clear, out]);

  if (!out || !clear) return null;
  return (
    <Suspense fallback={null}>
      <NoticeNote overTabs={hasBar(path)} onAside={() => setAside(true)} />
    </Suspense>
  );
}

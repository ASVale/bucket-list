/**
 * Says so, plainly, when lists are not being saved or did not come back. Mounted
 * once, by the root layout, above everything but a ceremony. The slip itself is
 * fetched only when there is something to say.
 */
import { useSegments } from 'expo-router';
import { lazy, Suspense, useEffect, useState } from 'react';

import { useSyncStatus } from '@/services/sync/status';
import { LOW_ROOM, useSaving } from '@/state/saving';
import { useStore } from '@/state/store';

import { isBusy, isTyping } from '../rewards/ceremony/when';
import { hasBar } from '../shell/screens';
import type { Trouble } from './words';

const SavingNote = lazy(() => import('./SavingNote').then((module) => ({ default: module.SavingNote })));

const LOOK_MS = 150;

/** The worst first. One at a time. */
function useTroubles(): Trouble[] {
  const { refused, over, unsaved, unread, damaged, left } = useSaving();
  const hydrated = useStore((state) => state.hydrated);
  const account = useSyncStatus((status) => (status.state === 'problem' && status.trouble !== 'server' ? status.trouble : null));
  if (!hydrated) return [];
  return [
    ...(unread ? [{ kind: 'unread' } as const] : []),
    ...(refused !== null ? [{ kind: 'refused', what: refused } as const] : []),
    ...(over ? [{ kind: 'over', ...over } as const] : []),
    ...(unsaved ? [{ kind: 'unsaved', ...unsaved } as const] : []),
    ...damaged.map((damage) => ({ kind: 'damaged', damage }) as const),
    // What mends itself is not worth saying.
    ...(account ? [{ kind: 'account', why: account } as const] : []),
    ...(left !== null && left < LOW_ROOM && !unsaved ? [{ kind: 'low' } as const] : []),
  ];
}

/** An answer to what they just did, so it is not kept for later. */
const isAnswer = ({ kind }: Trouble) => kind === 'refused' || kind === 'over';

/** Where room is made, and where a list is seen to: the slip leads here, so it is not in the way of it. */
const isBeingDealtWith = (path: string) => path === 'settings' || path.startsWith('settings/') || path.startsWith('list/[id]/settings') || path.startsWith('(onboarding)');

export function SavingHost() {
  const path = useSegments().join('/');
  const [aside, setAside] = useState<readonly string[]>([]);
  const troubles = useTroubles().map((trouble) => ({ trouble, name: JSON.stringify(trouble) }));
  const first = troubles.find(({ trouble, name }) => {
    if (aside.includes(name)) return false;
    if (isAnswer(trouble)) return true;
    if (isBeingDealtWith(path)) return false;
    return trouble.kind === 'unsaved' || !isBusy(path);
  });
  if (!first) return null;
  return (
    <Quietly key={first.name} now={isAnswer(first.trouble)}>
      <Suspense fallback={null}>
        <SavingNote
          trouble={first.trouble}
          overTabs={hasBar(path)}
          onAside={() => {
            if (first.trouble.kind === 'refused') useSaving.setState({ refused: null });
            else if (first.trouble.kind === 'over') useSaving.setState({ over: null });
            else setAside((before) => [...before, first.name]);
          }}
        />
      </Suspense>
    </Quietly>
  );
}

/** Not while they are in the middle of a word, unless it is about that word. */
function Quietly({ now, children }: { now: boolean; children: React.ReactNode }) {
  const [quiet, setQuiet] = useState(now);
  useEffect(() => {
    if (quiet) return;
    const timer = setInterval(() => {
      if (!isTyping()) setQuiet(true);
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [quiet]);
  return quiet ? children : null;
}

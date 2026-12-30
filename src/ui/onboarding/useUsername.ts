import { useEffect, useState } from 'react';

import { validateUsername } from '@/core';
import { getBackend } from '@/services/backend';
import type { FieldReason } from '@/services/backend';

import { usernameIdeas } from './usernameIdeas';

export type Availability =
  | { is: 'nothing' }
  | { is: 'checking' }
  | { is: 'free' }
  | { is: 'wrong'; reason: FieldReason }
  /** Offline, say. Not a reason to stop: it is checked again when saved. */
  | { is: 'unknown' };

const SETTLE_MS = 350;

/** Whether a username can be had, asked once the typing pauses. */
export function useAvailability(typed: string): Availability {
  const [answer, setAnswer] = useState<{ for: string; is: Availability } | null>(null);
  const shape = validateUsername(typed);
  const username = shape.ok ? shape.value : null;

  useEffect(() => {
    if (!username) return;
    let live = true;
    const timer = setTimeout(async () => {
      const result = await getBackend().profiles.isUsernameAvailable(username);
      if (!live) return;
      const reason = !result.ok && result.error.kind === 'invalid' ? result.error.fields.username : undefined;
      setAnswer({
        for: username,
        is: result.ok
          ? result.value
            ? { is: 'free' }
            : { is: 'wrong', reason: 'taken' }
          : reason
            ? { is: 'wrong', reason }
            : { is: 'unknown' },
      });
    }, SETTLE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [username]);

  if (!typed.trim()) return { is: 'nothing' };
  if (!shape.ok) return { is: 'wrong', reason: shape.reason };
  return answer?.for === shape.value ? answer.is : { is: 'checking' };
}

/** Up to three free usernames that suit a name. Empty while finding out. */
export function useIdeas(displayName: string, count = 3): string[] {
  const [ideas, setIdeas] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      const free: string[] = [];
      for (const idea of usernameIdeas(displayName)) {
        const result = await getBackend().profiles.isUsernameAvailable(idea);
        if (!live || !result.ok) return;
        if (result.value) free.push(idea);
        if (free.length === count) break;
      }
      setIdeas(free);
    }, SETTLE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [displayName, count]);
  return ideas;
}

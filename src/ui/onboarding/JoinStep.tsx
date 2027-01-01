import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { getBackend } from '@/services/backend';
import { cleanAddress, codeIn } from '@/services/backend/supabase/address';
import { useSession } from '@/state/session';

import { BucketLoad } from '../brand/BucketLoad';
import { ANSWER, detour } from './flow';
import { SignInStep } from './SignInStep';

/**
 * What a friend's link opens. Somebody who has an account answers it among their friends instead.
 * The code comes after a "#", which a browser tells no server. It is kept on the device and then
 * taken out of the address, so that it is not in the history either; loaded again, the page goes
 * by the one that was kept.
 */
export function JoinStep() {
  const router = useRouter();
  const { '#': written } = useLocalSearchParams<{ '#'?: string }>();
  const status = useSession((state) => state.status);
  /** What the address had, once it has been taken out of it: null if that was no code. */
  const [taken, setTaken] = useState<string | null>();
  const code = written ? codeIn(written) : taken;
  const inside = status === 'signed-in' || status === 'onboarding';

  useEffect(() => {
    let live = true;
    void (async () => {
      if (code) await getBackend().auth.invitations?.hold(code);
      if (!live) return;
      if (inside) router.replace(status === 'signed-in' ? ANSWER : (detour('welcome') ?? ANSWER));
      else if (written) {
        setTaken(code);
        cleanAddress();
        // The router remembers the whole address, and would write it again.
        router.setParams({ '#': undefined });
      }
    })();
    return () => {
      live = false;
    };
  }, [inside, status, code, written, router]);

  if (inside) return <BucketLoad label="Opening your invitation" size={112} style={{ flex: 1 }} />;
  // Another link in the same tab is a new page of its own, whatever was pasted on this one.
  return <SignInStep key={code ?? ''} code={code} />;
}

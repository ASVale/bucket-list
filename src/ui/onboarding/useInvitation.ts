import { useCallback, useEffect, useState } from 'react';

import { getBackend, type BackendError, type InvitationSeen } from '@/services/backend';

export type Invitation =
  | { is: 'looking' }
  | { is: 'none' }
  | { is: 'good'; code: string; seen: InvitationSeen }
  /** Used, withdrawn, run out or mistyped: which, nobody is told. */
  | { is: 'bad' }
  | { is: 'unknown'; code: string; error: BackendError };

/**
 * The invitation somebody came with: the one in the address, or else the one kept from
 * before. It is kept at once, as they may go on to Google before there is an answer. One that
 * works stays until they have an account; one that does not is forgotten, and the one from before is kept.
 */
export function useInvitation(given?: string | null) {
  const [answer, setAnswer] = useState<{ for: string | null | undefined; try: number; is: Invitation } | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    void lookAt(given).then((is) => live && setAnswer({ for: given, try: tries, is }));
    return () => {
      live = false;
    };
  }, [given, tries]);
  const again = useCallback(() => setTries((n) => n + 1), []);
  const current = answer && answer.for === given && answer.try === tries;
  return { invitation: current ? answer.is : ({ is: 'looking' } as Invitation), again };
}

async function lookAt(given: string | null | undefined): Promise<Invitation> {
  const { invitations } = getBackend().auth;
  if (!invitations || given === null) return { is: given === null ? 'bad' : 'none' };
  const held = await invitations.held();
  const code = given ?? held;
  if (!code) return { is: 'none' };
  if (code !== held) await invitations.hold(code);
  const seen = await invitations.look(code);
  if (seen.ok) return { is: 'good', code, seen: seen.value };
  if (seen.error.kind === 'not-found') {
    if (held && held !== code) await invitations.hold(held);
    else await invitations.drop();
    return { is: 'bad' };
  }
  // No connection, say.
  return { is: 'unknown', code, error: seen.error };
}

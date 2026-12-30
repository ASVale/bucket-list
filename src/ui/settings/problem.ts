import type { BackendError } from '@/services/backend/types';

/** Why something in settings did not work. `kept`: what is still as it was. */
export function problemOf(error: BackendError, kept: string): string {
  switch (error.kind) {
    case 'offline':
      return `You are offline. ${kept} Try again when you are back.`;
    case 'rate-limited':
      return `That is a lot of changes at once. ${kept} Give it a minute.`;
    case 'not-signed-in':
      return `You are not signed in any more. ${kept}`;
    default:
      return `That did not work. ${kept} Try again.`;
  }
}

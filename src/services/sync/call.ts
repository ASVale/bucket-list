/** Asking the server, and what kind of no it was. */
import type { SupabaseClient } from '@supabase/supabase-js';

import { CallError } from './engine';

/** Long enough for a first list of thousands of things on a slow line. */
const LIMIT_MS = 60_000;

export function caller(client: Pick<SupabaseClient, 'rpc'>, limitMs = LIMIT_MS) {
  /** What is on its way, so that stopping stops it. */
  const under = new Set<AbortController>();
  const call = async (name: string, args: Record<string, unknown>): Promise<unknown> => {
    const controller = new AbortController();
    under.add(controller);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      const stop = () => reject(new CallError('offline', 'no-answer'));
      controller.signal.addEventListener('abort', stop);
      timer = setTimeout(() => controller.abort(), limitMs);
    });
    try {
      const { data, error, status } = await Promise.race([client.rpc(name, args).abortSignal(controller.signal), late]);
      if (!error) return data;
      throw toCallError(error, status);
    } catch (error) {
      throw error instanceof CallError ? error : new CallError('offline');
    } finally {
      clearTimeout(timer);
      under.delete(controller);
    }
  };
  return { call, abort: () => under.forEach((one) => one.abort()) };
}

/** Postgres's own number for it, or the word one of our functions raised. */
function toCallError({ code, message, details }: { code?: string; message: string; details?: string | null }, status: number): CallError {
  if (status === 401 || /^PGRST30[0-3]$/.test(code ?? '') || message === 'not_signed_in') return new CallError('signed-out');
  if (message === 'too_many_requests' || status === 429) return new CallError('failed', 'too_many_requests', (Number(details) || 60) * 1000);
  if (code && /^(P0|22|23)/.test(code)) return new CallError('refused', code === 'P0001' ? message : 'not_valid');
  if (!code || status === 0 || status >= 500) return new CallError(status >= 500 ? 'failed' : 'offline', code);
  return new CallError('failed', code);
}

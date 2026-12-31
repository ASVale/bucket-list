/**
 * The only way anything is asked of these services: https to a fixed host, one
 * request at a time to each with a space between, 8 seconds at most, and left
 * alone for a while once it says there have been too many. It never throws:
 * with no answer, plain adding goes on as before.
 */
const SPACING: Record<string, number> = {
  // TVmaze allows 20 calls in 10 seconds; Open Library about one a second.
  'api.tvmaze.com': 500,
  'openlibrary.org': 1000,
  'api.themoviedb.org': 250,
  'en.wikipedia.org': 500,
  'www.wikidata.org': 500,
  'commons.wikimedia.org': 1000,
  'www.thesportsdb.com': 4000,
};
const PATIENCE_MS = 8000;
const REST_MS = 60_000;
const LONGEST_REST_MS = 600_000;
/** More than any answer asked for here. */
const MOST_CHARACTERS = 3_000_000;

interface Host { turn: Promise<unknown>; last: number; restUntil: number }
const hosts = new Map<string, Host>();
let headers: Record<string, string> = {};
let spacing = SPACING;

/** For the script that runs from a computer, and for tests. */
export function setManners(change: { headers?: Record<string, string>; spacing?: Record<string, number> }) {
  if (change.headers) headers = change.headers;
  if (change.spacing) spacing = change.spacing;
}
export const forgetHosts = () => hosts.clear();
export const isResting = (host: string) => (hosts.get(host)?.restUntil ?? 0) > Date.now();

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function getJson(address: string, signal?: AbortSignal): Promise<unknown> {
  const host = /^https:\/\/([a-z.]+)\//.exec(address)?.[1];
  if (!host || !(host in SPACING)) return null;
  const at = hosts.get(host) ?? { turn: Promise.resolve(), last: 0, restUntil: 0 };
  hosts.set(host, at);
  const mine = at.turn.then(async () => {
    if (signal?.aborted || at.restUntil > Date.now()) return null;
    const wait = at.last + (spacing[host] ?? 0) - Date.now();
    if (wait > 0) await pause(wait);
    if (signal?.aborted) return null;
    at.last = Date.now();
    const stop = new AbortController();
    const abort = () => stop.abort();
    signal?.addEventListener('abort', abort);
    const timer = setTimeout(abort, PATIENCE_MS);
    try {
      // Wikimedia asks callers to say which program they are.
      const named: Record<string, string> = /wiki[pm]edia|wikidata/.test(host) ? { 'Api-User-Agent': 'ListAppLookup/1.0' } : {};
      const response = await fetch(address, { signal: stop.signal, headers: { ...named, ...headers } });
      if (response.status === 429 || response.status === 503) {
        // Seconds, or the date to come back at.
        const after = response.headers?.get('retry-after') ?? '';
        const asked = /^\s*\d+\s*$/.test(after) ? Number(after) * 1000 : Date.parse(after) - Date.now();
        at.restUntil = Date.now() + Math.min(Math.max(asked || 0, REST_MS), LONGEST_REST_MS);
      }
      if (!response.ok) return null;
      const text = await response.text();
      return text.length > MOST_CHARACTERS ? null : (JSON.parse(text) as unknown);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  });
  at.turn = mine;
  return mine;
}

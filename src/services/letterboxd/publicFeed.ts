/**
 * A member's public diary feed. The only request this app makes to anybody
 * else's server, and it is made only while `feedIsOn()`. It says which member,
 * because that is the address, and nothing about who is asking.
 */
import { Platform } from 'react-native';

import { dateIn } from '@/core';
import { decodeText } from '@/core/import/decode';
import { FEED_LIMITS, feedAddress, parseFeed, readUsername } from '@/core/letterboxd';

import type { FilmSource, Latest, Trouble } from './source';

const PATIENCE_MS = 15_000;

const refused = (trouble: Trouble): Latest => ({ ok: false, trouble });

function troubleOf(status: number): Trouble {
  if (status === 404 || status === 410) return 'unknown';
  if (status === 401 || status === 403) return 'closed';
  return status === 429 || status >= 500 ? 'busy' : 'changed';
}

/** The whole answer, given up as soon as it is longer than any feed. */
async function read(response: Response): Promise<Uint8Array | null> {
  if (Number(response.headers.get('content-length') ?? 0) > FEED_LIMITS.bytes) return null;
  const reader = response.body?.getReader?.();
  if (!reader) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes.length > FEED_LIMITS.bytes ? null : bytes;
  }
  const pieces: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > FEED_LIMITS.bytes) {
      void reader.cancel().catch(() => {});
      return null;
    }
    pieces.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const piece of pieces) {
    whole.set(piece, at);
    at += piece.length;
  }
  return whole;
}

export const publicFeed: FilmSource = {
  // Letterboxd does not let other sites' pages read it, so a browser refuses.
  works: Platform.OS !== 'web',
  async latest(typed) {
    const username = readUsername(typed);
    if (!username) return refused('unknown');
    const stop = new AbortController();
    const patience = setTimeout(() => stop.abort(), PATIENCE_MS);
    try {
      const response = await fetch(feedAddress(username), {
        method: 'GET',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        // Not followed anywhere else. A phone that takes no notice of this is caught below.
        redirect: 'error',
        // In place of what the phone would say about its model, version and language.
        headers: { Accept: 'application/rss+xml', 'Accept-Language': 'en', 'User-Agent': 'BucketList' },
        signal: stop.signal,
      });
      // Sent on to some other site: whatever is there, it is not the diary.
      if (response.url && !response.url.startsWith('https://letterboxd.com/')) return refused('changed');
      if (!response.ok) return refused(troubleOf(response.status));
      const bytes = await read(response);
      if (!bytes) return refused('changed');
      try {
        return { ok: true, lines: parseFeed(decodeText(bytes), dateIn(new Date())) };
      } catch {
        return refused('changed');
      }
    } catch {
      return refused('offline');
    } finally {
      clearTimeout(patience);
    }
  },
};

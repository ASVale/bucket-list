import { Platform } from 'react-native';

import { feedXml } from '@/core/letterboxd/__fixtures__/makeExport';

import { filmSource } from '..';
import { publicFeed } from '../publicFeed';

const asked = jest.fn();
const answer = (body: string, { status = 200, url = 'https://letterboxd.com/dave/rss/', length }: { status?: number; url?: string; length?: string } = {}) => {
  const bytes = new TextEncoder().encode(body);
  asked.mockResolvedValue({
    ok: status >= 200 && status < 300, status, url, body: null,
    headers: { get: (name: string) => (name === 'content-length' ? (length ?? null) : null) },
    arrayBuffer: async () => bytes.buffer,
  });
};
const films = feedXml([{ title: 'Heat', year: 1995, on: '2026-12-01', stars: '4.5' }]);
beforeEach(() => {
  asked.mockReset();
  globalThis.fetch = asked as never;
});

it('asks one address, and says nothing about who is asking', async () => {
  answer(films);
  const latest = await publicFeed.latest('Dave');
  expect(latest).toMatchObject({ ok: true, lines: [{ film: { title: 'Heat', stars: 4.5 } }] });
  expect(asked).toHaveBeenCalledTimes(1);
  const [address, how] = asked.mock.calls[0];
  expect(address).toBe('https://letterboxd.com/dave/rss/');
  expect(how).toMatchObject({ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
  expect(how.body).toBeUndefined();
  expect(how.headers).toEqual({ Accept: 'application/rss+xml', 'Accept-Language': 'en', 'User-Agent': 'BucketList' });
});

it('never asks for a name that could lead anywhere else', async () => {
  expect(await publicFeed.latest('../../evil')).toEqual({ ok: false, trouble: 'unknown' });
  expect(asked).not.toHaveBeenCalled();
});

it.each([
  [404, 'unknown'], [403, 'closed'], [401, 'closed'], [429, 'busy'], [503, 'busy'], [418, 'changed'],
])('%i is %s', async (status, trouble) => {
  answer('', { status });
  expect(await publicFeed.latest('dave')).toEqual({ ok: false, trouble });
});

it('takes nothing it does not know: a web page, another site, something huge', async () => {
  const changed = { ok: false, trouble: 'changed' };
  answer('<!DOCTYPE html><html></html>');
  expect(await publicFeed.latest('dave')).toEqual(changed);
  answer(films, { url: 'https://evil.example/' });
  expect(await publicFeed.latest('dave')).toEqual(changed);
  answer(films, { length: '99999999' });
  expect(await publicFeed.latest('dave')).toEqual(changed);
  answer('x'.repeat(2 * 1024 * 1024 + 1));
  expect(await publicFeed.latest('dave')).toEqual(changed);
});

it('stops reading a stream that goes on too long', async () => {
  const cancel = jest.fn(async () => {});
  asked.mockResolvedValue({
    ok: true, status: 200, url: '', headers: { get: () => null },
    body: { getReader: () => ({ read: async () => ({ done: false, value: new Uint8Array(1024 * 1024) }), cancel }) },
  });
  expect(await publicFeed.latest('dave')).toEqual({ ok: false, trouble: 'changed' });
  expect(cancel).toHaveBeenCalled();
});

it('says so when there is no answer', async () => {
  asked.mockRejectedValue(new TypeError('Network request failed'));
  expect(await publicFeed.latest('dave')).toEqual({ ok: false, trouble: 'offline' });
});

it('gives up after a while', async () => {
  jest.useFakeTimers();
  asked.mockImplementation((_: string, { signal }: { signal: AbortSignal }) =>
    new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))));
  const latest = publicFeed.latest('dave');
  jest.advanceTimersByTime(15_001);
  expect(await latest).toEqual({ ok: false, trouble: 'offline' });
  jest.useRealTimers();
});

it('is the only source, and works on phones', () => {
  expect(filmSource(null)).toBe(publicFeed);
  expect(publicFeed.works).toBe(Platform.OS !== 'web');
});

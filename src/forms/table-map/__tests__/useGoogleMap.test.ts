import { act, renderHook } from '@testing-library/react-native';
import { createRef } from 'react';

import { centredOn } from '../geo';
import { decodeToPage, encode, type FromPage, type ToPage } from '../google/protocol';
import { ANSWER_WITHIN, READY_WITHIN, useGoogleMap, type GoogleMapProps } from '../google/useGoogleMap';
import type { MapPin, PlaceSearch } from '../provider/types';

/** The half of Google's map that is ours, with the page played by the test. */
const FAKE_KEY = 'AIzaFAKE_FAKE_FAKE_FAKE_FAKE_FAKE_FAKE_x';

const PINS: MapPin[] = [
  { id: 'nonesuch', lat: 51.5236, lng: -0.1055, title: 'Osteria Nonesuch', cuisine: 'Italian', done: false },
  { id: 'pigeon', lat: 51.5238, lng: -0.1051, title: "Nonna Pigeon's Kitchen", cuisine: 'Italian', done: false },
  { id: 'twin', lat: 51.4275, lng: -0.168, title: 'The Saffron Bicycle', cuisine: 'Indian', done: true },
  { id: 'twin-2', lat: 51.4275, lng: -0.168, title: 'The Saffron Bicycle, again', cuisine: 'Indian', done: true },
];

const COVERED = { top: 100, bottom: 300, left: 0, right: 0 };

async function open(more: Partial<GoogleMapProps> = {}) {
  const sent: ToPage[] = [];
  const send = (message: ToPage) => {
    // Whatever is sent must be something the page's side of the protocol accepts.
    const text = encode(message);
    if (!decodeToPage(text)) throw new Error(`The app sent something the page would refuse: ${text}`);
    sent.push(message);
  };
  const searchRef = createRef<PlaceSearch | null>();
  const props: GoogleMapProps = {
    apiKey: FAKE_KEY,
    width: 393,
    height: 852,
    pins: PINS,
    selectedId: null,
    flight: null,
    home: { lat: 51.507, lng: -0.128, zoom: 11 },
    covered: COVERED,
    dropping: false,
    onPressPin: jest.fn(),
    onPressPile: jest.fn(),
    onPressMap: jest.fn(),
    onRest: jest.fn(),
    onFailed: jest.fn(),
    searchRef,
    ...more,
  };
  const hook = await renderHook((current: GoogleMapProps) => useGoogleMap(current, send), { initialProps: props });
  const says = (message: FromPage) => act(async () => hook.result.current.receive(encode(message)));
  return {
    props,
    sent,
    says,
    searchRef,
    hook,
    of: <T extends ToPage['t']>(t: T) => sent.filter((message): message is Extract<ToPage, { t: T }> => message.t === t),
    rerender: (changed: Partial<GoogleMapProps>) => hook.rerender({ ...props, ...changed }),
  };
}

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

describe('before the page is ready', () => {
  test('nothing is sent, and there is no search to be had', async () => {
    const page = await open();
    expect(page.sent).toEqual([]);
    expect(page.searchRef.current).toBeNull();
    expect(page.hook.result.current.ready).toBe(false);
  });

  test('a page that never answers is given up on, once', async () => {
    const page = await open();
    await act(async () => void jest.advanceTimersByTime(READY_WITHIN + 10));
    await act(async () => void jest.advanceTimersByTime(READY_WITHIN * 3));
    expect(page.props.onFailed).toHaveBeenCalledTimes(1);
    expect(page.props.onFailed).toHaveBeenCalledWith(expect.stringMatching(/did not answer/));
  });

  test('a page that says it failed is believed, once', async () => {
    const page = await open();
    await page.says({ t: 'failed', why: 'Google would not accept the key.' });
    await page.says({ t: 'failed', why: 'Google would not accept the key.' });
    await act(async () => void jest.advanceTimersByTime(READY_WITHIN * 2));
    expect(page.props.onFailed).toHaveBeenCalledTimes(1);
    expect(page.props.onFailed).toHaveBeenCalledWith('Google would not accept the key.');
  });
});

describe('once it is ready', () => {
  test('it is told what covers the map, whether a place is being chosen, the pins and the chosen one', async () => {
    const page = await open({ selectedId: 'nonesuch' });
    await page.says({ t: 'ready' });
    expect(page.hook.result.current.ready).toBe(true);
    expect(page.of('pad')).toEqual([{ t: 'pad', ...COVERED }]);
    expect(page.of('dropping')).toEqual([{ t: 'dropping', on: false }]);
    expect(page.of('select')).toEqual([{ t: 'select', id: 'nonesuch' }]);
    // At zoom 11 the two neighbours in Clerkenwell are one pile, and the twins another.
    expect(page.of('pins')).toHaveLength(1);
    expect(page.of('pins')[0].pins.map((pin) => pin.id)).toEqual(['pile:nonesuch+2', 'pile:twin+2']);
    await act(async () => void jest.advanceTimersByTime(READY_WITHIN * 2));
    expect(page.props.onFailed).not.toHaveBeenCalled();
  });

  test('piles come apart as the map comes to rest closer in', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    await page.says({ t: 'camera', lat: 51.52, lng: -0.1, zoom: 17 });
    expect(page.props.onRest).toHaveBeenCalledWith({ lat: 51.52, lng: -0.1, zoom: 17 });
    expect(page.of('pins').at(-1)!.pins.map((pin) => pin.id)).toEqual(['nonesuch', 'pigeon', 'pile:twin+2']);
  });

  test('new pins, a new choice and a new cover are passed on as they change', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    await page.rerender({ pins: PINS.slice(0, 1), selectedId: 'nonesuch', covered: { ...COVERED, bottom: 120 }, dropping: true });
    expect(page.of('pins').at(-1)!.pins.map((pin) => pin.id)).toEqual(['nonesuch']);
    expect(page.of('select').at(-1)).toEqual({ t: 'select', id: 'nonesuch' });
    expect(page.of('pad').at(-1)).toEqual({ t: 'pad', ...COVERED, bottom: 120 });
    expect(page.of('dropping').at(-1)).toEqual({ t: 'dropping', on: true });
  });

  test('presses are passed to whoever is listening now', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    await page.says({ t: 'camera', lat: 51.52, lng: -0.1, zoom: 17 });
    await page.says({ t: 'press', id: 'pigeon' });
    await page.says({ t: 'press', id: 'nobody' });
    await page.says({ t: 'map', lat: 51.5, lng: -0.09 });
    expect(page.props.onPressPin).toHaveBeenCalledTimes(1);
    expect(page.props.onPressPin).toHaveBeenCalledWith('pigeon');
    expect(page.props.onPressMap).toHaveBeenCalledWith({ lat: 51.5, lng: -0.09 });
  });

  test('a pressed pile that can be parted is zoomed into; one that cannot is handed over whole', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    await page.says({ t: 'press', id: 'pile:nonesuch+2' });
    expect(page.of('fit')).toEqual([{ t: 'fit', south: 51.5236, west: -0.1055, north: 51.5238, east: -0.1051 }]);
    expect(page.props.onPressPile).not.toHaveBeenCalled();
    await page.says({ t: 'press', id: 'pile:twin+2' });
    expect(page.props.onPressPile).toHaveBeenCalledWith(['twin', 'twin-2']);
    expect(page.of('fit')).toHaveLength(1);
  });

  test('nonsense from the page is ignored', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    const before = page.sent.length;
    for (const text of ['', 'junk', '{"t":"press"}', '{"t":"camera","lat":"x"}', 42, null]) {
      await act(async () => page.hook.result.current.receive(text));
    }
    expect(page.sent).toHaveLength(before);
    expect(page.props.onPressPin).not.toHaveBeenCalled();
    expect(page.props.onRest).not.toHaveBeenCalled();
  });
});

describe('flights', () => {
  test('to one place: it is put in the middle of what can be seen, and each flight is flown once', async () => {
    const page = await open({ flight: { n: 1, to: [PINS[0]], zoom: 15 } });
    expect(page.of('fly')).toEqual([]);
    await page.says({ t: 'ready' });
    const camera = centredOn(PINS[0], 15, { width: 393, height: 852 }, COVERED);
    expect(page.of('fly')).toEqual([{ t: 'fly', lat: camera.lat, lng: camera.lng, zoom: 15 }]);
    await page.rerender({ flight: { n: 1, to: [PINS[0]], zoom: 15 }, selectedId: 'nonesuch' });
    expect(page.of('fly')).toHaveLength(1);
    await page.rerender({ flight: { n: 2, to: [PINS[2]] } });
    expect(page.of('fly')).toHaveLength(2);
    // With no zoom given it goes close enough to tell places apart, and no closer than it is.
    expect(page.of('fly')[1].zoom).toBe(14);
  });

  test('to several places: all of them are brought into view', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    await page.rerender({ flight: { n: 1, to: PINS } });
    const [fly] = page.of('fly');
    expect(fly.zoom).toBeGreaterThan(9);
    expect(fly.zoom).toBeLessThan(13);
    expect(fly.lng).toBeGreaterThan(-0.168);
    expect(fly.lng).toBeLessThan(-0.1051);
  });
});

describe('search by name', () => {
  test('is offered through the ref once the map is ready', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    expect(page.searchRef.current).not.toBeNull();
  });

  test('suggestions, a choice and a place found again each come back to whoever asked', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    const search = page.searchRef.current!;

    const suggesting = search.suggest('  osteria   non ');
    const asked = page.of('suggest')[0];
    expect(asked.text).toBe('osteria non');
    await page.says({ t: 'suggestions', q: asked.q, list: [{ placeId: 'ChIJone', main: 'Osteria Somewhere', secondary: 'Clerkenwell' }] });
    await expect(suggesting).resolves.toEqual([{ placeId: 'ChIJone', main: 'Osteria Somewhere', secondary: 'Clerkenwell' }]);

    const resolving = search.resolve('ChIJone');
    await page.says({ t: 'resolved', q: page.of('resolve')[0].q, placeId: 'ChIJone', lat: 51.52, lng: -0.1 });
    await expect(resolving).resolves.toEqual({ placeId: 'ChIJone', lat: 51.52, lng: -0.1 });

    const locating = search.locate('ChIJone');
    await page.says({ t: 'located', q: page.of('locate')[0].q, lat: 51.521, lng: -0.101 });
    await expect(locating).resolves.toEqual({ lat: 51.521, lng: -0.101 });

    search.cancel();
    expect(page.of('cancel')).toHaveLength(1);
  });

  test('a letter or two is not searched for: every request counts against the day’s allowance', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    await expect(page.searchRef.current!.suggest(' o ')).resolves.toEqual([]);
    expect(page.of('suggest')).toEqual([]);
  });

  test('answers find their own question, whatever order they come in', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    const search = page.searchRef.current!;
    const first = search.suggest('ost');
    const second = search.suggest('oste');
    const [one, two] = page.of('suggest');
    await page.says({ t: 'suggestions', q: two.q, list: [{ placeId: 'b', main: 'B', secondary: '' }] });
    await page.says({ t: 'suggestions', q: one.q, list: [] });
    await expect(first).resolves.toEqual([]);
    await expect(second).resolves.toEqual([{ placeId: 'b', main: 'B', secondary: '' }]);
  });

  test('Google’s refusal is passed on as the reason', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    const resolving = page.searchRef.current!.resolve('ChIJgone');
    const caught = resolving.catch((error: Error) => error.message);
    await page.says({ t: 'error', q: page.of('resolve')[0].q, why: 'That suggestion has gone. Search again.' });
    await expect(caught).resolves.toBe('That suggestion has gone. Search again.');
  });

  test('a question Google never answers is given up on', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    const caught = page.searchRef.current!.suggest('osteria').catch((error: Error) => error.message);
    await act(async () => void jest.advanceTimersByTime(ANSWER_WITHIN + 10));
    await expect(caught).resolves.toMatch(/too long/);
  });

  test('closing the map lets go of whoever was waiting', async () => {
    const page = await open();
    await page.says({ t: 'ready' });
    const search = page.searchRef.current!;
    const caught = search.suggest('osteria').catch((error: Error) => error.message);
    await page.hook.unmount();
    await expect(caught).resolves.toBe('The map was closed.');
    await expect(search.suggest('again').catch((error: Error) => error.message)).resolves.toMatch(/not ready/);
  });
});

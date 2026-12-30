import { marksFor } from '../cuisine';
import { mayLoad, PAGE_BASE_URL } from '../google/navigation';
import { decodeToPage, encode } from '../google/protocol';
import { pagePins } from '../google/useGoogleMap';
import { pileSvg, pinSvg } from '../pinArt';
import type { MapPin } from '../provider/types';

const PINS: MapPin[] = [
  { id: 'nonesuch', lat: 51.5236, lng: -0.1055, title: 'Osteria Nonesuch', cuisine: 'Italian', done: false, next: true },
  { id: 'pigeon', lat: 51.5238, lng: -0.1051, title: "Nonna Pigeon's Kitchen", cuisine: 'Italian', done: false },
  { id: 'bicycle', lat: 51.4275, lng: -0.168, title: 'The Saffron Bicycle', cuisine: 'Indian', done: true },
  { id: 'nameless', lat: 51.5136, lng: -0.1365, title: 'Somewhere in Soho', done: false },
];

describe('the markers Google’s map is given', () => {
  test('close in, every place is a plate of its own, lettered and labelled', () => {
    const marks = marksFor(['Italian', 'Indian']);
    const { list, piles } = pagePins(PINS, 18, { marks, words: { done: 'eaten at', todo: 'to try' }, selectedId: 'bicycle' });
    expect(piles.size).toBe(0);
    expect(list.map((pin) => pin.id)).toEqual(['nonesuch', 'pigeon', 'bicycle', 'nameless']);
    expect(list[0].html).toBe(pinSvg({ mark: marks.get('italian'), done: false, next: true, selected: false }));
    expect(list[2].html).toBe(pinSvg({ mark: marks.get('indian'), done: true, selected: true }));
    expect(list[3].html).toBe(pinSvg({ done: false, selected: false }));
    expect(list.map((pin) => pin.label)).toEqual([
      'Osteria Nonesuch, Italian, to try, next',
      "Nonna Pigeon's Kitchen, Italian, to try",
      'The Saffron Bicycle, Indian, eaten at',
      'Somewhere in Soho, to try',
    ]);
  });

  test('with no words given for the two states, a label says nothing about them rather than "done"', () => {
    const { list } = pagePins(PINS, 18);
    expect(list[2].label).toBe('The Saffron Bicycle, Indian');
  });

  test('further out, neighbours become a pile, lettered when they cook the same', () => {
    const marks = marksFor(['Italian', 'Indian']);
    const { list, piles } = pagePins(PINS, 11, { marks, selectedId: 'pigeon' });
    const pile = list.find((pin) => pin.id.startsWith('pile:'))!;
    expect(piles.get(pile.id)?.ids).toEqual(['nonesuch', 'pigeon']);
    expect(pile.html).toBe(pileSvg(2, { mark: marks.get('italian'), allDone: false, selected: true }));
    expect(pile.label).toBe("2 together: Osteria Nonesuch, Nonna Pigeon's Kitchen");
    expect(list).toHaveLength(PINS.length - 1);
  });

  test('a pile of different kitchens has no letters', () => {
    const mixed = [PINS[0], { ...PINS[2], lat: PINS[0].lat, lng: PINS[0].lng }];
    const { list } = pagePins(mixed, 12);
    expect(list).toHaveLength(1);
    expect(list[0].html).toBe(pileSvg(2, { mark: undefined, allDone: false, selected: false }));
  });

  test('southern places lie over northern ones', () => {
    const { list } = pagePins(PINS, 18);
    const z = Object.fromEntries(list.map((pin) => [pin.id, pin.z]));
    expect(z.bicycle).toBeGreaterThan(z.nonesuch);
  });

  test('whatever it makes is a message the page would accept', () => {
    const many: MapPin[] = Array.from({ length: 200 }, (_, at) => ({
      id: `place-${at}`,
      lat: 51.4 + (at % 20) * 0.01,
      lng: -0.3 + Math.floor(at / 20) * 0.03,
      title: `The Extraordinarily Long-Named Place That Nobody Could Fit On A Label ${at} <b>&"'`,
      cuisine: ['Italian', 'Thai', 'Middle Eastern', undefined][at % 4],
      done: at % 3 === 0,
    }));
    for (const zoom of [9, 11.5, 14, 18]) {
      const message = { t: 'pins' as const, pins: pagePins(many, zoom).list };
      expect(decodeToPage(encode(message))).toEqual(message);
    }
  });
});

describe('where the web view may go', () => {
  test('its own page', () => {
    expect(mayLoad({ url: PAGE_BASE_URL, isTopFrame: true })).toBe('load');
    expect(mayLoad({ url: 'about:blank', isTopFrame: true })).toBe('load');
  });

  test('a frame of Google’s inside the map', () => {
    expect(mayLoad({ url: 'https://www.google.com/maps/embed/something', isTopFrame: false })).toBe('load');
    expect(mayLoad({ url: 'https://maps.googleapis.com/maps/api/x', isTopFrame: false })).toBe('load');
  });

  test('a link pressed on the map opens in the browser, and never takes the map’s place', () => {
    expect(mayLoad({ url: 'https://www.google.com/intl/en-GB_US/help/terms_maps.html', isTopFrame: true })).toBe('browser');
    expect(mayLoad({ url: 'https://maps.google.com/maps?ll=51.5,-0.1', isTopFrame: true })).toBe('browser');
    // On Android the web view does not say which frame is asking: it is treated as the page itself.
    expect(mayLoad({ url: 'https://www.google.com/maps' })).toBe('browser');
  });

  test('somewhere that only looks like Google is not Google', () => {
    for (const url of ['https://google.com.example.org/x', 'https://notgoogle.com/x', 'https://example.org/?https://www.google.com/', 'https://googleapis.com.evil.test']) {
      expect(mayLoad({ url, isTopFrame: false })).toBe('browser');
    }
  });

  test('anything that is not https goes nowhere at all', () => {
    for (const url of ['http://www.google.com/', 'javascript:alert(1)', 'file:///etc/passwd', 'tel:999', 'intent://scan/#Intent;end', 'data:text/html,<p>x', '']) {
      expect(mayLoad({ url, isTopFrame: true })).toBe('drop');
      expect(mayLoad({ url, isTopFrame: false })).toBe('drop');
    }
  });

  test('a page that only starts like ours is not ours', () => {
    expect(mayLoad({ url: `${PAGE_BASE_URL}../elsewhere`, isTopFrame: true })).toBe('browser');
    expect(mayLoad({ url: 'https://bucket-list.localhost.example.org/table-map/', isTopFrame: true })).toBe('browser');
  });
});

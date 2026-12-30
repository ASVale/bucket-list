import { decodeFromPage, decodeToPage, encode, LIMITS, type FromPage, type ToPage } from '../google/protocol';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="13"/></svg>';

const TO_PAGE: ToPage[] = [
  { t: 'pins', pins: [] },
  { t: 'pins', pins: [{ id: 'osteria-nonesuch', lat: 51.5236, lng: -0.1055, html: SVG, label: 'Osteria Nonesuch, Italian', z: 38476 }] },
  { t: 'select', id: 'osteria-nonesuch' },
  { t: 'select', id: null },
  { t: 'fly', lat: 51.5, lng: -0.12, zoom: 13.5 },
  { t: 'fit', south: 51.4, west: -0.3, north: 51.6, east: 0.05 },
  { t: 'pad', top: 96, bottom: 320, left: 0, right: 0 },
  { t: 'dropping', on: true },
  { t: 'suggest', q: 1, text: 'osteria' },
  { t: 'resolve', q: 2, placeId: 'ChIJfake' },
  { t: 'locate', q: 3, placeId: 'ChIJfake' },
  { t: 'cancel' },
];

const FROM_PAGE: FromPage[] = [
  { t: 'ready' },
  { t: 'failed', why: 'Google would not accept the key.' },
  { t: 'camera', lat: 51.5, lng: -0.12, zoom: 11.25 },
  { t: 'press', id: 'osteria-nonesuch' },
  { t: 'map', lat: 51.51, lng: -0.09 },
  { t: 'suggestions', q: 1, list: [{ placeId: 'ChIJfake', main: 'Somewhere', secondary: 'Clerkenwell, London' }] },
  { t: 'suggestions', q: 1, list: [] },
  { t: 'resolved', q: 2, placeId: 'ChIJfake', lat: 51.52, lng: -0.1 },
  { t: 'located', q: 3, lat: 51.52, lng: -0.1 },
  { t: 'error', q: 3, why: 'Google could not find that place.' },
];

describe('what the app says to the page', () => {
  test.each(TO_PAGE.map((message) => [message.t, message] as const))('%s goes there and back unchanged', (_, message) => {
    expect(decodeToPage(encode(message))).toEqual(message);
  });

  test('is one line of JSON', () => {
    for (const message of TO_PAGE) expect(encode(message)).not.toMatch(/[\n\r]/);
  });

  test('is not taken for something the page said, nor the other way round', () => {
    for (const message of TO_PAGE) expect(decodeFromPage(encode(message))).toBeNull();
    for (const message of FROM_PAGE) expect(decodeToPage(encode(message))).toBeNull();
  });

  test.each([
    ['a place off the earth', { t: 'fly', lat: 91, lng: 0, zoom: 10 }],
    ['a zoom that is not a number', { t: 'fly', lat: 51, lng: 0, zoom: 'close' }],
    ['a zoom out of range', { t: 'fly', lat: 51, lng: 0, zoom: 40 }],
    ['a box upside down', { t: 'fit', south: 52, west: 0, north: 51, east: 1 }],
    ['padding below nothing', { t: 'pad', top: -1, bottom: 0, left: 0, right: 0 }],
    ['padding missing a side', { t: 'pad', top: 0, bottom: 0, left: 0 }],
    ['dropping that is not yes or no', { t: 'dropping', on: 'yes' }],
    ['a search for nothing', { t: 'suggest', q: 1, text: '' }],
    ['a search with no number', { t: 'suggest', text: 'osteria' }],
    ['a search numbered in fractions', { t: 'suggest', q: 1.5, text: 'osteria' }],
    ['a search far too long', { t: 'suggest', q: 1, text: 'x'.repeat(LIMITS.text + 1) }],
    ['a place id that is not text', { t: 'resolve', q: 1, placeId: 7 }],
    ['a selection that is a number', { t: 'select', id: 4 }],
    ['pins that are not a list', { t: 'pins', pins: 'all of them' }],
    ['a pin with no drawing', { t: 'pins', pins: [{ id: 'a', lat: 51, lng: 0, html: '', label: '', z: 0 }] }],
    ['a pin with a drawing far too large', { t: 'pins', pins: [{ id: 'a', lat: 51, lng: 0, html: 'x'.repeat(LIMITS.html + 1), label: '', z: 0 }] }],
    ['a pin with no place', { t: 'pins', pins: [{ id: 'a', lat: null, lng: 0, html: SVG, label: '', z: 0 }] }],
    ['two pins with one id', { t: 'pins', pins: [1, 2].map(() => ({ id: 'a', lat: 51, lng: 0, html: SVG, label: '', z: 0 })) }],
    ['something unheard of', { t: 'reload' }],
    ['nothing naming itself', { lat: 51, lng: 0 }],
    ['a list', [1, 2, 3]],
  ])('refuses %s', (_, message) => {
    expect(decodeToPage(JSON.stringify(message))).toBeNull();
  });

  test('refuses more pins than there could be', () => {
    const pins = Array.from({ length: LIMITS.pins + 1 }, (_, at) => ({ id: `p${at}`, lat: 51, lng: 0, html: SVG, label: '', z: 0 }));
    expect(decodeToPage(JSON.stringify({ t: 'pins', pins }))).toBeNull();
  });
});

describe('what the page says to the app', () => {
  test.each(FROM_PAGE.map((message) => [message.t, message] as const))('%s goes there and back unchanged', (_, message) => {
    expect(decodeFromPage(encode(message))).toEqual(message);
  });

  test.each([
    ['not text', 42],
    ['nothing', ''],
    ['not JSON', '{t: ready'],
    ['null', 'null'],
    ['a camera at NaN', '{"t":"camera","lat":null,"lng":0,"zoom":10}'],
    ['a camera off the earth', JSON.stringify({ t: 'camera', lat: 51, lng: 181, zoom: 10 })],
    ['a press on nothing', JSON.stringify({ t: 'press', id: '' })],
    ['a press with an id far too long', JSON.stringify({ t: 'press', id: 'x'.repeat(LIMITS.id + 1) })],
    ['a reason far too long', JSON.stringify({ t: 'failed', why: 'x'.repeat(LIMITS.why + 1) })],
    ['a reason that is not text', JSON.stringify({ t: 'failed', why: { message: 'no' } })],
    ['too many suggestions', JSON.stringify({ t: 'suggestions', q: 1, list: Array(LIMITS.suggestions + 1).fill({ placeId: 'a', main: 'b', secondary: 'c' }) })],
    ['a suggestion with no id', JSON.stringify({ t: 'suggestions', q: 1, list: [{ main: 'b', secondary: 'c' }] })],
    ['an answer to no question', JSON.stringify({ t: 'resolved', placeId: 'a', lat: 51, lng: 0 })],
    ['an answer with no place', JSON.stringify({ t: 'resolved', q: 1, placeId: 'a', lat: 51 })],
    ['an answer numbered below nothing', JSON.stringify({ t: 'located', q: -1, lat: 51, lng: 0 })],
    ['something unheard of', JSON.stringify({ t: 'navigate', url: 'https://example.com' })],
  ])('refuses %s', (_, text) => {
    expect(decodeFromPage(text)).toBeNull();
  });

  test('drops anything extra a message carries', () => {
    expect(decodeFromPage(JSON.stringify({ t: 'map', lat: 51, lng: 0, key: 'AIzaFAKE', name: 'Somewhere' }))).toEqual({ t: 'map', lat: 51, lng: 0 });
    const kept = decodeFromPage(JSON.stringify({ t: 'suggestions', q: 1, list: [{ placeId: 'a', main: 'b', secondary: 'c', address: '1 High Street' }] }));
    expect(kept).toEqual({ t: 'suggestions', q: 1, list: [{ placeId: 'a', main: 'b', secondary: 'c' }] });
  });

  test('refuses a message too long to be one of ours', () => {
    expect(decodeFromPage(JSON.stringify({ t: 'ready', filler: 'x'.repeat(LIMITS.message) }))).toBeNull();
  });
});

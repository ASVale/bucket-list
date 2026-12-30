import { CONTAINER_ID, loaderUrl, PAGE_SCRIPT, pageHtml } from '../google/pageScript';
import { decodeFromPage, encode, type FromPage, type ToPage } from '../google/protocol';
import { pileSvg, pinSvg } from '../pinArt';

/**
 * The page script, run for real against a Google that is made of cardboard:
 * enough of `google.maps` to see what the script asks of it and what it says
 * back. No key, no network. What cannot be learnt this way (whether Google's
 * real map behaves as its documentation says) is listed in google/README.md.
 */
const FAKE_KEY = 'AIzaFAKE_FAKE_FAKE_FAKE_FAKE_FAKE_FAKE_x';

class FakeElement {
  style: Record<string, string> = {};
  attributes: Record<string, string> = {};
  children: FakeElement[] = [];
  innerHTML = '';
  src = '';
  alt = '';
  constructor(readonly tag: string) {}
  get firstChild(): FakeElement | null {
    return this.children[0] ?? null;
  }
  appendChild(child: FakeElement) {
    this.children.push(child);
    return child;
  }
  removeChild(child: FakeElement) {
    this.children = this.children.filter((one) => one !== child);
    return child;
  }
  setAttribute(name: string, value: string) {
    this.attributes[name] = value;
  }
}

type Listener = (event?: unknown) => void;

class FakeMap {
  listeners: Record<string, Listener> = {};
  centre: { lat: number; lng: number };
  zoom: number;
  calls: [string, ...unknown[]][] = [];
  constructor(
    readonly element: FakeElement,
    readonly options: Record<string, unknown>,
  ) {
    this.centre = options.center as { lat: number; lng: number };
    this.zoom = options.zoom as number;
  }
  addListener(name: string, listener: Listener) {
    this.listeners[name] = listener;
  }
  getCenter() {
    return { lat: () => this.centre.lat, lng: () => this.centre.lng };
  }
  getZoom() {
    return this.zoom;
  }
  getBounds() {
    return 'THE BOUNDS IN VIEW';
  }
  panTo(centre: { lat: number; lng: number }) {
    this.calls.push(['panTo', centre]);
    this.centre = centre;
  }
  moveCamera(camera: { center: { lat: number; lng: number }; zoom: number }) {
    this.calls.push(['moveCamera', camera]);
    this.centre = camera.center;
    this.zoom = camera.zoom;
  }
  fitBounds(...args: unknown[]) {
    this.calls.push(['fitBounds', ...args]);
  }
  setOptions(options: unknown) {
    this.calls.push(['setOptions', options]);
  }
}

interface MarkerOptions {
  map: FakeMap | null;
  position: { lat: number; lng: number };
  content: FakeElement;
  title: string;
  zIndex: number;
  gmpClickable: boolean;
}

function cardboardGoogle(options: { searchFails?: string; noPlace?: boolean } = {}) {
  const made = { maps: [] as FakeMap[], markers: [] as FakeMarker[], tokens: [] as object[], requests: [] as Record<string, unknown>[] };
  const fetched: { id?: string; fields: string[] }[] = [];
  const cleared: FakeMap[] = [];

  class FakeMarker implements MarkerOptions {
    map!: FakeMap | null;
    position!: { lat: number; lng: number };
    content!: FakeElement;
    title!: string;
    zIndex!: number;
    gmpClickable!: boolean;
    listeners: Record<string, Listener> = {};
    constructor(given: MarkerOptions) {
      Object.assign(this, given);
      made.markers.push(this);
    }
    addEventListener(name: string, listener: Listener) {
      this.listeners[name] = listener;
    }
  }
  class Token {
    constructor() {
      made.tokens.push(this);
    }
  }
  class Place {
    id?: string;
    location?: { lat(): number; lng(): number };
    displayName = 'A NAME THAT MUST NEVER BE READ';
    formattedAddress = 'AN ADDRESS THAT MUST NEVER BE READ';
    constructor(given: { id?: string }) {
      this.id = given.id;
    }
    async fetchFields({ fields }: { fields: string[] }) {
      fetched.push({ id: this.id, fields });
      if (!options.noPlace) this.location = { lat: () => 51.5237, lng: () => -0.1056 };
    }
  }
  const prediction = (placeId: string, main: string, secondary: string) => ({
    placeId,
    mainText: { text: main },
    secondaryText: { text: secondary },
    toPlace: () => new Place({ id: placeId }),
  });
  const places = {
    AutocompleteSessionToken: Token,
    Place,
    AutocompleteSuggestion: {
      fetchAutocompleteSuggestions: async (request: Record<string, unknown>) => {
        made.requests.push(request);
        if (options.searchFails) throw new Error(options.searchFails);
        return {
          suggestions: [
            { placePrediction: prediction('ChIJone', 'Osteria Somewhere', 'Clerkenwell, London') },
            { queryPrediction: { text: { text: 'not a place' } } },
            { placePrediction: prediction('ChIJtwo', 'Osteria Elsewhere', 'Soho, London') },
          ],
        };
      },
    },
  };
  const libraries: Record<string, unknown> = { maps: { Map: FakeMap }, marker: { AdvancedMarkerElement: FakeMarker }, places };
  const maps = {
    importLibrary: async (name: string) => {
      if (name === 'maps') {
        // Each map made is remembered, to be looked at.
        return {
          Map: class extends FakeMap {
            constructor(element: FakeElement, given: Record<string, unknown>) {
              super(element, given);
              made.maps.push(this);
            }
          },
        };
      }
      return libraries[name];
    },
    event: { clearInstanceListeners: (map: FakeMap) => cleared.push(map) },
  };
  return { maps, made, fetched, cleared };
}

interface PageWindow {
  google?: { maps: unknown };
  ReactNativeWebView?: { postMessage(text: string): void };
  __tableMapPost?: (text: string) => void;
  __tableMapConfig?: unknown;
  __tableMapLoaded?: () => void;
  __tableMapBoot?: () => void;
  gm_authFailure?: () => void;
  __tableMap?: { start(config: unknown): Promise<void>; handle(text: unknown): void; stop(): void; fail(why: string): void };
}

function openPage(options: Parameters<typeof cardboardGoogle>[0] & { webView?: boolean; noGoogle?: boolean } = {}) {
  const google = cardboardGoogle(options);
  const said: string[] = [];
  const container = new FakeElement('div');
  const window: PageWindow = options.noGoogle ? {} : { google: { maps: google.maps } };
  if (options.webView) window.ReactNativeWebView = { postMessage: (text) => said.push(text) };
  else window.__tableMapPost = (text) => said.push(text);
  const document = {
    createElement: (tag: string) => new FakeElement(tag),
    getElementById: (id: string) => (id === CONTAINER_ID ? container : null),
  };
  // The script names `window` and `document` and nothing else of the page's, so it can be handed these.
  new Function('window', 'document', PAGE_SCRIPT)(window, document);
  const page = window.__tableMap!;
  const settle = async () => {
    for (let turn = 0; turn < 12; turn++) await Promise.resolve();
  };
  return {
    window,
    container,
    google,
    page,
    settle,
    start: async () => {
      await page.start({ mapId: 'DEMO_MAP_ID', lat: 51.507, lng: -0.128, zoom: 11, containerId: CONTAINER_ID });
      await settle();
    },
    send: (message: ToPage) => page.handle(encode(message)),
    /** Everything the page has said, each checked to be something the app would accept. */
    heard: (): FromPage[] =>
      said.map((text) => {
        const message = decodeFromPage(text);
        if (!message) throw new Error(`The page said something the app would refuse: ${text}`);
        return message;
      }),
    raw: () => said.join('\n'),
    map: () => google.made.maps[google.made.maps.length - 1],
    markers: () => google.made.markers.filter((marker) => marker.map !== null),
  };
}

const pin = (id: string, lat: number, lng: number, more: Partial<{ html: string; label: string; z: number }> = {}) => ({
  id,
  lat,
  lng,
  html: pinSvg({ done: false }),
  label: id,
  z: 1,
  ...more,
});

describe('starting', () => {
  test('builds the map and says it is ready', async () => {
    const page = openPage();
    await page.start();
    expect(page.heard()).toEqual([{ t: 'ready' }]);
    expect(page.map().element).toBe(page.container);
    expect(page.map().options).toMatchObject({
      center: { lat: 51.507, lng: -0.128 },
      zoom: 11,
      mapId: 'DEMO_MAP_ID',
      gestureHandling: 'greedy',
      clickableIcons: false,
      disableDefaultUI: true,
    });
  });

  test('says so through the web view when it is in one', async () => {
    const page = openPage({ webView: true });
    await page.start();
    expect(page.heard()).toEqual([{ t: 'ready' }]);
  });

  test('says it failed when Google never arrived', async () => {
    const page = openPage({ noGoogle: true });
    await page.start();
    expect(page.heard()).toEqual([{ t: 'failed', why: 'Google\'s map did not load.' }]);
  });

  test('says it failed when Google will not accept the key', async () => {
    const page = openPage();
    await page.start();
    page.window.gm_authFailure!();
    expect(page.heard().at(-1)).toMatchObject({ t: 'failed' });
    expect(page.google.cleared).toHaveLength(1);
  });

  test('keeps what it is told before it is ready, and does it then', async () => {
    const page = openPage();
    page.send({ t: 'pins', pins: [pin('a', 51.5, -0.1)] });
    expect(page.markers()).toHaveLength(0);
    await page.start();
    expect(page.markers().map((marker) => marker.title)).toEqual(['a']);
  });

  test('Google\'s loader starts the map from the settings the page was given', async () => {
    const page = openPage();
    page.window.__tableMapConfig = { mapId: 'DEMO_MAP_ID', lat: 51.5, lng: -0.1, zoom: 12, containerId: CONTAINER_ID };
    const loaded = jest.fn();
    page.window.__tableMapLoaded = loaded;
    page.window.__tableMapBoot!();
    await page.settle();
    expect(loaded).toHaveBeenCalledTimes(1);
    expect(page.heard()).toEqual([{ t: 'ready' }]);
    expect(page.map().options.zoom).toBe(12);
  });
});

describe('pins', () => {
  test('are made, changed and taken away by id', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'pins', pins: [pin('a', 51.5, -0.1), pin('b', 51.52, -0.08)] });
    expect(page.markers().map((marker) => marker.title)).toEqual(['a', 'b']);
    const [a] = page.markers();
    expect(a.position).toEqual({ lat: 51.5, lng: -0.1 });
    expect(a.content.innerHTML).toBe(pinSvg({ done: false }));
    expect(a.content.attributes['aria-label']).toBe('a');
    expect(a.gmpClickable).toBe(true);

    // The same pin with a new look and a new place is the same marker; one left out is taken off the map.
    page.send({ t: 'pins', pins: [pin('a', 51.51, -0.11, { html: pinSvg({ done: true }), label: 'a, been' })] });
    expect(page.google.made.markers).toHaveLength(2);
    expect(page.markers()).toEqual([a]);
    expect(a.position).toEqual({ lat: 51.51, lng: -0.11 });
    expect(a.content.innerHTML).toBe(pinSvg({ done: true }));
    expect(a.title).toBe('a, been');

    page.send({ t: 'pins', pins: [] });
    expect(page.markers()).toHaveLength(0);
  });

  test('draw piles as well as places', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'pins', pins: [pin('pile:a+3', 51.5, -0.1, { html: pileSvg(3) })] });
    expect(page.markers()[0].content.innerHTML).toBe(pileSvg(3));
  });

  test.each([
    ['a script', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    ['a handler', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><circle r="1"/></svg>'],
    ['a link out', '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.com/x.png"/></svg>'],
    ['a page inside', '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><iframe src="x"></iframe></foreignObject></svg>'],
    ['something that is not a drawing', '<img src=x onerror=alert(1)>'],
  ])('show %s as a picture, which can run nothing', async (_, html) => {
    const page = openPage();
    await page.start();
    page.send({ t: 'pins', pins: [pin('a', 51.5, -0.1, { html })] });
    const [marker] = page.markers();
    expect(marker.content.innerHTML).toBe('');
    expect(marker.content.children).toHaveLength(1);
    expect(marker.content.children[0].tag).toBe('img');
    expect(marker.content.children[0].src).toMatch(/^data:image\/svg\+xml;charset=utf-8,/);
  });

  test('a pressed pin, a pressed map and a map come to rest are each reported', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'pins', pins: [pin('a', 51.5, -0.1)] });
    page.markers()[0].listeners['gmp-click']();
    page.map().listeners.click({ latLng: { lat: () => 51.49, lng: () => -0.07 } });
    page.map().listeners.idle();
    expect(page.heard().slice(1)).toEqual([
      { t: 'press', id: 'a' },
      { t: 'map', lat: 51.49, lng: -0.07 },
      { t: 'camera', lat: 51.507, lng: -0.128, zoom: 11 },
    ]);
  });

  test('the chosen one lies on top', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'pins', pins: [pin('a', 51.5, -0.1, { z: 5 }), pin('b', 51.5, -0.1, { z: 9 })] });
    page.send({ t: 'select', id: 'a' });
    const [a, b] = page.markers();
    expect(a.zIndex).toBeGreaterThan(b.zIndex);
    page.send({ t: 'select', id: null });
    expect(a.zIndex).toBe(5);
  });
});

describe('moving', () => {
  test('pans when the zoom is the same and jumps when it is not', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'fly', lat: 51.52, lng: -0.1, zoom: 11 });
    page.send({ t: 'fly', lat: 51.52, lng: -0.1, zoom: 14 });
    expect(page.map().calls).toEqual([
      ['panTo', { lat: 51.52, lng: -0.1 }],
      ['moveCamera', { center: { lat: 51.52, lng: -0.1 }, zoom: 14 }],
    ]);
  });

  test('fits a box clear of whatever lies over the map', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'pad', top: 100, bottom: 300, left: 0, right: 0 });
    page.send({ t: 'fit', south: 51.4, west: -0.2, north: 51.6, east: 0 });
    expect(page.map().calls).toEqual([
      ['fitBounds', { south: 51.4, west: -0.2, north: 51.6, east: 0 }, { top: 148, bottom: 348, left: 48, right: 48 }],
    ]);
  });

  test('shows a cross for a cursor while a place is being chosen', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'dropping', on: true });
    page.send({ t: 'dropping', on: false });
    expect(page.map().calls).toEqual([
      ['setOptions', { draggableCursor: 'crosshair' }],
      ['setOptions', { draggableCursor: '' }],
    ]);
  });
});

describe('search by name', () => {
  test('one session of typing uses one token, biased to what is in view', async () => {
    const page = openPage();
    await page.start();
    for (const [q, text] of [[1, 'os'], [2, 'oste'], [3, 'osteria']] as const) page.send({ t: 'suggest', q, text });
    await page.settle();
    const { requests, tokens } = page.google.made;
    expect(requests.map((request) => request.input)).toEqual(['os', 'oste', 'osteria']);
    expect(tokens).toHaveLength(1);
    expect(requests.every((request) => request.sessionToken === tokens[0])).toBe(true);
    expect(requests.every((request) => request.locationBias === 'THE BOUNDS IN VIEW')).toBe(true);
    expect(page.heard().at(-1)).toEqual({
      t: 'suggestions',
      q: 3,
      list: [
        { placeId: 'ChIJone', main: 'Osteria Somewhere', secondary: 'Clerkenwell, London' },
        { placeId: 'ChIJtwo', main: 'Osteria Elsewhere', secondary: 'Soho, London' },
      ],
    });
  });

  test('choosing one asks for its id and where it is, and nothing else', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'suggest', q: 1, text: 'osteria' });
    await page.settle();
    page.send({ t: 'resolve', q: 2, placeId: 'ChIJtwo' });
    await page.settle();
    expect(page.google.fetched).toEqual([{ id: 'ChIJtwo', fields: ['id', 'location'] }]);
    expect(page.heard().at(-1)).toEqual({ t: 'resolved', q: 2, placeId: 'ChIJtwo', lat: 51.5237, lng: -0.1056 });
    expect(page.raw()).not.toMatch(/MUST NEVER BE READ/);
  });

  test('the next search after a choice, or after giving up, starts a new token', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'suggest', q: 1, text: 'osteria' });
    await page.settle();
    page.send({ t: 'resolve', q: 2, placeId: 'ChIJone' });
    await page.settle();
    page.send({ t: 'suggest', q: 3, text: 'noodles' });
    await page.settle();
    expect(page.google.made.tokens).toHaveLength(2);
    page.send({ t: 'cancel' });
    page.send({ t: 'suggest', q: 4, text: 'tapas' });
    await page.settle();
    expect(page.google.made.tokens).toHaveLength(3);
    expect(page.google.made.requests.map((request) => page.google.made.tokens.indexOf(request.sessionToken as object))).toEqual([0, 1, 2]);
  });

  test('a suggestion that was never made cannot be chosen', async () => {
    const page = openPage();
    await page.start();
    for (const placeId of ['ChIJnever', 'constructor', '__proto__']) page.send({ t: 'resolve', q: 5, placeId });
    await page.settle();
    expect(page.heard().slice(1)).toEqual(Array(3).fill({ t: 'error', q: 5, why: 'That suggestion has gone. Search again.' }));
    expect(page.google.fetched).toEqual([]);
  });

  test('a place kept by id is found again by asking only where it is', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'locate', q: 7, placeId: 'ChIJkept' });
    await page.settle();
    expect(page.google.fetched).toEqual([{ id: 'ChIJkept', fields: ['location'] }]);
    expect(page.heard().at(-1)).toEqual({ t: 'located', q: 7, lat: 51.5237, lng: -0.1056 });
    expect(page.google.made.tokens).toHaveLength(0);
  });

  test('says so when Google does not say where a place is', async () => {
    const page = openPage({ noPlace: true });
    await page.start();
    page.send({ t: 'locate', q: 8, placeId: 'ChIJkept' });
    await page.settle();
    expect(page.heard().at(-1)).toEqual({ t: 'error', q: 8, why: 'Google did not say where that is.' });
  });

  test('a failure is reported in a few words, and never with the key in them', async () => {
    const page = openPage({
      searchFails: `REQUEST_DENIED for https://maps.googleapis.com/maps/api/js?key=${FAKE_KEY}&v=weekly\n\n(${FAKE_KEY}) ${'and so on '.repeat(60)}`,
    });
    await page.start();
    page.send({ t: 'suggest', q: 9, text: 'osteria' });
    await page.settle();
    const last = page.heard().at(-1);
    expect(last).toMatchObject({ t: 'error', q: 9 });
    const why = (last as { why: string }).why;
    expect(why).toContain('REQUEST_DENIED');
    expect(why).not.toContain(FAKE_KEY);
    expect(why).not.toContain('AIza');
    expect(why).not.toMatch(/\n/);
    expect(why.length).toBeLessThanOrEqual(200);
  });
});

describe('what it is told', () => {
  test('nonsense is ignored without a word', async () => {
    const page = openPage();
    await page.start();
    for (const text of ['', 'not json', 'null', '[]', '{"t":7}', '{"t":"pins","pins":"all"}', '{"t":"fly","lat":"north"}', '{"t":"launch"}', 42, undefined]) {
      expect(() => page.page.handle(text)).not.toThrow();
    }
    expect(page.heard()).toEqual([{ t: 'ready' }]);
    expect(page.markers()).toHaveLength(0);
    expect(page.map().calls).toEqual([]);
  });

  test('stopping takes every marker off and forgets the search', async () => {
    const page = openPage();
    await page.start();
    page.send({ t: 'pins', pins: [pin('a', 51.5, -0.1), pin('b', 51.52, -0.08)] });
    page.page.stop();
    expect(page.markers()).toHaveLength(0);
    expect(page.google.cleared).toHaveLength(1);
    // Started again, it is a new map with nothing on it.
    await page.start();
    expect(page.google.made.maps).toHaveLength(2);
    expect(page.heard().filter((message) => message.t === 'ready')).toHaveLength(2);
  });
});

describe('the page a web view is given', () => {
  const config = { apiKey: FAKE_KEY, mapId: 'DEMO_MAP_ID', lat: 51.507, lng: -0.128, zoom: 11 };

  test('has the key in it exactly once, in the address of Google\'s loader', () => {
    const html = pageHtml(config, { nonce: 'abc123' });
    expect(html.split(FAKE_KEY)).toHaveLength(2);
    expect(html).toContain(JSON.stringify(loaderUrl(FAKE_KEY)));
    expect(loaderUrl(FAKE_KEY)).toBe(`https://maps.googleapis.com/maps/api/js?key=${FAKE_KEY}&v=weekly&loading=async&callback=__tableMapBoot`);
  });

  test('gives the script its settings without the key', () => {
    const html = pageHtml(config, { nonce: 'abc123' });
    const settings = /window\.__tableMapConfig = (\{.*\});/.exec(html)![1];
    expect(JSON.parse(settings)).toEqual({ mapId: 'DEMO_MAP_ID', lat: 51.507, lng: -0.128, zoom: 11, containerId: CONTAINER_ID });
    expect(html).toContain(`<div id="${CONTAINER_ID}"></div>`);
  });

  test('a key made to break out of the page cannot', () => {
    const hostile = 'AIza"</script><script>alert(1)</script>&callback=evil#';
    const html = pageHtml({ ...config, apiKey: hostile }, { nonce: 'abc123' });
    expect(html).not.toContain(hostile);
    expect(html).not.toContain('<script>alert(1)');
    expect(html).not.toContain('callback=evil');
    expect(html.match(/<script/g)).toHaveLength(2);
    expect(html).toContain(encodeURIComponent(hostile));
  });

  test('settings made to break out of the page cannot either', () => {
    const html = pageHtml({ ...config, mapId: '</script><script>alert(2)</script>' }, { nonce: 'abc123' });
    expect(html).not.toContain('<script>alert(2)');
    expect(html.match(/<script/g)).toHaveLength(2);
  });

  test('says what the page may fetch and run, unless told to leave that out', () => {
    const html = pageHtml(config, { nonce: 'abc123' });
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("script-src 'nonce-abc123'");
    expect(html.match(/<script nonce="abc123">/g)).toHaveLength(2);
    expect(pageHtml(config, { noPolicy: true })).not.toContain('Content-Security-Policy');
  });

  test('makes up a different nonce each time when given none', () => {
    const nonce = (html: string) => /<script nonce="([a-z0-9]+)">/.exec(html)![1];
    expect(nonce(pageHtml(config))).not.toBe(nonce(pageHtml(config)));
  });

  test('the script itself has nothing in it that would end its own tag, and no key', () => {
    expect(PAGE_SCRIPT).not.toMatch(/<\/script/i);
    expect(PAGE_SCRIPT).not.toContain('<!--');
    expect(PAGE_SCRIPT).not.toContain('`');
    expect(PAGE_SCRIPT).not.toMatch(/AIza[A-Za-z0-9_-]{10}/);
    // It never looks at the page's address or at anything it is not handed.
    expect(PAGE_SCRIPT).not.toMatch(/location\.href|document\.cookie|localStorage|console\./);
  });

  test('never asks Google for a name or an address', () => {
    expect(PAGE_SCRIPT).not.toMatch(/displayName|formattedAddress|adrFormatAddress|addressComponents/);
    expect(PAGE_SCRIPT.match(/fetchFields\(\{ fields: \[[^\]]*\] \}\)/g)).toEqual([
      "fetchFields({ fields: ['id', 'location'] })",
      "fetchFields({ fields: ['location'] })",
    ]);
  });
});

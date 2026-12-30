import type { ItemView } from '@/core';

import { gather, inseparable, plateSize, reachAt } from '../cluster';
import { marksFor, markOf } from '../cuisine';
import { MAT } from '../drawn/london';
import { openOn, worth } from '../opening';
import { fitLabels } from '../drawn/sheet';
import { fileName, tally, toCsv, toKml, type ExportPlace } from '../exportFiles';
import { applyFilters, describe as inWords, NO_FILTERS, optionsFor, prune, toggle, type Filters } from '../filter';
import { centredOn, fit, inBox, seenCentre, toScreen } from '../geo';
import { appleLink, googleLink, isKnownLink, isMapLink, LEGAL } from '../links';
import { missingWords, pinsOf, placedOn, serialOf, whyNot } from '../model';
import { pinSvg, pileSvg } from '../pinArt';
import { googleFacts, isStale, showingOn, tidyTag, whereaboutsOf, withTag, withoutTag, MOST_TAGS, type Whereabouts } from '../places';

/**
 * The rules of the form that need no screen: what the filters let through, what
 * may be shown on which map, what may leave in a file, and where links go.
 */
const TODAY = new Date(2026, 11, 30);

function place(id: string, more: Partial<ItemView> = {}): ItemView {
  return { id, title: id, status: 'todo', ...more } as ItemView;
}

const LIST: ItemView[] = [
  place('osteria', { group: 'Italian', subtitle: 'Soho', tags: ['date night'], facts: { price: '£££' }, lat: 51.513, lng: -0.134 }),
  place('nonna', { group: 'Italian', subtitle: 'Walthamstow', tags: ['takes a crowd'], facts: { price: '£' }, lat: 51.585, lng: -0.021 }),
  place('cardamom', { group: 'Indian', subtitle: 'Whitechapel', tags: ['takes a crowd', 'open late'], facts: { price: '££' }, lat: 51.517, lng: -0.065 }),
  place('noodles', { group: 'Chinese', subtitle: 'Soho', status: 'done' }),
];

describe('filters', () => {
  const only = (filters: Partial<Filters>) => applyFilters(LIST, { ...NO_FILTERS, ...filters }).map(({ id }) => id);

  test('with nothing chosen, everything shows', () => {
    expect(applyFilters(LIST, NO_FILTERS)).toHaveLength(4);
  });

  test('two of one kind widen, and two kinds narrow', () => {
    expect(only({ cuisines: ['Italian', 'Indian'] })).toEqual(['osteria', 'nonna', 'cardamom']);
    expect(only({ cuisines: ['Italian', 'Indian'], tags: ['takes a crowd'] })).toEqual(['nonna', 'cardamom']);
    expect(only({ cuisines: ['Italian'], tags: ['takes a crowd'], prices: ['£'] })).toEqual(['nonna']);
    expect(only({ areas: ['soho'], cuisines: ['ITALIAN'] })).toEqual(['osteria']);
  });

  test('a place with no price or tags is simply not among them', () => {
    expect(only({ prices: ['££'] })).toEqual(['cardamom']);
    expect(only({ tags: ['open late'] })).toEqual(['cardamom']);
  });

  test('choosing twice lets go', () => {
    const once = toggle(NO_FILTERS, 'tags', 'open late');
    expect(once.tags).toEqual(['open late']);
    expect(toggle(once, 'tags', 'Open Late').tags).toEqual([]);
  });

  test('counts say what choosing would show, given the other headings', () => {
    const options = optionsFor(LIST, { ...NO_FILTERS, tags: ['takes a crowd'] }, 'cuisines');
    expect(options.map(({ value, count }) => [value, count])).toEqual([['Chinese', 0], ['Indian', 1], ['Italian', 1]]);
    expect(optionsFor(LIST, NO_FILTERS, 'prices').map(({ value }) => value)).toEqual(['£', '££', '£££']);
    expect(optionsFor(LIST, NO_FILTERS, 'tags')[0]).toEqual({ value: 'takes a crowd', count: 2, chosen: false });
  });

  test('a filter for something no longer on the list is dropped', () => {
    const filters = { ...NO_FILTERS, tags: ['open late', 'gone'] };
    expect(prune(filters, LIST).tags).toEqual(['open late']);
    expect(prune(NO_FILTERS, LIST)).toBe(NO_FILTERS);
  });

  test('says what is chosen in a line', () => {
    expect(inWords({ areas: ['Soho'], cuisines: ['Italian', 'Indian'], prices: [], tags: ['open late'] })).toBe('Italian or Indian, in Soho, tagged open late');
  });
});

describe('where a place may be shown', () => {
  const pin: Whereabouts = { lat: 51.5, lng: -0.1, by: 'pin' };
  const found = (locatedOn?: string): Whereabouts => ({ lat: 51.5, lng: -0.1, by: 'google', placeId: 'abc', ...(locatedOn ? { locatedOn } : {}) });

  test('a position of the person’s own shows on every map', () => {
    for (const provider of ['drawn', 'google', 'apple'] as const) expect(showingOn(provider, pin, TODAY).shown).toBe(true);
  });

  test('a place Google found shows only on Google’s map', () => {
    expect(showingOn('drawn', found('2026-12-20'), TODAY)).toEqual({ shown: false, why: 'google-only' });
    expect(showingOn('apple', found('2026-12-20'), TODAY)).toEqual({ shown: false, why: 'google-only' });
    expect(showingOn('google', found('2026-12-20'), TODAY).shown).toBe(true);
  });

  test('and only for thirty days from when it was fetched', () => {
    expect(isStale(found('2026-11-30'), TODAY)).toBe(false);
    expect(isStale(found('2026-11-29'), TODAY)).toBe(true);
    expect(isStale(found(), TODAY)).toBe(true);
    expect(isStale(found('2027-01-05'), TODAY)).toBe(true);
    expect(isStale(pin, TODAY)).toBe(false);
    expect(showingOn('google', found('2026-10-01'), TODAY)).toEqual({ shown: false, why: 'stale' });
  });

  test('nothing with no position, or an impossible one, is anywhere', () => {
    expect(whereaboutsOf({})).toBeNull();
    expect(whereaboutsOf({ lat: 95, lng: 0 })).toBeNull();
    expect(showingOn('drawn', null, TODAY)).toEqual({ shown: false, why: 'nowhere' });
  });

  test('what is kept of a place found by search is its id and the day', () => {
    expect(googleFacts('abc', TODAY)).toEqual({ placedBy: 'google', placeId: 'abc', locatedOn: '2026-12-30' });
    expect(whereaboutsOf({ lat: 51.5, lng: -0.1, facts: googleFacts('abc', TODAY) })).toEqual({ lat: 51.5, lng: -0.1, by: 'google', placeId: 'abc', locatedOn: '2026-12-30' });
    // An id without the mark that Google found it is not trusted as one.
    expect(whereaboutsOf({ lat: 51.5, lng: -0.1, facts: { placeId: 'abc' } })?.by).toBe('list');
  });

  test('the form’s own tally of what is missing from a map', () => {
    const items = [
      LIST[0],
      place('found', { lat: 51.5, lng: -0.1, facts: googleFacts('abc', TODAY) }),
      place('paris', { lat: 48.85, lng: 2.35 }),
      LIST[3],
    ];
    const placed = new Map(items.map((item) => [item.id, placedOn('drawn', item, TODAY)]));
    expect(items.map((item) => whyNot(placed.get(item.id)!))).toEqual([null, 'google-only', 'off-mat', 'nowhere']);
    const { pins, tally: missing } = pinsOf(items, placed, 'osteria');
    expect(pins).toEqual([{ id: 'osteria', lat: 51.513, lng: -0.134, title: 'osteria', cuisine: 'Italian', done: false, next: true }]);
    expect(missing).toEqual({ onMap: 1, nowhere: 1, googleOnly: 1, stale: 0, offMat: 1 });
    expect(missingWords(missing, 'places')).toContain('1 with no place yet');
    expect(missingWords({ onMap: 3, nowhere: 0, googleOnly: 0, stale: 0, offMat: 0 }, 'places')).toBe('');
    // On Google's own map both of the others are shown.
    expect(whyNot(placedOn('google', items[1], TODAY))).toBeNull();
    expect(whyNot(placedOn('google', items[2], TODAY))).toBeNull();
  });
});

describe('tags', () => {
  test('are tidied, never doubled, and stop at twelve', () => {
    expect(tidyTag('  date   night ')).toBe('date night');
    expect(withTag(['date night'], 'Date Night')).toEqual(['date night']);
    expect(withTag(['a'], ' b ')).toEqual(['a', 'b']);
    expect(withTag(['a'], '   ')).toEqual(['a']);
    const full = Array.from({ length: MOST_TAGS }, (_, at) => `t${at}`);
    expect(withTag(full, 'one more')).toHaveLength(MOST_TAGS);
    expect(withoutTag(['a', 'b'], 'a')).toEqual(['b']);
    expect(tidyTag('x'.repeat(80)).length).toBeLessThanOrEqual(30);
  });
});

describe('links to the two street maps', () => {
  const own: Whereabouts = { lat: 51.5243, lng: -0.1071, by: 'pin' };
  const found: Whereabouts = { lat: 51.5, lng: -0.1, by: 'google', placeId: 'ChIJ_abc', locatedOn: '2026-12-01' };

  test('a place of the person’s own is searched for by name and area on Google, and shown at its pin on Apple', () => {
    expect(googleLink({ title: 'Osteria Nonesuch', area: 'Clerkenwell', where: own })).toBe(
      'https://www.google.com/maps/search/?api=1&query=Osteria%20Nonesuch%2C%20Clerkenwell',
    );
    expect(appleLink({ title: 'Osteria Nonesuch', area: 'Clerkenwell', where: own })).toBe(
      'https://maps.apple.com/place?coordinate=51.5243,-0.1071&name=Osteria%20Nonesuch',
    );
  });

  test('a place Google found goes by its id, and its position is never handed to Apple', () => {
    expect(googleLink({ title: 'Chez & Co', where: found })).toBe('https://www.google.com/maps/search/?api=1&query=Chez%20%26%20Co&query_place_id=ChIJ_abc');
    const apple = appleLink({ title: 'Chez & Co', area: 'Soho', where: found });
    expect(apple).toBe('https://maps.apple.com/search?query=Chez%20%26%20Co%2C%20Soho');
    expect(apple).not.toContain('51.5');
  });

  test('only those two hosts, and the pages named in the notice, are ever opened', () => {
    expect(isMapLink(googleLink({ title: 'A', where: null }))).toBe(true);
    expect(isMapLink(appleLink({ title: 'A', where: null }))).toBe(true);
    expect(isMapLink('https://www.google.com.evil.example/maps/')).toBe(false);
    expect(isMapLink('javascript:alert(1)')).toBe(false);
    expect(isKnownLink(LEGAL.googleTerms)).toBe(true);
    expect(isKnownLink(`${LEGAL.googleTerms}?x=1`)).toBe(false);
  });
});

describe('the files to take away', () => {
  const words = { title: 'Places <to> eat', todo: 'to try', done: 'eaten at', group: 'Cuisine' };
  const places: ExportPlace[] = [
    { title: 'Fish & <Chips>', area: 'Soho', cuisine: 'British', price: '£', tags: ['cheap, cheerful'], done: false, where: { lat: 51.513, lng: -0.134, by: 'pin' } },
    { title: 'Found "by" Google', tags: [], done: true, score: '8.5', date: '20 Jun 2026', note: 'Line one\nline two', where: { lat: 51.5, lng: -0.1, by: 'google', placeId: 'ChIJ_abc' } },
    { title: '=SUM(A1)', tags: [], done: false, where: null },
  ];

  test('are counted before they are made', () => {
    expect(tally(places)).toEqual({ total: 3, placed: 1, byLink: 1, nowhere: 1 });
  });

  test('the KML holds the person’s own words, escaped, in two folders', () => {
    const kml = toKml(places, words);
    expect(kml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">')).toBe(true);
    expect(kml).toContain('<name>Places &lt;to&gt; eat</name>');
    expect(kml).toContain('<name>Fish &amp; &lt;Chips&gt;</name>');
    expect(kml).toContain('<coordinates>-0.134,51.513,0</coordinates>');
    expect(kml.match(/<Folder>/g)).toHaveLength(2);
    expect(kml.indexOf('<name>to try</name>')).toBeLessThan(kml.indexOf('<name>eaten at</name>'));
    expect(kml).toContain('eaten at · 20 Jun 2026 · 8.5 out of 10');
  });

  test('a place Google found leaves with a link and never with its coordinates', () => {
    const kml = toKml([places[1]], words);
    expect(kml).not.toContain('<Point>');
    expect(kml).not.toContain('51.5');
    expect(kml).toContain('query_place_id=ChIJ_abc');
    const row = toCsv([places[1]], words).split('\r\n')[1];
    expect(row).not.toContain('51.5');
    expect(row).toContain('query_place_id=ChIJ_abc');
  });

  test('the CSV opens in a spreadsheet without being run by it', () => {
    const csv = toCsv(places, words);
    const [head, first, , third] = csv.split('\r\n');
    expect(head).toBe('\ufeffName,Status,Cuisine,Area,Price,Tags,Score,Date,Note,Latitude,Longitude,Google Maps link');
    expect(first.startsWith('Fish & <Chips>,to try,British,Soho,£,"cheap, cheerful",,,,51.513,-0.134,https://')).toBe(true);
    expect(third.startsWith('=')).toBe(false);
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  test('is named after the list', () => {
    expect(fileName('Places to eat', 'kml')).toBe('places-to-eat.kml');
    expect(fileName('Café Déjà', 'csv')).toBe('cafe-deja.csv');
    expect(fileName('???', 'csv')).toBe('places.csv');
  });
});

describe('what a plate says', () => {
  test('every cuisine has letters of its own, the same whatever else is on the list', () => {
    const all = marksFor(['Italian', 'Indian', 'Indonesian', 'Irish', 'italian']);
    const letters = [...all.values()].map((mark) => mark.letters.toLowerCase());
    expect(new Set(letters).size).toBe(4);
    expect(markOf(all, 'ITALIAN')).toBe(markOf(all, 'Italian'));
    expect(markOf(all, undefined)).toBeUndefined();
    expect(markOf(marksFor(['Italian']), 'Italian')?.rim).toBe(markOf(all, 'Italian')?.rim);
  });

  test('done and still to do are drawn differently, not only coloured differently', () => {
    const mark = markOf(marksFor(['Thai']), 'Thai');
    const [todo, done] = [pinSvg({ mark, done: false }), pinSvg({ mark, done: true })];
    expect(todo).not.toBe(done);
    expect(done).toContain('rotate(');
    expect(todo).not.toContain('rotate(');
    expect(pileSvg(120)).toContain('99+');
    // A cuisine's name cannot break out of the drawing.
    expect(pinSvg({ mark: { name: 'x', letters: '<b', rim: 'band', colour: '#000' }, done: false })).toContain('&lt;b');
  });

  test('a card’s number is always the same for the same place', () => {
    expect(serialOf('osteria')).toBe(serialOf('osteria'));
    expect(serialOf('osteria')).toMatch(/^No\. \d{4}$/);
  });
});

describe('the map’s arithmetic', () => {
  const size = { width: 393, height: 852 };

  test('places too close to tell apart are gathered, and come apart closer in', () => {
    const near = [{ id: 'a', lat: 51.513, lng: -0.134 }, { id: 'b', lat: 51.5135, lng: -0.1335 }, { id: 'c', lat: 51.585, lng: -0.021 }];
    expect(gather(near, 10.5).map(({ ids }) => ids.length).sort()).toEqual([1, 2]);
    expect(gather(near, 17)).toHaveLength(3);
    expect(inseparable([{ lat: 51.5, lng: -0.1 }, { lat: 51.5, lng: -0.1 }])).toBe(true);
    expect(inseparable(near)).toBe(false);
  });

  test('fitting some places puts every one of them in the part left clear', () => {
    const covered = { top: 99, bottom: 307, left: 0, right: 0 };
    const camera = fit(LIST.filter((item) => item.lat !== undefined) as { lat: number; lng: number }[], size, { covered, margin: 30 })!;
    for (const item of LIST.slice(0, 3)) {
      const at = toScreen({ lat: item.lat!, lng: item.lng! }, camera, size);
      expect(at.x).toBeGreaterThanOrEqual(29);
      expect(at.x).toBeLessThanOrEqual(size.width - 29);
      expect(at.y).toBeGreaterThanOrEqual(covered.top + 29);
      expect(at.y).toBeLessThanOrEqual(size.height - covered.bottom - 29);
    }
    expect(fit([], size)).toBeNull();
  });

  test('"the middle" is the middle of what can be seen', () => {
    const covered = { top: 100, bottom: 400, left: 0, right: 0 };
    const spot = { lat: 51.52, lng: -0.09 };
    const camera = centredOn(spot, 13, size, covered);
    const back = seenCentre(camera, size, covered);
    expect(back.lat).toBeCloseTo(spot.lat, 6);
    expect(back.lng).toBeCloseTo(spot.lng, 6);
    expect(toScreen(spot, camera, size).y).toBeCloseTo(100 + (852 - 500) / 2, 3);
  });

  test('the mat holds London and not Paris', () => {
    expect(inBox(MAT, { lat: 51.5074, lng: -0.1246 })).toBe(true);
    expect(inBox(MAT, { lat: 48.85, lng: 2.35 })).toBe(false);
  });

  test('no name is lettered under a plate: it moves aside or is left out', () => {
    const name = { x: 100, y: 100, half: 30, height: 14 };
    const plate = { x: 100, y: 100, half: 19, height: 34 };
    const [moved] = fitLabels([name], 3, [plate]);
    expect(Math.abs(moved.y - 100)).toBeGreaterThanOrEqual(24);
    // Boxed in above and below as well, it goes.
    expect(fitLabels([name], 3, [plate, { ...plate, y: 126 }, { ...plate, y: 74 }])).toEqual([]);
    expect(fitLabels([name, { ...name }], 3)).toHaveLength(1);
  });
});

// ── Where the map opens ─────────────────────────────────────────────────────
describe('the opening view', () => {
  const room = { width: 393, height: 852 };
  const over = { top: 99, bottom: 307, left: 0, right: 58 };
  const soho = Array.from({ length: 9 }, (_, index) => ({ id: `soho-${index}`, lat: 51.513 + (index % 3) * 0.006, lng: -0.135 + Math.floor(index / 3) * 0.011 }));
  const far = [
    { id: 'southall', lat: 51.5102, lng: -0.3742 },
    { id: 'kingston', lat: 51.4123, lng: -0.3007 },
    { id: 'walthamstow', lat: 51.5846, lng: -0.0213 },
  ];

  it('draws plates smaller from across town, and lets them stand closer', () => {
    expect(plateSize(9)).toBe(0.7);
    expect(plateSize(13)).toBe(1);
    expect(reachAt(10.5)).toBeLessThan(reachAt(12.5));
  });

  it('shows a spread-out list whole', () => {
    const opening = openOn(far.concat([{ id: 'peckham', lat: 51.4712, lng: -0.0676 }, { id: 'ealing', lat: 51.513, lng: -0.305 }]), room, { covered: over })!;
    expect(opening.places).toHaveLength(5);
  });

  it('comes in on the crowd when showing everything would stack it', () => {
    const all = [...soho, ...far];
    const opening = openOn(all, room, { covered: over })!;
    const biggest = (zoom: number) => Math.max(...gather(all, zoom, reachAt(zoom)).map((pile) => pile.ids.length));
    expect(opening.places.length).toBeLessThan(all.length);
    expect(opening.places.length).toBeGreaterThanOrEqual(Math.ceil(all.length * 0.4));
    expect(opening.places.map((place) => place.id)).not.toContain('southall');
    expect(biggest(opening.camera.zoom)).toBeLessThanOrEqual(3);
  });

  it('counts a stack of many against a view, and places at one spot as one plate', () => {
    const same = [1, 2, 3, 4, 5].map((n) => ({ id: `same-${n}`, lat: 51.5, lng: -0.1 }));
    expect(worth(same, 11, 30)).toBe(1);
    expect(worth(soho, 9, 38)).toBeLessThan(0);
  });

  it('has nothing to say about no places, and keeps to a few as they are', () => {
    expect(openOn([], room)).toBeNull();
    expect(openOn(far, room, { covered: over })!.places).toHaveLength(3);
  });
});

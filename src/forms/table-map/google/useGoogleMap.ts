import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';

import { gather, inseparable, pileLevel, type Pile } from '../cluster';
import { markOf, marksFor, type Mark } from '../cuisine';
import { boxOf, centredOn, fit } from '../geo';
import { pileSvg, pinLabel, pinSvg } from '../pinArt';
import type { Found, LatLng, MapPin, MapSurfaceProps, PlaceSearch, Suggestion } from '../provider/types';
import { decodeFromPage, LIMITS, type FromPage, type PagePin, type ToPage } from './protocol';

/**
 * Everything about Google's map that is not how messages travel: which markers
 * to draw, how places pile up, where to fly, and search by name. The two
 * components (`GoogleMap.web.tsx` in the page, `GoogleMap.tsx` in a web view)
 * give it a `send` and hand it what comes back.
 */
export interface GoogleMapProps extends MapSurfaceProps {
  /** The owner's key. It goes into the address of Google's script and nowhere else. */
  apiKey: string;
  /** Search by name, for whoever holds the ref. Null until the map is ready. */
  searchRef?: Ref<PlaceSearch | null>;
  /**
   * The letters and rim of every cuisine on the list. Give it, so that a filter
   * cannot change which letters a cuisine goes by; left out, they are worked
   * out from the pins being shown.
   */
  marks?: ReadonlyMap<string, Mark>;
  /** The list's own words for its two states, for what a screen reader says of a pin. */
  words?: { done: string; todo: string };
  /** A map id of the owner's own; `DEMO_MAP_ID` when left out. */
  mapId?: string;
}

/** How long the page has to say it is ready before the form gives up on it. */
export const READY_WITHIN = 20_000;
/** How long one question to Google may take. */
export const ANSWER_WITHIN = 10_000;
/** The closest a flight to one place goes when it is not told how close. */
const CLOSE_ENOUGH = 14;

/** Southern places lie over northern ones, as plates nearer to you would. */
const depth = (lat: number) => Math.round((90 - lat) * 1000);

/** The markers for some pins at a zoom: each place, or a pile where several are too close to tell apart. */
export function pagePins(
  pins: readonly MapPin[],
  zoom: number,
  options: { selectedId?: string | null; marks?: ReadonlyMap<string, Mark>; words?: { done: string; todo: string } } = {},
): { list: PagePin[]; piles: Map<string, Pile> } {
  const marks = options.marks ?? marksFor(pins.flatMap((pin) => (pin.cuisine ? [pin.cuisine] : [])));
  const byId = new Map(pins.map((pin) => [pin.id, pin]));
  const piles = new Map<string, Pile>();
  const list: PagePin[] = [];
  for (const pile of gather(pins, zoom)) {
    const members = pile.ids.flatMap((id) => byId.get(id) ?? []);
    if (members.length === 0) continue;
    if (members.length === 1) {
      const pin = members[0];
      const mark = markOf(marks, pin.cuisine);
      list.push({
        id: pin.id,
        lat: pin.lat,
        lng: pin.lng,
        html: pinSvg({ mark, done: pin.done, next: pin.next, selected: pin.id === options.selectedId }),
        label: pinLabel(pin.title, {
          cuisine: pin.cuisine,
          done: pin.done,
          doneWord: options.words?.done ?? '',
          todoWord: options.words?.todo ?? '',
          next: pin.next,
        }).slice(0, LIMITS.label),
        z: depth(pin.lat),
      });
      continue;
    }
    piles.set(pile.key, pile);
    const first = members[0].cuisine?.trim().toLowerCase();
    const same = first && members.every((one) => one.cuisine?.trim().toLowerCase() === first);
    list.push({
      id: pile.key.slice(0, LIMITS.id),
      lat: pile.lat,
      lng: pile.lng,
      html: pileSvg(members.length, {
        mark: same ? markOf(marks, members[0].cuisine) : undefined,
        allDone: members.every((one) => one.done),
        selected: members.some((one) => one.id === options.selectedId),
      }),
      label: `${members.length} together: ${members
        .slice(0, 3)
        .map((one) => one.title)
        .join(', ')}${members.length > 3 ? ' and more' : ''}`.slice(0, LIMITS.label),
      z: depth(pile.lat) + 1,
    });
  }
  return { list, piles };
}

interface Waiting {
  settle(message: FromPage): void;
  fail(error: Error): void;
  timer: ReturnType<typeof setTimeout>;
}

export interface GoogleMapLogic {
  /** The page has built the map. */
  ready: boolean;
  /** Hand it every message from the page. */
  receive(text: unknown): void;
  /** The transport itself could not show the page. */
  fail(why: string): void;
}

export function useGoogleMap(props: GoogleMapProps, send: (message: ToPage) => void): GoogleMapLogic {
  const { pins, selectedId, flight, covered, dropping, width, height, home, marks, words, searchRef } = props;
  const [ready, setReady] = useState(false);
  const [level, setLevel] = useState(() => pileLevel(home.zoom));
  const zoomNow = useRef(home.zoom);
  const gone = useRef(false);
  /** It has failed once: the form is told once, and nothing more is expected of the page. */
  const dead = useRef(false);

  // What the page's answers are given to, always the newest.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const built = useMemo(() => pagePins(pins, level, { selectedId, marks, words }), [pins, level, selectedId, marks, words]);
  const piles = useRef(built.piles);
  useEffect(() => {
    piles.current = built.piles;
  }, [built]);

  // ── Questions to Google ────────────────────────────────────────────────────
  const waiting = useRef(new Map<number, Waiting>());
  const asked = useRef(0);
  const isReady = useRef(false);

  const ask = useCallback(
    <T>(make: (q: number) => ToPage, read: (message: FromPage) => T | undefined): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        if (!isReady.current || gone.current) {
          reject(new Error('Google’s map is not ready yet.'));
          return;
        }
        const q = ++asked.current;
        const done = () => {
          const own = waiting.current.get(q);
          if (own) clearTimeout(own.timer);
          waiting.current.delete(q);
        };
        waiting.current.set(q, {
          settle: (message) => {
            done();
            if (message.t === 'error') {
              reject(new Error(message.why || 'Google could not answer.'));
              return;
            }
            const value = read(message);
            if (value === undefined) reject(new Error('Google gave an answer that made no sense.'));
            else resolve(value);
          },
          fail: (error) => {
            done();
            reject(error);
          },
          timer: setTimeout(() => waiting.current.get(q)?.fail(new Error('Google took too long to answer.')), ANSWER_WITHIN),
        });
        send(make(q));
      }),
    [send],
  );

  const search = useMemo<PlaceSearch>(
    () => ({
      suggest: (text) => {
        const typed = text.replace(/\s+/g, ' ').trim().slice(0, LIMITS.text);
        if (typed.length < 2) return Promise.resolve([]);
        return ask<Suggestion[]>(
          (q) => ({ t: 'suggest', q, text: typed }),
          (message) => (message.t === 'suggestions' ? message.list : undefined),
        );
      },
      resolve: (placeId) =>
        ask<Found>(
          (q) => ({ t: 'resolve', q, placeId }),
          (message) => (message.t === 'resolved' ? { placeId: message.placeId, lat: message.lat, lng: message.lng } : undefined),
        ),
      locate: (placeId) =>
        ask<LatLng>(
          (q) => ({ t: 'locate', q, placeId }),
          (message) => (message.t === 'located' ? { lat: message.lat, lng: message.lng } : undefined),
        ),
      cancel: () => {
        if (isReady.current && !gone.current) send({ t: 'cancel' });
      },
    }),
    [ask, send],
  );
  useImperativeHandle<PlaceSearch | null, PlaceSearch | null>(searchRef, () => (ready ? search : null), [ready, search]);

  // ── From the page ──────────────────────────────────────────────────────────
  const fail = useCallback((why: string) => {
    if (gone.current || dead.current) return;
    dead.current = true;
    isReady.current = false;
    setReady(false);
    for (const one of [...waiting.current.values()]) one.fail(new Error(why));
    latest.current.onFailed?.(why);
  }, []);

  const receive = useCallback(
    (text: unknown) => {
      if (gone.current) return;
      const message = decodeFromPage(text);
      if (!message) return;
      const now = latest.current;
      switch (message.t) {
        case 'ready':
          isReady.current = true;
          setReady(true);
          break;
        case 'failed':
          fail(message.why || 'Google’s map could not be shown.');
          break;
        case 'camera':
          zoomNow.current = message.zoom;
          setLevel(pileLevel(message.zoom));
          now.onRest({ lat: message.lat, lng: message.lng, zoom: message.zoom });
          break;
        case 'press': {
          const pile = piles.current.get(message.id);
          if (!pile) {
            if (now.pins.some((pin) => pin.id === message.id)) now.onPressPin(message.id);
            break;
          }
          const members = now.pins.filter((pin) => pile.ids.includes(pin.id));
          const box = boxOf(members);
          if (!box || inseparable(members) || zoomNow.current >= 20) now.onPressPile(pile.ids);
          else send({ t: 'fit', ...box });
          break;
        }
        case 'map':
          now.onPressMap({ lat: message.lat, lng: message.lng });
          break;
        case 'suggestions':
        case 'resolved':
        case 'located':
        case 'error':
          waiting.current.get(message.q)?.settle(message);
          break;
      }
    },
    [fail, send],
  );

  // The page has a while to say it is ready; after that the form shows the drawing instead.
  useEffect(() => {
    if (ready || dead.current) return;
    const timer = setTimeout(() => fail('Google’s map did not answer. Is there a connection?'), READY_WITHIN);
    return () => clearTimeout(timer);
  }, [ready, fail]);

  useEffect(() => {
    gone.current = false;
    const asking = waiting.current;
    return () => {
      gone.current = true;
      for (const one of [...asking.values()]) one.fail(new Error('The map was closed.'));
    };
  }, []);

  // ── To the page ────────────────────────────────────────────────────────────
  const { top, bottom, left, right } = covered;
  useEffect(() => {
    if (ready) send({ t: 'pad', top, bottom, left, right });
  }, [ready, send, top, bottom, left, right]);

  useEffect(() => {
    if (ready) send({ t: 'dropping', on: dropping });
  }, [ready, send, dropping]);

  useEffect(() => {
    if (ready) send({ t: 'pins', pins: built.list });
  }, [ready, send, built]);

  useEffect(() => {
    if (ready) send({ t: 'select', id: selectedId });
  }, [ready, send, selectedId]);

  const flown = useRef<number | null>(null);
  useEffect(() => {
    if (!ready || !flight || flown.current === flight.n || flight.to.length === 0) return;
    flown.current = flight.n;
    const size = { width, height };
    const cover = { top, bottom, left, right };
    const camera =
      flight.to.length === 1
        ? centredOn(flight.to[0], flight.zoom ?? Math.max(zoomNow.current, CLOSE_ENOUGH), size, cover)
        : fit(flight.to, size, { covered: cover, closest: 17 });
    if (camera) send({ t: 'fly', lat: camera.lat, lng: camera.lng, zoom: camera.zoom });
  }, [ready, send, flight, width, height, top, bottom, left, right]);

  return { ready, receive, fail };
}

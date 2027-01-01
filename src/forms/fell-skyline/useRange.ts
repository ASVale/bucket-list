import { useEffect, useMemo, useState } from 'react';

import type { ItemView } from '@/core';
import { loadOutlines, loadView, OUTLINE_SAMPLES, OUTLINE_WIDTH_M, type Direction } from '@/data/terrain/lakes';

import { invented } from './range/invented';
import { COLUMN_M, heightAt, HEIGHT_STEP_M, joined, metresOf, sortOut, surveyed, type Range } from './range/model';

/**
 * The ground for a list. The Lake District's own, from one of four sides, when
 * the list has fells on it that the survey knows; made-up hills for anything
 * else. Each side is fetched when it is first looked from, and kept.
 */
const sides = new Map<Direction, Range>();
const closeUps = new Map<Direction, Record<string, Uint8Array>>();

export interface Ground {
  range: Range | null;
  /** The real district is part of it, so it can be looked at from another side. */
  real: boolean;
  /** One thing's own outline: OUTLINE_SAMPLES heights (metres = value x HEIGHT_STEP_M), its top in the middle. */
  outlineOf(id: string, from?: Direction): Uint8Array | null;
  /** The close-up outlines from this side have arrived. */
  closeUp(from: Direction): boolean;
  /** Fetch the close-up outlines from another side, for a card that is turned round. */
  want(from: Direction): void;
}

/** An outline cut from the ridge a thing stands on, for when it has no close-up of its own. */
function cut(range: Range, id: string): Uint8Array | null {
  const place = range.places[id];
  if (!place) return null;
  const out = new Uint8Array(OUTLINE_SAMPLES);
  const half = OUTLINE_WIDTH_M / COLUMN_M / 2;
  for (let i = 0; i < OUTLINE_SAMPLES; i++) {
    const column = place.column + ((i / (OUTLINE_SAMPLES - 1)) * 2 - 1) * half;
    out[i] = Math.round(heightAt(range, place.band, column) / HEIGHT_STEP_M);
  }
  return out;
}

export function useRange(items: readonly ItemView[], lakeland: boolean, direction: Direction): Ground {
  const [, arrived] = useState(0);

  useEffect(() => {
    if (!lakeland) return;
    let wanted = true;
    if (!sides.has(direction)) {
      void loadView(direction).then((view) => {
        sides.set(direction, surveyed(view));
        if (wanted) arrived((n) => n + 1);
      });
    }
    if (!closeUps.has(direction)) {
      void loadOutlines(direction).then((outlines) => {
        closeUps.set(direction, outlines);
        if (wanted) arrived((n) => n + 1);
      });
    }
    return () => {
      wanted = false;
    };
  }, [lakeland, direction]);

  const survey = lakeland ? (sides.get(direction) ?? null) : null;
  const waiting = lakeland && !survey;

  // What the ground depends on is who is on the list, not what they have done.
  const who = items.map((item) => `${item.id}:${item.group ?? ''}:${metresOf(item) ?? ''}`).join('|');
  const range = useMemo(() => {
    if (waiting) return null;
    const { placed, adrift } = sortOut(items, survey?.places);
    if (!survey || placed.length === 0) return items.length ? invented(items, 'all') : null;
    // The ground is all there whatever the list holds, but only what is on the list is named, marked and pressed.
    const listed =
      placed.length === Object.keys(survey.places).length
        ? survey
        : { ...survey, places: Object.fromEntries(placed.map(({ id }) => [id, survey.places[id]])) };
    return adrift.length ? joined(listed, invented(adrift, 'afield')) : listed;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `who` stands for `items`
  }, [waiting, survey, who]);

  const real = !!survey && !!range && range.inventedFrom > 0;
  const got = closeUps.get(direction);

  return useMemo<Ground>(
    () => ({
      range,
      real,
      outlineOf: (id, from = direction) => (real ? closeUps.get(from)?.[id] : undefined) ?? (range ? cut(range, id) : null),
      closeUp: (from) => closeUps.has(from),
      want: (from) => {
        if (!lakeland || closeUps.has(from)) return;
        void loadOutlines(from).then((outlines) => {
          closeUps.set(from, outlines);
          arrived((n) => n + 1);
        });
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `got` is here so that outlines are asked for again when they arrive
    [range, real, direction, lakeland, got],
  );
}

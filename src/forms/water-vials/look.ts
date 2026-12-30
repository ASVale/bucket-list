import type { ItemView } from '@/core';

/** How one water is drawn. Plain numbers, so it can cross to the UI thread. */
export interface Look {
  id: string;
  /** 0–1 RGB. */
  rgb: [number, number, number];
  /** Where the surface comes to rest, as a share of the tube. */
  level: number;
  /** 0–1, sets this vial's own rhythm. */
  seed: number;
  filled: boolean;
}

/** Neutral blue-green for a water whose colour nobody has recorded. */
const FALLBACK: Look['rgb'] = [0.36, 0.6, 0.62];

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index++) {
    value = Math.imul(value ^ text.charCodeAt(index), 16777619);
  }
  value ^= value >>> 13;
  value = Math.imul(value, 0x5bd1e995);
  return ((value ^ (value >>> 15)) >>> 0) / 4294967295;
}

function rgbOf(colour: string | number | undefined): Look['rgb'] {
  const match = typeof colour === 'string' ? /^#([0-9a-f]{6})$/i.exec(colour) : null;
  if (!match) return FALLBACK;
  const value = parseInt(match[1], 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export function lookOf(item: ItemView): Look {
  const seed = hash(item.id);
  return {
    id: item.id,
    rgb: rgbOf(item.facts?.colour),
    level: 0.6 + 0.2 * hash(`${item.id}~level`),
    seed,
    filled: item.status === 'done',
  };
}

export const css = ([r, g, b]: Look['rgb']) =>
  `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`;

export function shortName(item: ItemView): string {
  const short = item.facts?.short;
  return typeof short === 'string' && short ? short : item.title;
}

/** "9°C", or '' when the temperature is not known. */
export function tempOf(item: ItemView): string {
  const temp = item.facts?.tempC;
  return typeof temp === 'number' && Number.isFinite(temp) ? `${temp}°C` : '';
}

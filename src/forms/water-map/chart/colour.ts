import type { ItemView } from '@/core';

/**
 * The colour a water is once it has been swum: its own. A loch is peat, a
 * lagoon is glass-green, the Arctic is steel. Where the list gives a colour
 * (the small waters do) that is used; the rest go by their kind and how far
 * from the equator their name sits. A dozen colours in all, so that waters of
 * one colour can be painted together.
 */
const HEX = /^#[0-9a-f]{6}$/i;

const TROPIC = '#17A2A6';
const WARM = '#1C83B6';
const TEMPERATE = '#2E7C86';
const COLD = '#3F7799';
const POLAR = '#5D93B4';
const LAGOON = '#25B8A6';
const ALPINE = '#1F9C9A';
const LAKE = '#2F6F9C';
const PEAT = '#5A3A1C';
const RESERVOIR = '#4D7B6B';
const SODA = '#6FB7A8';

const OWN: Record<string, string> = { river: '#8A5A24', pond: '#4F6B3A', lido: '#3FB6D9', pool: '#3FB6D9', tarn: '#47657F' };

export function waterColour(item: Pick<ItemView, 'title' | 'facts' | 'lat'>): string {
  const given = item.facts?.colour;
  if (typeof given === 'string' && HEX.test(given)) return given;
  const kind = String(item.facts?.kind ?? '');
  if (OWN[kind]) return OWN[kind];
  const lat = Math.abs(item.lat ?? 50);
  if (kind === 'lagoon' || kind === 'reef') return LAGOON;
  if (kind === 'reservoir') return RESERVOIR;
  if (kind === 'lake') {
    if (/^(loch|lough|llyn)\b/i.test(item.title)) return PEAT;
    if (/\b(salt|soda|dead|urmia|tuz|natron|aral)\b/i.test(item.title)) return SODA;
    if (lat > 43 && lat < 49) return ALPINE;
    return lat < 25 ? TROPIC : LAKE;
  }
  if (lat < 24) return TROPIC;
  if (lat < 40) return WARM;
  if (lat < 58) return TEMPERATE;
  if (lat < 68) return COLD;
  return POLAR;
}

export type Rgb = [number, number, number];

export function rgbOf(hex: string): Rgb {
  const value = HEX.test(hex) ? parseInt(hex.slice(1), 16) : 0x2e7c86;
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const INK: Rgb = [0.03, 0.09, 0.11];
const LIGHT: Rgb = [1, 0.96, 0.86];

/** The same water in the deep and where the light gets through. */
export function depthsOf(hex: string): { deep: Rgb; lit: Rgb } {
  const own = rgbOf(hex);
  return { deep: mix(own, INK, 0.3), lit: mix(own, LIGHT, 0.5) };
}

export function hexOf([r, g, b]: Rgb): string {
  const part = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 255).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** The colour, darkened: for the foot of a card and the deep end of a row. */
export const deepOf = (hex: string, by = 0.45) => hexOf(mix(rgbOf(hex), INK, by));
/** Whether cream lettering reads on it, or it wants slate. */
export function isPale(hex: string): boolean {
  const [r, g, b] = rgbOf(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.62;
}

import type { ItemId, ItemView } from '@/core';

/** The album's colours (see the Sticker album row in .ai/design-system.md). */
export const C = {
  page: '#EFEBDD',
  /** The reverse of a page, seen while it is being turned. */
  pageBack: '#E6E0CD',
  /** Pale background artwork printed on the page. */
  print: '#E3DDC9',
  ink: '#1B1B1B',
  /** Page grey, darkened from #7C755F so small text passes 4.5:1 on the page. */
  grey: '#68614D',
  slotLine: '#A8A08A',
  slotNumber: '#857D66',
  blue: '#1D4ED8',
  blueDeep: '#153A9E',
  cyan: '#22B8CF',
  navy: '#1D2B53',
  cream: '#F3F0E6',
  yellow: '#FFD25E',
  stampRed: '#B3261E',
  /** Silicone release paper a sticker peels off. */
  backing: '#DCE4E6',
  backingLine: '#C6D2D6',
  white: '#FFFFFF',
} as const;

export const FOIL = ['#FFD9F0', '#FFF3B0', '#B8F5E0', '#B9D4FF', '#FFD9F0'] as const;

/** Colours for a sticker whose item has none. */
const FALLBACKS: [string, string][] = [
  ['#1D2B53', '#F3F0E6'],
  ['#8C2F39', '#F0D9A8'],
  ['#2F5D50', '#F3F0E6'],
  ['#B8860B', '#1B1B1B'],
];

/** A small stable hash: the same item always gets the same number. */
export function hash(id: ItemId, salt = 0): number {
  let value = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    value ^= id.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  value ^= value >>> 13;
  value = Math.imul(value, 1540483477);
  return (value ^ (value >>> 15)) >>> 0;
}

/** Degrees a stuck sticker sits off square: between 0.6 and 3.2, either way. */
export function tiltOf(id: ItemId): number {
  const h = hash(id, 7);
  const size = 0.6 + ((h % 100) / 100) * 2.6;
  return (h >> 8) & 1 ? size : -size;
}

/** About one sticker in nine is a shiny. */
export function isShiny(id: ItemId): boolean {
  return hash(id, 133) % 9 === 0;
}

function text(value: string | number | undefined): string | undefined {
  const trimmed = value === undefined ? '' : String(value).trim();
  return trimmed || undefined;
}

const HEX = /^#[0-9a-f]{6}$/i;

export function coloursOf(item: ItemView): [string, string] {
  const a = text(item.facts?.colourA);
  const b = text(item.facts?.colourB);
  const fallback = FALLBACKS[hash(item.id) % FALLBACKS.length];
  return [a && HEX.test(a) ? a : fallback[0], b && HEX.test(b) ? b : fallback[1]];
}

export function shortName(item: ItemView): string {
  return text(item.facts?.short) ?? item.title;
}

/** "02": the number printed in the slot. */
export function numberOf(item: ItemView, position: number): string {
  return (text(item.facts?.number) ?? String(position)).padStart(2, '0');
}

function channels(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** `amount` of `hex` mixed into white, for the panel behind a shield. */
export function tint(hex: string, amount: number): string {
  const mixed = channels(hex).map((c) => Math.round(255 - (255 - c) * amount));
  return `rgb(${mixed.join(',')})`;
}

/** How strongly to print a panel: greys and blacks go muddy sooner. */
export function panelStrength(hex: string): number {
  const c = channels(hex);
  return Math.max(...c) - Math.min(...c) < 40 ? 0.2 : 0.36;
}

/** The stronger of two colours: a white half gives no tint worth printing. */
export function strongest(a: string, b: string): string {
  const weight = (hex: string) => {
    const [r, g, bl] = channels(hex);
    const max = Math.max(r, g, bl);
    // Saturation first, darkness second.
    return (max - Math.min(r, g, bl)) * 2 + (255 - max);
  };
  return weight(a) >= weight(b) ? a : b;
}

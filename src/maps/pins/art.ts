import type { ItemView } from '@/core';

import type { MapDress } from '../dress';

/**
 * What a pin looks like, as plain drawing instructions (SVG path data and
 * paint), so the same artwork is drawn by Skia on the map and by SVG in the
 * cards and the list. Every pin is an object from its list's world, drawn in
 * a box centred on (0, 0) and about 28 points across; a done one is solid, a
 * not-done one is an outline or a blank, and the difference is never colour
 * alone.
 */
export interface ArtLayer {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  dash?: [number, number];
}

export interface PinArt {
  layers: ArtLayer[];
  /** Degrees the pin sits off square, as if put down by hand. */
  tilt: number;
}

/** Pins closer than this many points on screen are gathered into a cluster. */
export const PIN_REACH = 36;
/** Half the side of the square a pin is touched in, in points (44 pt target). */
export const PIN_TOUCH = 22;

const HEX = /^#[0-9a-f]{6}$/i;

function colourFact(item: ItemView, key: string): string | undefined {
  const value = item.facts?.[key];
  return typeof value === 'string' && HEX.test(value.trim()) ? value.trim() : undefined;
}

/** A small stable hash: the same item always gets the same number. */
export function hashOf(id: string, salt = 0): number {
  let value = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    value ^= id.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  value ^= value >>> 13;
  value = Math.imul(value, 1540483477);
  return (value ^ (value >>> 15)) >>> 0;
}

function tiltOf(id: string, most: number): number {
  const h = hashOf(id, 7);
  const size = ((h % 100) / 100) * most;
  return (h >> 8) & 1 ? size : -size;
}

function channels(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Mix `amount` (0–1) of `other` into `hex`. */
export function mix(hex: string, other: string, amount: number): string {
  const a = channels(hex);
  const b = channels(other);
  const out = a.map((c, i) => Math.round(c + (b[i] - c) * amount));
  return `#${out.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** 0 (black) to 1 (white), near enough for choosing an ink. */
export function lightness(hex: string): number {
  const [r, g, b] = channels(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

const circle = (r: number, cx = 0, cy = 0) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const roundRect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;

// A plain shield (deliberately nobody's badge), 17.5 × 20.5.
const SHIELD = 'M-8.75 -10.25H8.75V0.25C8.75 5.25 4.25 8.5 0 10.25C-4.25 8.5 -8.75 5.25 -8.75 0.25Z';
const SHIELD_LEFT = 'M0 -10.25H-8.75V0.25C-8.75 5.25 -4.25 8.5 0 10.25Z';
const SHIELD_RIGHT = 'M0 -10.25H8.75V0.25C8.75 5.25 4.25 8.5 0 10.25Z';
const STICKER = roundRect(-12, -13.5, 24, 27, 3);
const STICKER_SHADOW = roundRect(-11, -11.5, 24, 27, 3);

const MAT_ROUND = circle(13);
const MAT_SQUARE = roundRect(-12, -12, 24, 24, 5);
const MAT_RING_ROUND = circle(10.2);
const MAT_RING_SQUARE = roundRect(-9.4, -9.4, 18.8, 18.8, 3.2);
const TICK = 'M-4.6 0.4L-1.4 3.6L4.8 -3.4';

const DROP = 'M0 -14C4.6 -7.4 9.6 -2.6 9.6 3.4A9.6 9.6 0 1 1 -9.6 3.4C-9.6 -2.6 -4.6 -7.4 0 -14Z';
const DROP_SHADOW = 'M1.2 -12C5.8 -5.4 10.8 -0.6 10.8 5.4A9.6 9.6 0 1 1 -8.4 5.4C-8.4 -0.6 -3.4 -5.4 1.2 -12Z';
const DROP_SHINE = 'M-5.2 4.6C-5.4 1 -3.6 -2.2 -1.6 -5';
const RIPPLE = 'M-5 4.2q2.5 -2.2 5 0t5 0';

const BADGE = circle(12.5);
const BADGE_ENAMEL = circle(10.3);
const PEAKS = 'M-7.6 5.2L-2.8 -3.4L0.2 1.2L2.8 -2L7.6 5.2Z';
const BADGE_GLOSS = 'M-8.2 -3.4A9 9 0 0 1 -1.4 -8.8';

const TILE = roundRect(-11, -11, 22, 22, 3.5);
const TILE_SPLIT = 'M-11 0H11';

const FLAG_POLE = 'M8 -7V-21.5';
const FLAG = 'M8 -21.5L18 -18L8 -14.5Z';

const ENAMELS = ['#3F6E8C', '#8A6A3B', '#4F7A4A', '#7A4E78', '#9A5B33', '#2D5C7F'];

function shieldArt(item: ItemView, done: boolean): ArtLayer[] {
  if (!done) {
    return [
      { d: STICKER, fill: 'rgba(255,255,255,0.4)', stroke: '#8F876F', strokeWidth: 1.2, dash: [3, 2.4] },
      { d: SHIELD, stroke: '#A8A08A', strokeWidth: 1 },
    ];
  }
  const a = colourFact(item, 'colourA') ?? '#1D2B53';
  const b = colourFact(item, 'colourB') ?? '#F3F0E6';
  return [
    { d: STICKER_SHADOW, fill: 'rgba(40,30,10,0.3)' },
    { d: STICKER, fill: '#FFFFFF', stroke: 'rgba(40,30,10,0.25)', strokeWidth: 0.5 },
    { d: SHIELD_LEFT, fill: a },
    { d: SHIELD_RIGHT, fill: b },
    { d: SHIELD, stroke: 'rgba(20,20,20,0.7)', strokeWidth: 0.9 },
  ];
}

function matArt(item: ItemView, done: boolean): ArtLayer[] {
  const square = item.facts?.shape === 'square';
  const body = square ? MAT_SQUARE : MAT_ROUND;
  const ring = square ? MAT_RING_SQUARE : MAT_RING_ROUND;
  if (!done) {
    return [
      { d: offset(body, 1, 2), fill: 'rgba(0,0,0,0.18)' },
      { d: body, fill: '#E3D2AC', stroke: '#8A7550', strokeWidth: 0.9 },
      { d: ring, stroke: '#8A7550', strokeWidth: 0.9, opacity: 0.7, dash: [2.2, 2.2] },
    ];
  }
  const colour = colourFact(item, 'colour') ?? '#A3162A';
  return [
    { d: offset(body, 1.2, 2.4), fill: 'rgba(0,0,0,0.38)' },
    { d: body, fill: colour },
    { d: ring, stroke: 'rgba(246,233,201,0.92)', strokeWidth: 1.3 },
    { d: TICK, stroke: '#F6E9C9', strokeWidth: 2.2 },
  ];
}

function dropletArt(item: ItemView, done: boolean): ArtLayer[] {
  if (!done) {
    return [
      { d: DROP, fill: 'rgba(255,255,255,0.88)', stroke: '#3E6068', strokeWidth: 1.2, dash: [2.6, 2] },
    ];
  }
  const colour = colourFact(item, 'colour') ?? '#3E8E93';
  return [
    { d: DROP_SHADOW, fill: 'rgba(23,59,68,0.22)' },
    { d: DROP, fill: colour, stroke: mix(colour, '#0B2228', 0.55), strokeWidth: 1 },
    { d: DROP_SHINE, stroke: 'rgba(255,255,255,0.75)', strokeWidth: 1.7 },
    { d: RIPPLE, stroke: 'rgba(255,255,255,0.55)', strokeWidth: 1.1 },
  ];
}

function badgeArt(item: ItemView, done: boolean): ArtLayer[] {
  if (!done) {
    return [
      { d: BADGE, fill: 'rgba(255,253,248,0.7)', stroke: '#6F6A60', strokeWidth: 1.1, dash: [2.6, 2.2] },
      { d: PEAKS, stroke: '#A8A294', strokeWidth: 0.9 },
    ];
  }
  const colour = colourFact(item, 'colour') ?? ENAMELS[hashOf(item.id) % ENAMELS.length];
  return [
    { d: offset(BADGE, 1, 2), fill: 'rgba(27,27,27,0.3)' },
    { d: BADGE, fill: '#D2AE55', stroke: '#7A5C17', strokeWidth: 0.7 },
    { d: BADGE_ENAMEL, fill: colour, stroke: 'rgba(0,0,0,0.25)', strokeWidth: 0.6 },
    { d: PEAKS, fill: mix(colour, '#FFFFFF', 0.72) },
    { d: BADGE_GLOSS, stroke: 'rgba(255,255,255,0.6)', strokeWidth: 1.5 },
  ];
}

function tileArt(done: boolean, next: boolean): ArtLayer[] {
  if (done) {
    return [
      { d: TILE, fill: '#6EE7A0', stroke: '#0B0B0C', strokeWidth: 1 },
      { d: TILE_SPLIT, stroke: 'rgba(11,11,12,0.3)', strokeWidth: 0.9 },
      { d: TICK, stroke: '#0B0B0C', strokeWidth: 2.3 },
    ];
  }
  return [
    { d: TILE, fill: next ? '#FFCC00' : '#1E1E22', stroke: next ? '#0B0B0C' : '#FFB84D', strokeWidth: 1.1 },
    { d: TILE_SPLIT, stroke: next ? 'rgba(11,11,12,0.3)' : '#0B0B0C', strokeWidth: 0.9 },
    { d: circle(2.6), fill: next ? '#0B0B0C' : '#FFB84D' },
  ];
}

/**
 * The ink a region or a stud is filled with once it is done. A dress with a
 * palette gives each thing one of its inks for good, so a neighbour is usually
 * another colour and a country never changes its own.
 */
export function doneColour(dress: MapDress, id: string): string {
  const palette = dress.sheet.donePalette;
  return palette && palette.length > 0 ? palette[hashOf(id, 31) % palette.length] : dress.sheet.done;
}

const STUD = circle(6.2);
const STUD_RING = circle(8.6);
const STUD_SHINE = 'M-3.6 -1.6A4 4 0 0 1 -0.6 -4';
const BEAD = circle(3.6);
const BEAD_SHINE = 'M-2 -0.8A2.2 2.2 0 0 1 -0.3 -2.2';

/**
 * A country too small to have a shape of its own at this size: a bead of the
 * same leaf as the land, which comes off like the land does. Small while it is
 * nothing in particular, larger once it has been somewhere or is meant to be.
 */
function studArt(dress: MapDress, item: ItemView, done: boolean): ArtLayer[] {
  const { sheet } = dress;
  if (done) {
    const colour = doneColour(dress, item.id);
    return [
      { d: offset(STUD, 0.8, 1.4), fill: 'rgba(4,8,20,0.5)' },
      { d: STUD, fill: colour, stroke: sheet.border, strokeWidth: 1 },
      { d: STUD_SHINE, stroke: 'rgba(255,255,255,0.7)', strokeWidth: 1.3 },
    ];
  }
  if (item.shortlisted) {
    return [
      { d: offset(STUD, 0.8, 1.4), fill: 'rgba(4,8,20,0.5)' },
      { d: STUD, fill: sheet.shortlist?.fill ?? sheet.todo, stroke: sheet.border, strokeWidth: 1 },
      { d: STUD_RING, stroke: sheet.shortlist?.edge ?? sheet.next, strokeWidth: 1.2, dash: [2.4, 2] },
      { d: STUD_SHINE, stroke: 'rgba(255,255,255,0.8)', strokeWidth: 1.2 },
    ];
  }
  return [
    { d: offset(BEAD, 0.6, 1), fill: 'rgba(4,8,20,0.45)' },
    { d: BEAD, fill: sheet.land, stroke: sheet.border, strokeWidth: 0.8 },
    { d: BEAD_SHINE, stroke: 'rgba(255,255,255,0.75)', strokeWidth: 0.9 },
  ];
}

/** Move path data that starts with an absolute M by (dx, dy). Only for the shapes above. */
function offset(d: string, dx: number, dy: number): string {
  return d.replace(/^M(-?[\d.]+) (-?[\d.]+)/, (_all, x: string, y: string) => `M${Number(x) + dx} ${Number(y) + dy}`);
}

export function pinArt(dress: MapDress, item: ItemView, next: boolean): PinArt {
  const done = item.status === 'done';
  let layers: ArtLayer[];
  let most = 0;
  switch (dress.pin) {
    case 'shield':
      layers = shieldArt(item, done);
      most = done ? 7 : 0;
      break;
    case 'mat':
      layers = matArt(item, done);
      most = item.facts?.shape === 'square' ? 14 : 0;
      break;
    case 'droplet':
      layers = dropletArt(item, done);
      break;
    case 'badge':
      layers = badgeArt(item, done);
      most = done ? 10 : 0;
      break;
    case 'stud':
      layers = studArt(dress, item, done);
      break;
    default:
      layers = tileArt(done, next);
  }
  if (next && !done) {
    layers = [
      ...layers,
      { d: FLAG_POLE, stroke: dress.chrome.ink === '#F2F2F2' ? '#F2F2F2' : '#1B1B1B', strokeWidth: 1.4 },
      { d: FLAG, fill: dress.sheet.next, stroke: dress.chrome.ink === '#F2F2F2' ? '#0B0B0C' : '#1B1B1B', strokeWidth: 0.9 },
    ];
  }
  return { layers, tilt: tiltOf(item.id, most) };
}

/** The pile a cluster is drawn as: the shape of the dress's pin, twice, with room for a number. */
export function clusterArt(dress: MapDress, fractionDone: number): ArtLayer[] {
  const { fill, edge, shape } = dress.cluster;
  if (dress.cluster.small) {
    // One stud with a number on it: a fine rim, a finer one inside it, lit from the top left.
    const layers: ArtLayer[] = [
      { d: circle(10.6, 1.2, 2), fill: 'rgba(0,0,0,0.38)' },
      { d: circle(10.2), fill, stroke: edge, strokeWidth: 1.3 },
      { d: circle(8), stroke: edge, strokeWidth: 0.5, opacity: 0.55 },
      { d: 'M-7.6 -6.1A9.8 9.8 0 0 1 6.1 -7.6', stroke: '#FFF3C4', strokeWidth: 0.8, opacity: 0.7 },
    ];
    if (fractionDone > 0) {
      const r = 13.4;
      const sweep = Math.min(0.999, fractionDone) * Math.PI * 2;
      layers.push({
        d: `M0 ${-r}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${(r * Math.sin(sweep)).toFixed(2)} ${(-r * Math.cos(sweep)).toFixed(2)}`,
        stroke: dress.chrome.done,
        strokeWidth: 2.2,
      });
    }
    return layers;
  }
  const body = shape === 'square' ? roundRect(-13, -13, 26, 26, 5) : circle(14);
  const under = shape === 'square' ? roundRect(-10, -16.5, 26, 26, 5) : circle(14, 3.5, -3.5);
  const layers: ArtLayer[] = [
    { d: offset(body, 1.5, 2.5), fill: 'rgba(0,0,0,0.28)' },
    { d: under, fill: mix(toHex(fill), toHex(edge), 0.25), stroke: edge, strokeWidth: 1 },
    { d: body, fill, stroke: edge, strokeWidth: 1.2 },
  ];
  if (fractionDone > 0) {
    // A ring round the pile, filled as far as the pile is done.
    const r = 17.5;
    const sweep = Math.min(0.999, fractionDone) * Math.PI * 2;
    const x = r * Math.sin(sweep);
    const y = -r * Math.cos(sweep);
    layers.push({
      d: `M0 ${-r}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}`,
      stroke: dress.chrome.done,
      strokeWidth: 2.6,
    });
  }
  return layers;
}

function toHex(colour: string): string {
  return HEX.test(colour) ? colour : '#888888';
}

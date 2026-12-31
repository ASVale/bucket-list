/**
 * Every kind of thing drawn as itself, for the squares of the calendar and the
 * sill above them: `docs/mockups/calendar/shared/art.js`, card for card. Each is
 * flat SVG in a box of 100 by 100, lit from the top left, as text: a browser puts
 * it straight on the page, and a phone has it read once (`Drawing.tsx`).
 *
 * `big` is for one large enough to read: it has the thing's own words on it.
 * `~` stands for the drawing's own name, so that two on a page never share a
 * gradient. Nothing a person wrote goes in here except through `words` or
 * `escaped`, and no colour that `thing.ts` has not looked at.
 */
import { foodOf, vesselOf, type Bit, type Vessel } from '@/forms/the-hob/look';
import { font } from '@/theme/fonts';

import { words } from './fit';
import { CONTOURS, OUTLINES } from './outlines';
import type { Kind, Thing } from './thing';

const tenth = (value: number) => Math.round(value * 10) / 10;

export function hash(text: string): number {
  let value = 7;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) >>> 0;
  return value;
}

/** The same numbers every time for the same seed. */
export function seeded(seed: string | number): () => number {
  let a = typeof seed === 'string' ? hash(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const channels = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));

export function mix(from: string, to: string, share: number): string {
  const other = channels(to);
  return `#${channels(from).map((value, i) => Math.round(value + (other[i]! - value) * share).toString(16).padStart(2, '0')).join('')}`;
}

function luminance(colour: string): number {
  const [r, g, b] = channels(colour).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** For a ground whose colours nobody has said. */
const SCARVES: readonly (readonly [string, string])[] = [['#B3202C', '#FFFFFF'], ['#1F4FA0', '#FFFFFF'], ['#1B1B1B', '#F2C230'], ['#0B5A41', '#F6E9C9'], ['#6A1F3B', '#8EC3E6']];

/** Two soft steps of the same shape, down and to the right: no filters. */
function shade(d: string): string { return `<path d="${d}" fill="#24160A" opacity=".13" transform="translate(4 6)"/><path d="${d}" fill="#24160A" opacity=".22" transform="translate(1.8 2.8)"/>`; }
const G = function (id: string, x1: number, y1: number, x2: number, y2: number, stops: [at: number, colour: string, opacity?: number][]) { return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map((s) => `<stop offset="${s[0]}" stop-color="${s[1]}"${s[2] === undefined ? '' : ` stop-opacity="${s[2]}"`}/>`).join('')}</linearGradient>`; };

// Films: a torn cinema ticket.
function film(it: Thing, big: boolean): string {
  const h = hash(it.id);
  const stub = ['#F2B950', '#EF8354', '#9AD1D4'][h % 3];
  const body = 'M6 24H67A5 5 0 0 0 72 29V71A5 5 0 0 0 67 76H6Q2 76 2 72V28Q2 24 6 24Z';
  const st = `M72.6 29A5 5 0 0 0 77.6 24H98v5.2${'a2.6 2.6 0 0 0 0 5.2'.repeat(7)}V76H77.6A5 5 0 0 0 72.6 71Z`;
  return `<g transform="rotate(-7 50 50)">${shade(body)}${shade(st)}<path d="${body}" fill="#F6E9C9"/><path d="${st}" fill="${stub}"/>` +
    `<path d="M7 29H66M7 71H66" stroke="#A3162A" stroke-width="1.6"/><path d="M72.3 32V68" stroke="#2A1A10" stroke-width="1.6" stroke-dasharray="2.6 2.8"/>${
    big ? `${words(it.title, 7, 32, 59, 28, { face: font.barlow.bold, max: 19, lines: 3, lead: 0.98, caps: true, fill: '#2A1A10' })}<text x="36" y="68" text-anchor="middle" font-family="${font.mono.medium}" font-size="5" fill="#765A33">${it.year ? it.year + (it.minutes ? `  ${it.minutes} min` : '') : 'admit one'}</text>`
      : '<path d="M36 34L40.4 44.6L52 45.6L43.2 53L46 64.4L36 58.2L26 64.4L28.8 53L20 45.6L31.6 44.6Z" fill="#A3162A"/>'
    }<text transform="translate(82.6 50) rotate(90)" text-anchor="middle" font-family="${font.barlow.bold}" font-size="11" letter-spacing=".6" fill="#2A1A10">SEEN</text>` +
    `<path d="M4.5 25H66" stroke="#fff" stroke-opacity=".7" stroke-width="1"/></g>`;
}

// Our kitchen: the pan it was made in, from above.
const METAL: Record<Vessel, [string, string, string]> = { steel: ['#EEF1F3', '#B4BBC1', '#6D757C'], volcano: ['#F08A4B', '#CF4F1F', '#7E2A0C'], teal: ['#4FA79A', '#1F6E67', '#0C3B38'], copper: ['#EDB487', '#B9683A', '#6A3314'], skillet: ['#5B5F63', '#2C2F33', '#111315'], enamel: ['#FFFFFF', '#EFEBDD', '#27518F'], bowl: ['#FFFFFF', '#EFEBDD', '#27518F'], dish: ['#F08A4B', '#CF4F1F', '#7E2A0C'], tagine: ['#EDB487', '#B9683A', '#6A3314'], wok: ['#5B5F63', '#2C2F33', '#111315'], tin: ['#EEF1F3', '#B4BBC1', '#6D757C'] };
function morsel(b: Bit, x: number, y: number, turn: number): string {
  const s = b.s * 31;
  const at = `transform="translate(${tenth(x)} ${tenth(y)}) rotate(${Math.round(turn)})"`;
  switch (b.k) {
    case 'egg': return `<g ${at}><path d="M${tenth(-s)} 0Q${tenth(-s)} ${tenth(-s * .9)} 0 ${tenth(-s * .86)}Q${tenth(s)} ${tenth(-s * .8)} ${tenth(s * .95)} 0Q${tenth(s * .8)} ${tenth(s)} 0 ${tenth(s * .86)}Q${tenth(-s)} ${tenth(s * .9)} ${tenth(-s)} 0Z" fill="${b.c}"/><circle r="${tenth(s * .42)}" fill="#F2A41F"/></g>`;
    case 'leaf': return `<path ${at} d="M${tenth(-s)} 0Q0 ${tenth(-s * .8)} ${tenth(s)} 0Q0 ${tenth(s * .8)} ${tenth(-s)} 0Z" fill="${b.c}"/>`;
    case 'ring': return `<circle ${at} r="${tenth(s * .7)}" fill="none" stroke="${b.c}" stroke-width="${tenth(s * .42)}"/>`;
    case 'swirl': case 'drizzle': case 'ridge': return `<path ${at} d="M${tenth(-s * .8)} 0Q${tenth(-s * .2)} ${tenth(-s * .7)} ${tenth(s * .4)} ${tenth(-s * .1)}T${tenth(s * .8)} ${tenth(s * .5)}" fill="none" stroke="${b.c}" stroke-width="1.8" stroke-linecap="round"/>`;
    case 'stick': return `<path ${at} d="M${tenth(-s * .7)} 0H${tenth(s * .7)}" stroke="${b.c}" stroke-width="2" stroke-linecap="round"/>`;
    case 'half': return `<path ${at} d="M${tenth(-s * .8)} 0A${tenth(s * .8)} ${tenth(s * .8)} 0 0 1 ${tenth(s * .8)} 0Q0 ${tenth(s * .3)} ${tenth(-s * .8)} 0Z" fill="${b.c}"/>`;
    case 'toast': case 'slice': case 'fillet': case 'wedge': case 'shell': return `<g ${at}><ellipse rx="${tenth(s * .72)}" ry="${tenth(s * .44)}" cx=".7" cy="1.1" fill="#1E0C04" opacity=".3"/><ellipse rx="${tenth(s * .72)}" ry="${tenth(s * .44)}" fill="${b.c}"/></g>`;
    default: return `<circle cx="${tenth(x)}" cy="${tenth(y)}" r="${tenth(Math.max(.9, s * .6))}" fill="${b.c}"/>`;
  }
}
function pan(it: Thing, big: boolean): string {
  const f = foodOf(it.title);
  const m = METAL[vesselOf(it.title)];
  const a = '~f';
  const b = '~m';
  const go = seeded(`mini ${it.id}`);
  let bits = '';
  f.bits.forEach((one) => {
    const count = Math.min(one.n, big ? (one.s > .12 ? 9 : 16) : (one.s > .12 ? 5 : 6));
    const start = go() * 6.28;
    for (let i = 0; i < count; i++) { const out = one.n === 1 ? 0 : (24 - Math.min(9, one.s * 20)) * Math.sqrt((i + .5) / count); const t = start + i * 2.39996 + (go() - .5) * .5; bits += morsel(one, 43 + Math.cos(t) * out, 57 + Math.sin(t) * out, go() * 360); }
  });
  return `<defs><radialGradient id="${a}" cx="36" cy="46" r="36" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${f.base[0]}"/><stop offset=".6" stop-color="${f.base[1]}"/><stop offset="1" stop-color="${f.base[2]}"/></radialGradient><radialGradient id="${b}" cx="26" cy="36" r="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${m[0]}"/><stop offset=".52" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></radialGradient></defs>` +
    `<circle cx="47" cy="63" r="38.5" fill="#24160A" opacity=".15"/><circle cx="45" cy="60" r="38.5" fill="#24160A" opacity=".24"/>` +
    `<g transform="rotate(-44 43 57)"><path d="M78 53L111 53.6Q115.5 54 115.5 57T111 60.4L78 61Z" fill="#24160A" opacity=".25" transform="translate(-1 5)"/><path d="M78 53L111 53.6Q115.5 54 115.5 57T111 60.4L78 61Z" fill="#17191C"/><path d="M82 54.8L110 55.4" stroke="#8A9096" stroke-width="1.4" stroke-linecap="round"/><circle cx="110.6" cy="57" r="1.6" fill="#5b6167"/><path d="M76 50.5L85 53V61L76 63.5Z" fill="${m[2]}"/></g>` +
    `<circle cx="43" cy="57" r="38" fill="url(#${b})"/><circle cx="43" cy="57" r="33.6" fill="${m[2]}"/><circle cx="43.4" cy="57.8" r="32" fill="url(#${a})"/>${bits
    }<path d="M13 65A32 32 0 0 1 35 27" fill="none" stroke="#120802" stroke-opacity=".34" stroke-width="3.4"/><path d="M10 49A34.8 34.8 0 0 1 37 22.8" fill="none" stroke="#fff" stroke-opacity=".62" stroke-width="1.8" stroke-linecap="round"/>${f.wet ? '<path d="M25 44Q31 35 42 33.4" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.4" stroke-linecap="round"/>' : ''}`;
}

// Countries: a piece of the scratch map, its gold rubbed off.
function country(it: Thing, big: boolean): string {
  const h = hash(it.id);
  const c = ['#4F86EA', '#35B3A5', '#F2674A', '#E9529B', '#62BE57', '#F0B93E'][h % 6];
  const id = '~w';
  const d = OUTLINES[it.outline];
  const card = 'M9 6L92 8.5L90.5 93L7.5 91.5Z';
  const s = big ? .56 : .68;
  const y = big ? 14 : 16;
  let crumbs = '';
  const go = seeded(it.id);
  for (let i = 0; i < 9; i++) crumbs += `M${tenth(14 + go() * 72)} ${tenth(big ? 70 + go() * 6 : 80 + go() * 7)}l1.8 .6l-.6 1.6l-1.7-.8z`;
  return `${shade(card)}<defs>${G(id, 0, 0, 1, 1, [[0, '#24346A'], [.5, '#16234A'], [1, '#0E1733']])}</defs><path d="${card}" fill="url(#${id})"/><path d="M13.4 10.6L87.6 12.8L86.2 88.6L12 87.2Z" fill="none" stroke="#D9AE4A" stroke-width="1.3"/>` +
    `<g transform="translate(${tenth(50 - 50 * s)} ${y}) scale(${s})"><path d="${d}" fill="#050A1C" opacity=".55" transform="translate(2.4 3.6)"/><path d="${d}" fill="${c}" stroke="#F3D27A" stroke-width="${big ? 2 : 2.8}" stroke-linejoin="round"/></g>` +
    `<path d="${crumbs}" fill="#E9C468"/>${big ? words(it.title, 15, 75, 70, 11, { face: font.jost.bold, max: 10.5, lines: 1, caps: true, fill: '#F3D27A' }) : ''}<path d="M9.6 6.8L91 9.2" stroke="#7E93CF" stroke-opacity=".5" stroke-width="1"/>`;
}

// Grounds: a scarf, folded once and hung over.
function scarf(it: Thing, big: boolean): string {
  const [a, b] = it.pair ?? SCARVES[hash(it.id) % SCARVES.length];
  const id = '~k';
  const clip = '~c';
  const h = hash(it.id);
  const kind = h % 3;
  const ink = Math.abs(luminance(a) - luminance(b)) > .18 ? b : (luminance(a) > .4 ? '#1B1B1B' : '#FFFFFF');
  const front = 'M27 7Q26 34 28 60Q29 74 27.4 86H60.6Q61.6 70 60.4 48T60.6 7Z';
  const back = 'M44 8Q58 30 62 52Q66 66 70 78L92 70Q86 48 78 32Q72 18 62 7Z';
  const bars = kind === 0 ? [[64, 7], [76, 7]] : kind === 1 ? [[60, 3], [66, 3], [76, 3], [82, 3]] : [[62, 20]];
  let fr = '';
  let i;
  for (i = 0; i < 11; i++) fr += `<path d="M${tenth(28.6 + i * 3.1)} 85q${((i * 5 + h) % 3 - 1) * .8} 5 ${((i * 3 + h) % 3 - 1) * 1.2} ${9 + (i * 7 + h) % 3}" stroke="${i % 4 < 2 ? a : b}" stroke-width="2.5" stroke-linecap="round" fill="none"/>`;
  for (i = 0; i < 7; i++) fr += `<path d="M${tenth(71.4 + i * 3.2)} ${tenth(77 - i * 1.18)}l${2.6 + (i % 2)} ${8 + (i * 5 + h) % 3}" stroke="${i % 4 < 2 ? b : a}" stroke-width="2.3" stroke-linecap="round" fill="none"/>`;
  return `<defs><clipPath id="${clip}"><path d="${front}"/></clipPath><clipPath id="${clip}b"><path d="${back}"/></clipPath><pattern id="${id}p" width="3.4" height="2.8" patternUnits="userSpaceOnUse"><path d="M0 .2L1.7 1.8L3.4 .2" fill="none" stroke="#000" stroke-opacity=".28" stroke-width=".6"/><path d="M0 1.1L1.7 2.7L3.4 1.1" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width=".5"/></pattern>${G(id, 0, 0, 1, 0, [[0, '#000', .16], [.2, '#fff', .18], [.6, '#000', .04], [1, '#000', .34]])}</defs>${
    shade(back)}${shade(front)}<path d="${back}" fill="${a}"/><g clip-path="url(#${clip}b)">${bars.map((q) => `<path d="M50 ${q[0] - 2}L98 ${q[0] - 20}v${q[1]}L50 ${q[0] - 2 + q[1]}z" fill="${b}"/>`).join('')}<rect x="40" width="60" height="90" fill="url(#${id}p)"/><rect x="40" width="60" height="90" fill="#000" opacity=".2"/></g>${fr
    }<path d="${front}" fill="${a}"/><g clip-path="url(#${clip})">${bars.map((q) => `<rect x="20" y="${q[0]}" width="50" height="${q[1]}" fill="${b}"/>`).join('')}${kind === 1 ? `<rect x="30.4" y="6" width="2.6" height="52" fill="${b}"/><rect x="55.4" y="6" width="2.6" height="52" fill="${b}"/>` : `<rect x="20" y="10" width="50" height="3" fill="${b}"/>`}<rect x="20" width="50" height="90" fill="url(#${id}p)"/><rect x="20" width="50" height="90" fill="url(#${id})"/></g>${
    big ? `<g transform="translate(44 36) rotate(90)">${words(it.short, -21, -13, 43, 26, { face: font.anton.regular, max: 17, lines: 1, caps: true, fill: ink })}</g>` : ''
    }<path d="M26 8Q45 1.5 63 7.4" fill="none" stroke="${mix(a, '#000000', .35)}" stroke-width="2.4" stroke-linecap="round"/>`;
}

// Pubs: the mat, with the ring the glass left.
function mat(it: Thing, big: boolean): string {
  const c = it.colour ?? ['#A3162A', '#0B5A41', '#1F3F77', '#1B1B1B'][hash(it.id) % 4];
  const round = it.shape !== 'square';
  const cream = '#F6E9C9';
  const out = round ? 'M50 6A44 44 0 1 1 49.9 6Z' : 'M15 8H85Q92 8 92 15V85Q92 92 85 92H15Q8 92 8 85V15Q8 8 15 8Z';
  return `<g transform="rotate(${hash(it.id) % 15 - 7} 50 50)">${shade(out)}<path d="${out}" fill="#C9B78F" transform="translate(.8 1.4)"/><path d="${out}" fill="${c}"/>${
    round ? `<circle cx="50" cy="50" r="39" fill="none" stroke="${cream}" stroke-width="2.4"/><circle cx="50" cy="50" r="35" fill="none" stroke="${cream}" stroke-width=".9"/>` : `<rect x="13" y="13" width="74" height="74" rx="4" fill="none" stroke="${cream}" stroke-width="2.4"/><rect x="17" y="17" width="66" height="66" rx="2" fill="none" stroke="${cream}" stroke-width=".9"/>`
    }${big ? `${words(it.short, 22, 32, 56, 36, { face: font.barlow.bold, max: 21, lines: 3, lead: 1, caps: true, fill: cream })}<path d="M37 74H63M44 27H56" stroke="${cream}" stroke-width="1"/>` : `<path d="M36 31H60L57.6 69H38.4Z" fill="${cream}"/><path d="M37.6 41H58.6L57 66.6H39.6Z" fill="#D98A1C"/><path d="M35 34Q34 28 39.6 28.6Q42 24.4 47 26.6Q52 23.8 55.6 27.8Q62 27.6 61 34Z" fill="#fff"/><path d="M60 40Q68 39 67.4 48T58.6 58" fill="none" stroke="${cream}" stroke-width="3.4"/>`
    }<path d="M73 14A27 27 0 1 1 57 13" fill="none" stroke="#1E0E04" stroke-width="3.6" stroke-linecap="round" opacity=".17"/></g>`;
}

// Waters: a corked vial of it, labelled.
function vial(it: Thing, big: boolean): string {
  const h = hash(it.id);
  const c = it.colour || ['#1F9E8F', '#27B5C4', '#2C86C7', '#177E89', '#3F9DBE'][h % 5];
  const id = '~v';
  const level = 34 + h % 9;
  const glass = 'M31 22H61V76Q61 92 46 92T31 76Z';
  return `<defs>${G(id, 0, 0, 1, 0, [[0, '#fff', .5], [.24, '#fff', .06], [.8, '#000', .02], [1, '#0C2A30', .3]])}</defs><g transform="rotate(-9 46 50)">${shade(glass)}<path d="${glass}" fill="#E3EFEE"/><path d="M32.4 ${level}Q46 ${level + 3.4} 59.6 ${level}V76Q59.6 90.4 46 90.4T32.4 76Z" fill="${c}"/><path d="M32.4 ${level}Q46 ${level + 3.4} 59.6 ${level}Q46 ${level - 2.6} 32.4 ${level}Z" fill="${mix(c, '#ffffff', .45)}"/><circle cx="52" cy="${level + 14}" r="1.5" fill="#fff" opacity=".7"/><circle cx="41" cy="${level + 26}" r="1.1" fill="#fff" opacity=".6"/><path d="${glass}" fill="url(#${id})"/><path d="${glass}" fill="none" stroke="#7D989C" stroke-width="1.6"/><path d="M28 17.5H64Q66 17.5 66 20T64 22.6H28Q26 22.6 26 20T28 17.5Z" fill="#A9C0C2" stroke="#7D989C" stroke-width="1"/><path d="M34.4 6.6H57.6L56 17.6H36Z" fill="#C2935F"/><path d="M34.4 6.6H57.6L57.2 9.6H34.8Z" fill="#DDB586"/><path d="M39 12h2M46 14.4h2.4M52 11.8h1.6" stroke="#8C6236" stroke-width="1.2" stroke-linecap="round"/><path d="M36.6 28V72" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>` +
    `<path d="M56 19Q66 20 69 31" fill="none" stroke="#7E5631" stroke-width="1.4"/><g transform="rotate(7 76 50)"><path d="M62 33L68 27H92V${big ? 74 : 66}H62Z" fill="#24160A" opacity=".2" transform="translate(1.6 2.4)"/><path d="M62 33L68 27H92V${big ? 74 : 66}H62Z" fill="#FBF6E6"/><circle cx="70" cy="33" r="2" fill="none" stroke="#B98B58" stroke-width="1.4"/>${big ? words(it.short, 63.4, 38, 27.4, 32, { face: font.fraunces.semiboldItalic, max: 11, lines: 4, lead: 1.06, fill: '#173B44' }) : '<path d="M66 44Q69.5 40.6 73 44T80 44T87.6 44M66 52Q69.5 48.6 73 52T80 52T87.6 52" fill="none" stroke="#177E89" stroke-width="2.2" stroke-linecap="round"/>'}</g>`;
}

// Books: the front of it, cloth and one stamped device.
const MOTIF = ['M0-20L4-5L18-10L8 1L19 10L4 7L0 21L-4 7L-19 10L-8 1L-18-10L-4-5Z', 'M-20 12Q-10 2 0 12T20 12V16Q10 6 0 16T-20 16ZM-20 4Q-10-6 0 4T20 4V8Q10-2 0 8T-20 8ZM0-20A8 8 0 1 1-.1-20Z', 'M0 20Q-2 4-1-4Q-14-2-16-16Q-3-17 0-6Q2-19 16-20Q16-6 1-3Q1 8 2 20Z', 'M-7 20V-4A7 7 0 0 1 7-4V20ZM-14 20V-5A14 14 0 0 1 14-5V20H11V-5A11 11 0 0 0-11-5V20Z', 'M6-19A19 19 0 1 0 17 9A15 15 0 0 1 6-19ZM13-10L15-5L20-4L16-1L17 4L13 1L9 4L10-1L6-4L11-5Z'];
function book(it: Thing, big: boolean): string {
  const h = hash(it.id);
  const c = it.colour ?? ['#5B2333', '#1F4E5F', '#3E5B36', '#C9A227', '#2B2B45', '#A4452C'][h % 6];
  const pale = luminance(c) > .32;
  const ink = pale ? '#2A2017' : h % 3 ? '#F3E6C4' : '#EFCB74';
  const id = '~b';
  const d = 'M19 5H79Q82 5 82 8V89Q82 92 79 92H19Q16 92 16 89V8Q16 5 19 5Z';
  return `<g transform="rotate(${h % 7 - 3} 50 50)">${shade(d)}<path d="M20 8H84.6V95H20Z" fill="#EFE4C8"/><path d="M22 93.2H84M22 94.4H84M83.6 9V92" stroke="#BFAE86" stroke-width=".6"/><path d="${d}" fill="${c}"/><path d="M25.5 9.4H77.8V87.6H25.5Z" fill="none" stroke="${ink}" stroke-width="1.3"/>${
    big ? words(it.title, 28, 14, 47.5, 38, { face: h % 2 ? font.dmSerif.regular : font.jost.bold, max: 14, lines: 4, lead: 1.06, fill: ink }) : ''
    }<g transform="translate(51.6 ${big ? 69 : 48}) scale(${big ? .62 : .98})" fill="${ink}"><path d="${MOTIF[h % 5]}"/></g><defs>${G(id, 0, 0, 1, 0, [[0, '#000', .3], [.07, '#fff', .22], [.1, '#000', .24], [.15, '#fff', .12], [1, '#000', .14]])}</defs><path d="${d}" fill="url(#${id})"/></g>`;
}

// Jobs: the tool that did it, as it hangs on the board.
function tool(it: Thing, big: boolean): string {
  const t = it.title.toLowerCase();
  const k = /paint|oil|treat|seal/.test(t) ? 'brush' : /tap|radiator|gutter|jet/.test(t) ? 'wrench' : /shelf|bookcase|door|cable|smoke|rail|mirror/.test(t) ? 'driver' : 'hammer';
  let d;
  let art;
  if (k === 'hammer') { d = 'M17 16L23 16L24.5 55Q20 58.5 15.5 55Z M4 15Q7 5 19 5L27 5L27 7L35 7L35 17L27 17L27 16L17 16Q10 11 4 15Z'; art = '<path d="M17 16L23 16L24.5 55Q20 58.5 15.5 55Z" fill="#C07D3A"/><path d="M18.6 17L19 54" stroke="#EDBE7C" stroke-width="1.5"/><path d="M22.8 20L23.6 54" stroke="#7E4A1B" stroke-width="1"/><path d="M4 15Q7 5 19 5L27 5L27 7L35 7L35 17L27 17L27 16L17 16Q10 11 4 15Z" fill="#8D979E"/><path d="M9 11Q13 7 20 7L33 8.5" fill="none" stroke="#F2F6F8" stroke-width="1.4"/><path d="M27 7V17" stroke="#5B656C" stroke-width="1"/>'; }
  if (k === 'wrench') { d = 'M13 4Q5 9 7 18Q9 25 15 27L14.5 53Q20 59 25.5 53L25 27Q31 25 33 18Q35 9 27 4L26 15L20 19L14 15Z'; art = `<path d="${d}" fill="#6F7B84"/><path d="M11.6 7.6Q7.4 12 9.4 18Q11 23 16.6 25.4L16.4 52" fill="none" stroke="#DCE4E9" stroke-width="1.6"/><path d="M24.4 27L24 52" stroke="#3F4950" stroke-width="1.4"/><circle cx="20" cy="50.6" r="2" fill="#3F4950"/>`; }
  if (k === 'driver') { d = 'M14.5 6Q20 2 25.5 6L26.5 24Q26 29 22.5 31L17.5 31Q14 29 13.5 24Z M18.4 31L21.6 31L21.6 50L23.5 57L16.5 57L18.4 50Z'; art = '<path d="M18.4 31L21.6 31L21.6 50L23.5 57L16.5 57L18.4 50Z" fill="#A9B3BA"/><path d="M19.2 32V50" stroke="#F2F6F8" stroke-width="1"/><path d="M14.5 6Q20 2 25.5 6L26.5 24Q26 29 22.5 31L17.5 31Q14 29 13.5 24Z" fill="#CF2E2A"/><path d="M17.5 7.5L17 27M23 7.5L23.4 27" stroke="#F09A8E" stroke-width="1.4"/><path d="M20.3 6L20.3 28" stroke="#8E1A18" stroke-width="1.2"/>'; }
  if (k === 'brush') { d = 'M17.6 4Q20 2 22.4 4L23.4 25H30V34L29 57Q20 60 11 57L10 34V25H16.6Z'; art = '<path d="M17.6 4Q20 2 22.4 4L23.4 25H16.6Z" fill="#C07D3A"/><path d="M18.8 5L18.4 24" stroke="#EDBE7C" stroke-width="1.3"/><path d="M10 25H30V34H10Z" fill="#9AA4AB"/><path d="M10 27.4H30M10 31.6H30" stroke="#5B656C" stroke-width=".9"/><path d="M10 34H30L29 57Q20 60 11 57Z" fill="#E9D7AE"/><path d="M10.7 46Q15 43.6 20 46.2T29.5 45.6L29 57Q20 60 11 57Z" fill="#1F6E67"/><path d="M14 36V44M18 36V45M22 36V45M26 36V44" stroke="#B99B62" stroke-width=".9"/>'; }
  const tf = `translate(17 3) scale(1.6) rotate(${hash(it.id) % 2 ? 13 : -11} 20 30)`;
  return `<g transform="${tf}"><path d="${d}" fill="#24160A" stroke="#24160A" stroke-width="3" opacity=".2" transform="translate(1.8 2.8)"/><path d="${d}" fill="#F4EBD6" stroke="#F4EBD6" stroke-width="3.4" stroke-linejoin="round"/>${art}</g>`;
}

// Places to eat: a plate that has been finished.
function plate(it: Thing, big: boolean): string {
  const c = it.colour ?? ['#A03C2E', '#2C6B52', '#234A8C', '#A6701B'][hash(it.id) % 4];
  const h = hash(it.id);
  let ring = '';
  let i;
  if (h % 3 === 0) for (i = 0; i < 24; i++) ring += `<circle cx="${tenth(50 + Math.cos(i * .2618) * 29)}" cy="${tenth(50 + Math.sin(i * .2618) * 29)}" r="1.7" fill="${c}"/>`;
  else if (h % 3 === 1) ring = `<circle cx="50" cy="50" r="29.4" fill="none" stroke="${c}" stroke-width="5"/>`;
  else ring = `<circle cx="50" cy="50" r="31" fill="none" stroke="${c}" stroke-width="1.6"/><circle cx="50" cy="50" r="27" fill="none" stroke="${c}" stroke-width="2.6" stroke-dasharray="5 3.5"/>`;
  const fork = 'M5.4 20V34Q5.4 40 9.6 41L9.2 82Q11.4 85 13.6 82L13.2 41Q17.4 40 17.4 34V20H15.4V33H12.4V20H10.4V33H7.4V20Z';
  const knife = 'M87 18Q95.6 28 94.4 50L91 51.4L91.8 82Q89.6 85 87.4 82Z';
  return `${shade(fork) + shade(knife)}<circle cx="54" cy="56.4" r="34" fill="#24160A" opacity=".13"/><circle cx="52" cy="53" r="34" fill="#24160A" opacity=".22"/><path d="${fork}" fill="#A4AEB4"/><path d="M6.2 21V34M10.2 44V80" stroke="#F3F7F9" stroke-width="1"/><path d="${knife}" fill="#A4AEB4"/><path d="M88.2 22V80" stroke="#F3F7F9" stroke-width="1.1"/>` +
    `<circle cx="50" cy="50" r="34" fill="#FBF8F0"/><path d="M22 34A33 33 0 0 1 66 20.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>${ring}<circle cx="50" cy="50" r="21.6" fill="#F0EADB"/><circle cx="50.6" cy="50.8" r="20.4" fill="#FCFAF4"/>${
    big ? words(it.short, 34, 38, 33, 24, { face: font.barlow.bold, max: 11, lines: 3, lead: 1.02, caps: true, fill: mix(c, '#000000', .3) }) : `<path d="M42 44q3 2 5 0M55 55q3-2 6 1M44 58q2 1.6 4 .4" stroke="${mix(c, '#7A3A12', .4)}" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="57" cy="44" r="1.6" fill="#B9762E"/><circle cx="51" cy="52" r="1.2" fill="#B9762E"/>`}<path d="M79 66A34 34 0 0 1 50 84" fill="none" stroke="#BDB49E" stroke-width="1.2"/>`;
}

// Series: the tape it was recorded on.
function tape(it: Thing, big: boolean): string {
  const c = it.colour || ['#C0392B', '#2F6FA8', '#D39A22', '#3E7C4F'][hash(it.id) % 4];
  const id = '~t';
  const d = 'M5 21H95Q98 21 98 24V41L96.6 42.4V48L98 49.4V77Q98 80 95 80H82L81 78H19L18 80H5Q2 80 2 77V49.4L3.4 48V42.4L2 41V24Q2 21 5 21Z';
  const reel = function (x: number, w: number) { return `<circle cx="${x}" cy="66.6" r="${w}" fill="#2A1C15"/><circle cx="${x}" cy="66.6" r="${tenth(w * .78)}" fill="none" stroke="#5A4335" stroke-width=".8"/><circle cx="${x}" cy="66.6" r="4.4" fill="#E6E2D6"/><circle cx="${x}" cy="66.6" r="2.3" fill="#141416"/>`; };
  return `<g transform="rotate(${hash(it.id) % 9 - 4} 50 50)">${shade(d)}<defs>${G(id, 0, 0, .25, 1, [[0, '#43464C'], [.2, '#25272B'], [1, '#131416']])}<clipPath id="${id}c"><path d="M12 59.4H36V74H12ZM64 59.4H88V74H64Z"/></clipPath></defs><path d="${d}" fill="url(#${id})"/><path d="M5 21.7H95" stroke="#8A8D93" stroke-width="1"/>` +
    `<path d="M8 24.6H92V55H8Z" fill="#F3EDDB"/><path d="M8 24.6H92V28.6H8Z" fill="${c}"/><path d="M8 30H92V31H8Z" fill="${c}"/>${big ? words(it.title, 11, 32, 78, 21, { face: font.marker.regular, max: 14, lines: 2, lead: 1, fill: '#1C1D22' }) : '<path d="M16 42q6-7 11 0t11-1t11 1t11-2t12 1" fill="none" stroke="#1C1D22" stroke-width="3.4" stroke-linecap="round"/><path d="M16 50H70" stroke="#B9AE92" stroke-width="1"/>'
    }<path d="M12 59.4H36V74H12ZM64 59.4H88V74H64Z" fill="#0B0B0C" stroke="#5A5D63" stroke-width=".9"/><g clip-path="url(#${id}c)">${reel(24, 9)}${reel(76, 14)}<path d="M16 58L10 76M68 58L62 76" stroke="#fff" stroke-opacity=".16" stroke-width="4"/></g><path d="M44 62V71M48 62V71M52 62V71M56 62V71" stroke="#5A5D63" stroke-width="1"/></g>`;
}

// Parks: a square of the walking map.
function sheet(it: Thing, big: boolean): string {
  const id = '~s';
  const h = hash(it.id);
  const c = CONTOURS;
  const tint = ['#C3D29A', '#D3D69B', '#E3D59A', '#E2BE82', '#CF9A60', '#B67A48'];
  const d = 'M8 11L91 7L93 89L10 93Z';
  return `${shade(d)}<path d="${d}" fill="#F7F1DE"/><defs><clipPath id="${id}"><path d="M14 16.4L85.8 13L87.4 84L15.6 87.4Z"/></clipPath></defs><g clip-path="url(#${id})"><path d="M0 0H100V100H0Z" fill="#CFDDB1"/><g transform="translate(${42 + h % 18} ${44 + h % 13}) rotate(${h % 360}) scale(.36)">${c.slice(0, big ? 6 : 4).map((p, i) => `<path d="${p}" fill="${tint[i]}" stroke="#A8703C" stroke-width="${big ? 1.6 : 2.4}"/>`).join('')}</g><path d="M0 74Q20 66 34 76T70 70T104 82" fill="none" stroke="#5FA5BF" stroke-width="3"/></g><path d="M14 16.4L85.8 13L87.4 84L15.6 87.4Z" fill="none" stroke="#3E3522" stroke-width="1.5"/>` +
    `<path d="M50 9L51.6 91M11.4 52L92 48" stroke="#5D5030" stroke-opacity=".22" stroke-width="1.4"/><path d="M51.4 9L53 91" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>${
    big ? `<path d="M20 63H81V82H20Z" fill="#F7F1DE" stroke="#3E3522" stroke-width=".9" transform="rotate(-2 50 72)"/><g transform="rotate(-2 50 72)">${words(it.title, 22, 64, 57, 17, { face: font.fell.smallCaps, max: 11.5, lines: 2, lead: 1, fill: '#2E2716' })}</g>` : ''}<path d="M62 47V24" stroke="#5B3A1E" stroke-width="2.6" stroke-linecap="round"/><path d="M62.6 23.4L83 29.6L62.6 37Z" fill="#C93A3F"/><path d="M62.6 23.4L83 29.6L62.6 31Z" fill="#E4625F"/><ellipse cx="65" cy="48" rx="6" ry="2" fill="#24160A" opacity=".3"/>`;
}

// Fells: the hill itself, carved, on its little stand.
function fell(it: Thing, big: boolean): string {
  const go = seeded(it.id);
  const px = 40 + go() * 20;
  const py = 13 + go() * 6;
  let l = 'M7 78';
  const pts: [number, number][] = [];
  let i;
  let k;
  for (i = 0; i < 5; i++) { k = i / 5; pts.push([8 + (px - 8) * (k + (go() - .5) * .06), 77 - (77 - py) * Math.pow(k, 1.12) - go() * 5]); }
  pts.push([px, py]);
  for (i = 1; i < 6; i++) { k = i / 5; pts.push([px + (92 - px) * (k + (i < 5 ? (go() - .5) * .06 : 0)), py + (77 - py) * Math.pow(k, .82) - (i < 5 ? go() * 4 : 0)]); }
  pts.forEach((p) => { l += `L${tenth(p[0])} ${tenth(p[1])}`; });
  const hill = `${l}L92 78Z`;
  const a = px + 3;
  const s1 = `M${tenth(px)} ${tenth(py)}L${tenth(a)} ${tenth(py + 13)}L${tenth(px - 4)} ${tenth(py + 24)}L${tenth(px + 6)} ${tenth(py + 38)}L${tenth(px - 1)} 78H92${pts.slice(6).reverse().map((p) => `L${tenth(p[0])} ${tenth(p[1])}`).join('')}Z`;
  const tones = [['#7E9A63', '#4F6A48'], ['#9A8A9E', '#665A74'], ['#A58F62', '#6F5C3D']][hash(it.id) % 3];
  const m = it.height;
  return `${shade(hill)}<path d="${hill}" fill="${tones[0]}"/><path d="${s1}" fill="${tones[1]}"/><path d="M${tenth(px - 9)} ${tenth(py + 14)}L${tenth(px)} ${tenth(py)}L${tenth(px + 9)} ${tenth(py + 11)}L${tenth(px + 4)} ${tenth(py + 10)}L${tenth(px + 1)} ${tenth(py + 15)}L${tenth(px - 3)} ${tenth(py + 11)}Z" fill="#F4F1E6"/><path d="M18 74Q30 62 36 48M28 76Q40 66 ${tenth(px - 8)} 46" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1.6" stroke-linecap="round"/><path d="M10 78Q24 70 40 77T74 74T91 78Z" fill="#5F7F4A"/>` +
    `<path d="M${tenth(px - 2.6)} ${tenth(py + .6)}h5.2l-1.2-2.2h-2.8zM${tenth(px - 1.4)} ${tenth(py - 1.6)}h2.8l-.6-1.4h-1.6z" fill="#4A443C"/>` +
    `<path d="M4 78H96L93.6 92H6.4Z" fill="#24160A" opacity=".24" transform="translate(1.8 2.8)"/><path d="M4 78H96L93.6 92H6.4Z" fill="#8C5A30"/><path d="M4 78H96L95.6 80.4H4.4Z" fill="#C08A55"/><path d="M${big ? 14 : 24} 81.6H${big ? 86 : 76}V90H${big ? 14 : 24}Z" fill="#E7C873"/>${big ? words(it.title + (m ? `  ${m} m` : ''), 15, 81.6, 70, 8.6, { face: font.barlow.bold, max: 8, lines: 1, min: 4, caps: true, fill: '#3A2A10' }) : ''}`;
}

// Gifts: wrapped, and a bow.
const PAPERS = [['#86A98D', '#4F6F58', '#FBF5E4', '#F1E8D2', '#B9AA88', 'dots'], ['#A4262C', '#5E1115', '#1E2C2A', '#EFDFBC', '#B39C6C', 'tartan'], ['#22315C', '#111A38', '#EFC765', '#E2B44F', '#987020', 'stars'], ['#E3A730', '#9A6A10', '#FFF4DB', '#2C3F78', '#152149', 'stripes'], ['#D9775F', '#94422F', '#F9E4CF', '#5F9C92', '#2F625A', 'dots'], ['#7A4B72', '#472642', '#F3D9C8', '#E2B44F', '#987020', 'stars']];
function gift(it: Thing): string {
  const [paper, deep, print, ribbon, edge, pattern] = PAPERS[hash(it.id) % PAPERS.length]!;
  const box = 'M8 30L92 27L90 88L10 90Z';
  let s = '';
  if (pattern === 'stripes') for (let i = 0; i < 12; i++) s += `<path d="M${i * 13 - 20} 24L${i * 13 - 44} 92" stroke="${print}" stroke-width="5"/>`;
  else if (pattern === 'tartan') for (let i = 0; i < 7; i++) s += `<path d="M${4 + i * 16} 24V92M0 ${28 + i * 16}H100" stroke="${print}" stroke-width="5.4" stroke-opacity=".55"/><path d="M${11 + i * 16} 24V92M0 ${35 + i * 16}H100" stroke="#F6E3B4" stroke-width="1"/>`;
  else {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 6; j++) {
        const [x, y] = [10 + i * 13 + (j % 2 ? 6 : 0), 32 + j * 11];
        s += pattern === 'dots'
          ? `<circle cx="${x}" cy="${y}" r="2.4" fill="${(i + j) % 4 ? print : '#F2AF97'}"/>`
          : `<path transform="translate(${x} ${y}) rotate(${i * 37 + j * 20})" d="M0-3.8L1-1.2L3.7-1.1L1.6 .6L2.3 3.2L0 1.7L-2.3 3.2L-1.6 .6L-3.7-1.1L-1-1.2Z" fill="${print}"/>`;
      }
    }
  }
  const bow = 'M50 30Q36 8 20 14T26 34Q38 38 50 30ZM50 30Q64 7 80 13T75 33Q62 38 50 30Z';
  return `${shade(box)}<defs><clipPath id="~g"><path d="${box}"/></clipPath><linearGradient id="~l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".24"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient></defs><path d="${box}" fill="${paper}"/>`
    + `<g clip-path="url(#~g)">${s}<path d="M0 78H100V96H0Z" fill="${deep}" opacity=".55"/><path d="M43.6 20H56.6V96H43.6Z" fill="${ribbon}"/><path d="M45 20V96" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/><path d="M56 20V96" stroke="${edge}" stroke-width="1.4"/><path d="M0 0H100V100H0Z" fill="url(#~l)"/></g>`
    + `<path d="M49 32Q40 42 32 54L38 53L41 58Q48 44 52 33ZM51 32Q60 42 70 52L64 52L62 58Q55 46 48 33Z" fill="${edge}"/><path d="${bow}" fill="#24160A" opacity=".25" transform="translate(1.6 3)"/><path d="${bow}" fill="${ribbon}"/><path d="M50 30Q38 18 26 20T30 31Q40 33 50 30ZM50 30Q62 17 74 19T70 31Q60 33 50 30Z" fill="${edge}"/>`
    + `<path d="M22 17Q28 12 38 18M78 16Q72 11 62 17" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"/><path d="M44 25Q50 21.6 56 25Q58 30 55.6 35Q50 38 44.4 35Q42 30 44 25Z" fill="${ribbon}" stroke="${edge}" stroke-width="1"/>`;
}

// Albums: the sleeve, and the record half out of it.
function sleeve(it: Thing, big: boolean): string {
  const h = hash(it.id);
  const c = it.colour ?? ['#D9573B', '#2F6F86', '#E0A83A', '#5B4A86', '#2C6B52'][h % 5];
  const ink = luminance(c) > .32 ? '#2A2017' : '#F6EBD2';
  const d = 'M6 12H76Q78 12 78 14V86Q78 88 76 88H6Q4 88 4 86V14Q4 12 6 12Z';
  return `<g transform="rotate(${h % 7 - 3} 50 50)"><circle cx="65" cy="54" r="34" fill="#24160A" opacity=".2"/><circle cx="63" cy="50" r="34" fill="#17171A"/><circle cx="63" cy="50" r="29" fill="none" stroke="#3A3A40" stroke-width="1"/><circle cx="63" cy="50" r="23" fill="none" stroke="#3A3A40" stroke-width="1"/><path d="M82 26A31 31 0 0 1 93 45" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2.4" stroke-linecap="round"/>${shade(d)}<path d="${d}" fill="${c}"/>${
    big ? words(it.title, 9, 16, 64, 34, { face: font.jost.bold, max: 14, lines: 3, fill: ink }) : ''}<circle cx="41" cy="${big ? 68 : 50}" r="${big ? 14 : 24}" fill="none" stroke="${ink}" stroke-width="${big ? 3 : 5}"/><circle cx="41" cy="${big ? 68 : 50}" r="${big ? 5 : 9}" fill="${ink}"/><path d="M74.6 14V86" stroke="#000" stroke-opacity=".22" stroke-width="2"/><path d="M6 13.4H75" stroke="#fff" stroke-opacity=".45" stroke-width="1.4"/></g>`;
}

// Everything else: a card from the box, with the list's own pencil drawing on it.
function card(it: Thing, big: boolean): string {
  const d = 'M7 16L93 14L94 84L8 87Z';
  const h = hash(it.id);
  return `<g transform="rotate(${h % 9 - 4} 50 50)">${shade(d)}<path d="${d}" fill="${it.stock}"/><path d="M8 32.4L93.2 30.6" stroke="#E5484D" stroke-width="1.6"/><path d="M8 46.4L93.4 44.8M8 59.6L93.6 58.2M8 72.8L93.8 71.4" stroke="#8FB2D6" stroke-opacity=".7" stroke-width="1"/>${
    big ? `${words(it.title, 12, 33, 76, 40, { face: font.caveat.bold, max: 19, lines: 3, lead: .84, fill: '#24305E' })}<g transform="translate(12 15.4) scale(.62)"><path d="${it.doodle}" fill="none" stroke="#1B1B1B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`
      : `<g transform="translate(16 32) scale(1.9)"><path d="${it.doodle}" fill="none" stroke="#24305E" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></g>`
    }<path d="M${big ? '68 76Q74 78 77 84Q82 70 94 62' : '64 60Q71 63 75 71Q82 50 97 40'}" fill="none" stroke="#2F7D5B" stroke-width="${big ? 4 : 5.4}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

const DRAWN: Record<Kind, (it: Thing, big: boolean) => string> = {
  ticket: film, pan, country, scarf, mat, vial, book, tool, plate, tape, map: sheet, fell, gift, sleeve, card,
};

/** The inside of an `<svg viewBox="0 0 100 100">`. */
export const drawn = (thing: Thing, big: boolean): string => DRAWN[thing.kind](thing, big);

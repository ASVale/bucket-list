/**
 * Small printed pictures, one for each sort of list: what is on a sticker in
 * the album and on the postcards and snapshots on the fridge.
 *
 * Each says only what the list is about (a fell, a pub, a pan on the hob),
 * never which one: the engine gives a title, not a likeness. Three printings
 * of each (`printing`: day, dusk, early) keep a page of them from repeating.
 * Flat inks and no gradients, as a cheap sticker is printed.
 */
import type { ReactNode } from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { Cast, ItemRef } from '@/core/wrapped';

import { Art, Part, type Box, type Told } from '../Card';

export type SceneTopic = NonNullable<Cast['topic']> | 'other';

/** What a list drawn as this object is nearly always about, for when the list itself cannot be asked. */
const BY_FORM: Partial<Record<ItemRef['formId'], SceneTopic>> = {
  'cinema-tickets': 'film',
  'end-credits': 'film',
  'tape-shelf': 'series',
  'beer-mats': 'pub',
  'water-vials': 'swim',
  'water-map': 'swim',
  'fridge-pad': 'diy',
  'shadow-board': 'diy',
  'date-due-slip': 'book',
  'bedside-books': 'book',
  'the-hob': 'recipe',
  'chalkboard-menu': 'restaurant',
  'table-map': 'restaurant',
  'world-map': 'country',
  'departure-board': 'country',
  'scarf-rail': 'ground',
  'fell-skyline': 'walk',
  'contour-map': 'walk',
  'parcel-pile': 'gift',
};

/** What each list of the year is about, by its id. */
export function topicsOf(wrapped: Told): (thing: ItemRef) => SceneTopic {
  const known = new Map<string, SceneTopic>();
  const learn = (cast: Cast | undefined) => {
    if (cast?.topic) known.set(cast.collectionId, cast.topic);
  };
  for (const { stat } of wrapped.candidates) {
    learn(stat.cast);
    if (stat.kind === 'top-list') for (const { cast } of stat.data.lists) learn(cast);
  }
  for (const { cast } of wrapped.summary.topLists) learn(cast);
  return ({ collectionId, formId }) => known.get(collectionId) ?? BY_FORM[formId] ?? 'other';
}

/** The sizes the pictures are drawn at. */
export const SCENE: Box = [0, 0, 110, 118];

/** Sky, haze at the horizon, sun. */
const SKIES = [
  ['#BBDCE9', '#EAF0E2', '#FFF6D8'],
  ['#EFAE80', '#F9DFA9', '#F07F36'],
  ['#8FAFD2', '#F2CDBF', '#FFE6BE'],
] as const;

/** One printed picture, filling `box` (cropped evenly when the box is another shape). */
export function Scene({ topic, printing = 0, box }: { topic: SceneTopic; printing?: number; box: Box }) {
  const [, , w, h] = box;
  // Cover, not stretch: the middle of the picture is what matters in all of them.
  const k = Math.max(w / 110, h / 118);
  const view: Box = [(110 - w / k) / 2, (118 - h / k) / 2, w / k, h / k];
  return (
    <Part box={box} view={view} clip>
      <Art>{DRAWN[topic]((printing % 3) as 0 | 1 | 2)}</Art>
    </Part>
  );
}

const crowd = (y: number, step: number, seed: number) => Array.from({ length: Math.floor(110 / step) + 1 }, (_, at) => `M${(at * step + ((at * 7 + seed) % 3) * 0.4).toFixed(1)} ${y}h.01`).join('');

const DRAWN: Record<SceneTopic, (v: 0 | 1 | 2) => ReactNode> = {
  walk(v) {
    const [sky, haze, sun] = SKIES[v];
    const [far, mid, near, lit] = [
      ['#9DB6BC', '#6F9179', '#47704F', '#7FA264'],
      ['#B98A83', '#8A6555', '#5E4A3C', '#C98B4A'],
      ['#A7A9C6', '#75849A', '#4B6470', '#93A58E'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={sky} />
        <Rect y={34} width={110} height={34} fill={haze} opacity={0.75} />
        <Circle cx={84} cy={27} r={9} fill={sun} />
        <Path d="M12 24q4-4 8 0q4-4 8 0M31 17q3-3 6 0q3-3 6 0" stroke="#3B4A4F" strokeWidth={1.1} fill="none" strokeLinecap="round" />
        <Path d="M0 62l14-13 12 6 17-21 15 15 11-7 20 19 11-6 10 8v30H0z" fill={far} />
        <Path d="M0 82l18-11 13 5 28-34 21 27 9-3 21 17v35H0z" fill={mid} />
        <Path d="M59 42l-13 16 7-2 3 10 8-9 5 13 11-1z" fill={lit} opacity={0.85} />
        <Path d="M59 42l4 15 6 12 11 0z" fill="#1E2C2A" opacity={0.16} />
        {/* A cairn on the top. */}
        <Path d="M55.500 42h7l-1.500-3h-4zM57 39h4l-1-2.600h-2z" fill="#4A4A45" />
        <Path d="M0 98q26-13 56-7t54-8v35H0z" fill={near} />
        <Path d="M0 98q26-13 56-7t54-8" stroke={lit} strokeWidth={1.4} fill="none" />
        <Path d="M22 118q2-13 20-16t11-12-6-14 12-32" stroke="#F3E7C6" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {/* A dry-stone wall. */}
        <Path d="M66 118l8-18 36-7v9l-30 6-5 10z" fill="#8C8A7E" />
        <Path d="M74 100l36-7M71 107l8-3 31-6M78 99l-2 5M86 97.500l-1 5M95 96l-1 5M103 94.300l0 5M82 103l-1 4M91 101.500l0 4M100 100l0 4" stroke="#54544B" strokeWidth={0.9} fill="none" />
        <Path d="M6 113l2-8 2 8zM13 116l2-9 2 9zM40 114l2-7 2 7z" fill={lit} />
      </>
    );
  },
  swim(v) {
    const [sky, haze, sun] = SKIES[v];
    const [hill, water, deep, glint] = [
      ['#6E9A84', '#3D97A6', '#22707F', '#D3F0EE'],
      ['#8C5F58', '#C98163', '#7D4B56', '#FFE2B0'],
      ['#6E83A4', '#6C9DB8', '#3D6D8C', '#FBE4DA'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={sky} />
        <Rect y={24} width={110} height={30} fill={haze} opacity={0.8} />
        <Circle cx={30} cy={30} r={9.500} fill={sun} />
        <Path d="M0 46l16-9 20 8 24-17 22 14 14-6 14 8v14H0z" fill={hill} />
        <Path d="M60 28l-9 11 7-1 4 8 6-7 14 3z" fill="#fff" opacity={0.16} />
        <Rect y={54} width={110} height={64} fill={water} />
        <Path d="M0 54h110v2.400H0z" fill={glint} opacity={0.65} />
        <Path d="M0 82q28-7 58 0t52-2v38H0z" fill={deep} />
        <Path d="M20 60h20M22 64h15M25 68h9M27 72h4" stroke={sun} strokeWidth={1.7} strokeLinecap="round" opacity={0.85} />
        <Path d="M6 76h13M50 66h18M42 88h15M10 100h20M76 74h16M26 110h13" stroke={glint} strokeWidth={1.2} strokeLinecap="round" opacity={0.6} />
        {/* The jetty, with a towel left on it. */}
        <Path d="M59 118l13-41h15l23 28v13z" fill="#A97A48" />
        <Path d="M72 77h15M70 83.500h22.500M68 91h30M65.500 99h39M62.500 108h47.500" stroke="#5E3E1E" strokeWidth={1.2} />
        <Path d="M72 77l-13 41" stroke="#5E3E1E" strokeWidth={1.6} />
        <Path d="M71 70h3.400v14H71zM86 70h3.400v14H86z" fill="#6D4A26" />
        <Path d="M71 70h3.400v2H71zM86 70h3.400v2H86z" fill="#E7C796" />
        <Path d="M74 93l19-1 7 11-23 1.500z" fill="#F7F1E1" />
        <Path d="M75.200 95.500l19.500-1.100M76.300 100.200l22-1.300" stroke="#C8312F" strokeWidth={1.900} />
        {/* Rings where somebody has just gone in. */}
        <Ellipse cx={34} cy={93} rx={15} ry={4} fill="none" stroke={glint} strokeWidth={1.2} opacity={0.9} />
        <Ellipse cx={34} cy={93} rx={8} ry={2.100} fill="none" stroke={glint} strokeWidth={1.2} opacity={0.9} />
      </>
    );
  },
  country(v) {
    const [sky, haze, sun] = SKIES[v];
    return (
      <>
        {/* From a window seat. */}
        <Rect width={110} height={118} fill="#E9E4D8" />
        <Path d="M0 0h110v118H0z" fill="#D9D2C1" opacity={0.5} />
        <Rect x={11} y={7} width={88} height={106} rx={33} fill="#F7F4EB" />
        <Rect x={11} y={7} width={88} height={106} rx={33} fill="none" stroke="#B9B09A" strokeWidth={1.2} />
        <Path d="M22 40q0-24 24-24h18q24 0 24 24v38q0 26-24 26H46q-24 0-24-26z" fill={sky} />
        <Path d="M22 58h66v14H22z" fill={haze} opacity={0.9} />
        <Circle cx={68} cy={42} r={8} fill={sun} />
        <Path d="M22 71h66v7q0 26-24 26H46q-24 0-24-26z" fill={['#2F86A5', '#8A5A6C', '#5583A8'][v]} />
        <Path d="M22 80q10-6 17-2t13 1 9 8 13 3 8 8q-7 6-18 6H46q-24 0-24-24z" fill={['#8FB06B', '#B77B4B', '#8DA38B'][v]} />
        <Path d="M22 80q10-6 17-2t13 1 9 8 13 3 8 8" stroke="#F6EBC8" strokeWidth={1.6} fill="none" />
        <Path d="M28 90q7-3 12 0t10 6M35 99q8-3 15 1" stroke="#fff" strokeOpacity={0.4} strokeWidth={1} fill="none" />
        <Path d="M27 50q1-6 7-5 3-6 9-3 6-2 6 5 4 0 4 3zM62 63q1-4 5-3 3-4 7-2 5-1 5 3 3 0 3 2z" fill="#fff" opacity={0.92} />
        {/* The wing. */}
        <Path d="M88 77l-44 9-3-2.500 39-15.500 8-1z" fill="#DDE2E4" />
        <Path d="M88 77l-44 9-3-2.500 47-11.500z" fill="#9BA6AC" />
        <Path d="M44 84l-6-7 3.500-.5 6.500 6z" fill="#C8312F" />
        <Path d="M22 40q0-24 24-24h18q24 0 24 24v38q0 26-24 26H46q-24 0-24-26z" fill="none" stroke="#A79E88" strokeWidth={2.600} />
        <Path d="M24 40q0-22 22-22h18q22 0 22 22" fill="none" stroke="#5F584A" strokeOpacity={0.35} strokeWidth={2} />
        <Path d="M32 34l10-12M30 48l22-27" stroke="#fff" strokeOpacity={0.35} strokeWidth={2.600} strokeLinecap="round" />
      </>
    );
  },
  ground(v) {
    const sky = ['#8FC0DA', '#20304F', '#C98A78'][v];
    return (
      <>
        <Rect width={110} height={118} fill={sky} />
        <Rect y={26} width={110} height={20} fill="#fff" opacity={0.12} />
        {/* Two floodlights. */}
        <Path d="M13 56V18M97 56V18M10 56l6-38M16 56l-6-38M94 56l6-38M100 56l-6-38" stroke="#2C3236" strokeWidth={1.2} />
        <Path d="M4 9h18v11H4zM88 9h18v11H88z" fill="#2C3236" />
        <Path d="M7 12h.01M11 12h.01M15 12h.01M19 12h.01M7 17h.01M11 17h.01M15 17h.01M19 17h.01M91 12h.01M95 12h.01M99 12h.01M103 12h.01M91 17h.01M95 17h.01M99 17h.01M103 17h.01" stroke="#FFF6CC" strokeWidth={3} strokeLinecap="round" />
        {v === 1 ? <Path d="M13 14L0 60h44zM97 14L66 60h44z" fill="#FFF6CC" opacity={0.13} /> : null}
        {/* The stand. */}
        <Path d="M6 38l98 0 6 9H0z" fill="#7A2230" />
        <Path d="M6 38h98l1.400 2H4.600z" fill="#fff" opacity={0.35} />
        <Path d="M0 47h110v26H0z" fill="#3A2A2E" />
        <Path d={crowd(52, 4.1, 1)} stroke="#F0C9A8" strokeWidth={2.800} strokeLinecap="round" />
        <Path d={crowd(57, 4.300, 2)} stroke="#B3343F" strokeWidth={3} strokeLinecap="round" />
        <Path d={crowd(62, 4.200, 0)} stroke="#F3E7D0" strokeWidth={3} strokeLinecap="round" />
        <Path d={crowd(67, 4.400, 1)} stroke="#6FA6C8" strokeWidth={3} strokeLinecap="round" />
        <Path d="M22 47v26M55 47v26M88 47v26" stroke="#1D1619" strokeWidth={1.4} />
        <Path d="M0 71h110v6H0z" fill="#F4EFE0" />
        <Path d="M4 74h20M30 74h14M50 74h22M78 74h12M95 74h12" stroke="#7A2230" strokeWidth={2} />
        {/* The pitch, mown in stripes. */}
        <Path d="M0 77h110v41H0z" fill="#4C9950" />
        <Path d="M14 77h14l-12 41h-24zM42 77h13v41H34zM69 77h13l16 41H79zM96 77h14v28z" fill="#3E8644" />
        <Path d="M0 84h110M30 84q3 14 25 14t25-14" stroke="#F6F6EC" strokeWidth={1.4} fill="none" />
        {/* The goal and the ball. */}
        <Path d="M38 86V62h34v24" stroke="#fff" strokeWidth={2} fill="none" />
        <Path d="M42 62v23M46 62v23M50 62v23M54 62v23M58 62v23M62 62v23M66 62v23M69 62v23M39 67h32M39 72h32M39 77h32M39 82h32" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.6} />
        <Circle cx={55} cy={105} r={5.500} fill="#FBFAF3" />
        <Path d="M55 101.500l3 2.200-1.200 3.500h-3.600l-1.200-3.500zM50.500 104.500l1.500-.8M59.500 104.500l-1.500-.8M53 107.500l-1 2.200M57 107.500l1 2.200" stroke="#26282B" strokeWidth={0.9} fill="#26282B" />
        <Ellipse cx={56} cy={111.500} rx={6} ry={1.200} fill="#1C3A1F" opacity={0.4} />
      </>
    );
  },
  pub(v) {
    const [wall, panel, light] = [
      ['#27483D', '#1B342C', '#F2D79A'],
      ['#5A2530', '#421923', '#F6C978'],
      ['#2E3F5C', '#212E45', '#F2DDB0'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={wall} />
        <Path d="M8 6h42v58H8zM60 6h42v58H60z" fill={panel} />
        <Path d="M11 9h36v52H11zM63 9h36v52H63z" fill={light} opacity={0.88} />
        <Path d="M29 9v52M11 35h36M81 9v52M63 35h36" stroke={panel} strokeWidth={2} />
        <Path d="M11 9h36l-36 40zM63 9h22L63 34z" fill="#fff" opacity={0.25} />
        {/* The bar, and a towel over it. */}
        <Rect y={84} width={110} height={34} fill="#5B351C" />
        <Rect y={78} width={110} height={9} fill="#9A6233" />
        <Rect y={78} width={110} height={2} fill="#E2AF74" />
        <Path d="M12 118V94h26v24M46 118V94h26v24M80 118V94h26v24" stroke="#3A200F" strokeWidth={1.600} fill="none" />
        <Path d="M68 84h34v22H68z" fill="#F3EBD6" />
        <Path d="M68 89h34M68 101h34" stroke="#A3162A" strokeWidth={2.400} />
        {/* A hand pump. */}
        <Path d="M82 80V62h6v18z" fill="#C9A04A" />
        <Path d="M83.200 80V62h1.400v18z" fill="#FFF0BC" />
        <Path d="M82.500 62q-3-16 0-32 2.500-4 5 0 3 16 0 32z" fill="#7A2230" />
        <Path d="M83.500 60q-2-14 0-28" stroke="#fff" strokeOpacity={0.45} strokeWidth={1} fill="none" />
        <Path d="M82 38h6M82 41h6" stroke="#E7C873" strokeWidth={1} />
        <Path d="M79 78h12v3H79z" fill="#8C661C" />
        {/* The pint. */}
        <Ellipse cx={39} cy={81.500} rx={18} ry={2.600} fill="#2A1509" opacity={0.55} />
        <Path d="M24 32h30l-3.500 49h-23z" fill="#FBF3DF" opacity={0.4} />
        <Path d="M25 41h28l-3 38.500H28z" fill={v === 1 ? '#4A1D0C' : '#C57A1C'} />
        <Path d="M27 60h24.500l-1.500 19.500H28.200z" fill={v === 1 ? '#2D0F06' : '#A85D12'} opacity={0.7} />
        <Path d="M24 33q3-5 8-3 4-4 8-1 6-3 9 1 5 0 5 4l-.6 8q-4 3-8 0-5 4-9 0-5 3-12-1z" fill="#FFF8E6" />
        <Path d="M29 46l2 30" stroke="#fff" strokeOpacity={0.55} strokeWidth={2.400} strokeLinecap="round" />
        <Path d="M40 52h.01M44 60h.01M38 66h.01M45 71h.01M41 74h.01" stroke="#FFE7A8" strokeWidth={1.700} strokeLinecap="round" />
      </>
    );
  },
  film(v) {
    const [drape, dark, screen] = [
      ['#A3162A', '#6E0F1D', '#F7EFD6'],
      ['#2C4A8A', '#1A2F5E', '#F3E9D0'],
      ['#1F6B57', '#12463A', '#F6EBCB'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill="#1A1216" />
        <Rect x={16} y={20} width={78} height={50} fill={screen} />
        {/* Something is on: a countdown leader. */}
        <Circle cx={55} cy={45} r={19} fill="none" stroke="#3A2E28" strokeWidth={1.200} />
        <Circle cx={55} cy={45} r={15.500} fill="none" stroke="#3A2E28" strokeWidth={0.8} />
        <Path d="M16 45h78M55 20v50" stroke="#3A2E28" strokeWidth={0.7} />
        <Path d="M55 45V26a19 19 0 0 1 18 14z" fill="#3A2E28" opacity={0.28} />
        <Path d="M49.500 38.500q5.500-5.500 10.500-1 3 4.500-4.500 7 8 1 6.500 7-3.500 6.500-12.500 2" stroke="#1D1613" strokeWidth={3.200} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {/* The curtains. */}
        <Path d="M0 8h24q1 34-9 63H0zM110 8H86q-1 34 9 63h15z" fill={drape} />
        <Path d="M5 10v60M11 10q1 34-3 61M17 10q1 32-6 61M105 10v60M99 10q-1 34 3 61M93 10q-1 32 6 61" stroke={dark} strokeWidth={2} fill="none" />
        <Path d="M0 4h110v12q-7 7-14 0-7 7-14 0-7 7-13.500 0-7 7-13.500 0-7 7-14 0-7 7-13.500 0-7 7-14 0-7 7-13.500 0z" fill={drape} />
        <Path d="M0 15q7 7 13.500 0 7 7 14 0 7 7 13.500 0 7 7 14 0 7 7 13.500 0 7 7 13.500 0 7 7 14 0 7 7 14 0" stroke="#E7C873" strokeWidth={1.700} fill="none" />
        <Path d="M0 70h110v6H0z" fill="#3B2320" />
        <Path d="M18 70l-18 48h110L92 70z" fill={screen} opacity={0.1} />
        {/* The seats, all empty. */}
        <Path d="M-4 99v-9q0-7 7-7h10q7 0 7 7v9zM24 99v-9q0-7 7-7h10q7 0 7 7v9zM52 99v-9q0-7 7-7h10q7 0 7 7v9zM80 99v-9q0-7 7-7h10q7 0 7 7v9z" fill={dark} />
        <Path d="M1 86q2-2 4-2h7M29 86q2-2 4-2h7M57 86q2-2 4-2h7M85 86q2-2 4-2h7" stroke="#fff" strokeOpacity={0.35} strokeWidth={1} fill="none" />
        <Path d="M-20 122v-14q0-9 9-9h12q9 0 9 9v14zM14 122v-14q0-9 9-9h12q9 0 9 9v14zM48 122v-14q0-9 9-9h12q9 0 9 9v14zM82 122v-14q0-9 9-9h12q9 0 9 9v14z" fill={drape} />
        <Path d="M19 104q2-3 5-3h9M53 104q2-3 5-3h9M87 104q2-3 5-3h9" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.200} fill="none" />
      </>
    );
  },
  series(v) {
    const [paper, motif, glow] = [
      ['#E9C46A', '#D9A93F', '#BFE3EA'],
      ['#C9734F', '#B25F3E', '#F8E2AE'],
      ['#7FA79B', '#6B9488', '#F2D3C8'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={paper} />
        <Path d="M10 10q6-8 12 0-6 8-12 0zM40 10q6-8 12 0-6 8-12 0zM70 10q6-8 12 0-6 8-12 0zM100 10q6-8 12 0-6 8-12 0zM25 26q6-8 12 0-6 8-12 0zM55 26q6-8 12 0-6 8-12 0zM85 26q6-8 12 0-6 8-12 0zM-5 26q6-8 12 0-6 8-12 0zM10 42q6-8 12 0-6 8-12 0zM100 42q6-8 12 0-6 8-12 0zM-5 58q6-8 12 0-6 8-12 0zM-5 58q6-8 12 0M100 74q6-8 12 0-6 8-12 0z" fill={motif} />
        <Rect y={98} width={110} height={20} fill="#7A4E2C" />
        <Rect y={98} width={110} height={1.600} fill="#D9A873" />
        {/* The set, on its legs. */}
        <Path d="M55 32L38 10M55 32l15-24" stroke="#3B3B3E" strokeWidth={1.600} strokeLinecap="round" />
        <Circle cx={38} cy={10} r={2} fill="#3B3B3E" />
        <Circle cx={70} cy={8} r={2} fill="#3B3B3E" />
        <Path d="M26 92l-6 18h4l7-18zM84 92l6 18h-4l-7-18z" fill="#3E2412" />
        <Rect x={15} y={32} width={80} height={62} rx={7} fill="#6B3F1F" />
        <Rect x={15} y={32} width={80} height={62} rx={7} fill="none" stroke="#3E2412" strokeWidth={1.200} />
        <Path d="M20 34h70" stroke="#E0A56B" strokeWidth={1.200} />
        <Path d="M24 43q22-4 46 0 3 20 0 41-24 4-46 0-3-21 0-41z" fill="#1E2A2E" />
        <Path d="M27 46q20-3 40 0 2.500 17 0 35-20 3-40 0-2.500-18 0-35z" fill={glow} />
        <Path d="M41 54l17 9.500L41 73z" fill="#1E2A2E" opacity={0.85} />
        <Path d="M29 48q12-2.500 25-1.500L30 74q-2-13-1-26z" fill="#fff" opacity={0.3} />
        <Circle cx={83} cy={49} r={4.600} fill="#E7C873" />
        <Circle cx={83} cy={62} r={4.600} fill="#E7C873" />
        <Path d="M83 45.500v3.500M83 62l3-2" stroke="#4A2D13" strokeWidth={1.400} strokeLinecap="round" />
        <Path d="M78 73h10M78 77h10M78 81h10M78 85h10" stroke="#3E2412" strokeWidth={1.400} />
      </>
    );
  },
  book(v) {
    const [wall, shade, cloth] = [
      ['#35544C', '#F6D58A', '#A3343B'],
      ['#3B2F52', '#F3C06B', '#2F6B77'],
      ['#5C3A32', '#F6DFA6', '#3D5A8A'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={wall} />
        {/* Lamplight. */}
        <Path d="M16 36L-14 96h124L48 36z" fill={shade} opacity={0.22} />
        <Circle cx={32} cy={34} r={30} fill={shade} opacity={0.16} />
        <Path d="M22 14h21l8 23H14z" fill={shade} />
        <Path d="M14 37h37l-1-3.500H15.200z" fill="#fff" opacity={0.5} />
        <Path d="M31 37h3v46h-3z" fill="#C9A04A" />
        <Ellipse cx={32.500} cy={85} rx={12} ry={3.400} fill="#8C661C" />
        <Path d="M42 37v11" stroke="#E7C873" strokeWidth={0.9} />
        <Circle cx={42} cy={49.500} r={1.700} fill="#E7C873" />
        {/* The bedside, three books and the one being read. */}
        <Rect y={86} width={110} height={32} fill="#7A4A26" />
        <Rect y={86} width={110} height={2.200} fill="#DCA566" />
        <Path d="M56 76h46v10H56z" fill="#D9A441" />
        <Path d="M60 67h44v9H60z" fill={cloth} />
        <Path d="M57 59h42v8H57z" fill="#E9DFC4" />
        <Path d="M61 76v10M65 76v10M65 67v9M68.500 67v9M62 59v8" stroke="#1D1613" strokeOpacity={0.35} strokeWidth={1.200} />
        <Path d="M75 81h16M78 71.500h16M72 63h16" stroke="#1D1613" strokeOpacity={0.45} strokeWidth={1.400} />
        <Path d="M48 59q15-13 30-5 15-8 30 5l-3 1.500q-14-7-27-1-14-6-27 1z" fill={cloth} />
        <Path d="M51 57q14-11 27-4 13-7 27 4-14-5-27 1-13-6-27-1z" fill="#FBF6E6" />
        <Path d="M78 53.200v5" stroke="#8A7F66" strokeWidth={1} />
        <Path d="M57 53.500q8-4 17-1.500M82 52q9-2.500 17 1.500" stroke="#A79D86" strokeWidth={0.8} fill="none" />
        {/* A mug. */}
        <Path d="M8 88h15v16q0 4-4 4h-7q-4 0-4-4z" fill="#F3EBD6" />
        <Path d="M23 92q7 0 7 5t-7 5" stroke="#F3EBD6" strokeWidth={2.400} fill="none" />
        <Path d="M8 94h15" stroke={cloth} strokeWidth={2.400} />
        <Ellipse cx={15.500} cy={88} rx={7.500} ry={1.800} fill="#5B351C" />
      </>
    );
  },
  album(v) {
    const [top, label, mat] = [
      ['#B0713A', '#D4432F', '#26282B'],
      ['#E3DCC8', '#2E78B7', '#3A3230'],
      ['#6B3F2A', '#E9B429', '#22262A'],
    ][v];
    return (
      <>
        {/* A turntable from above. */}
        <Rect width={110} height={118} fill={['#DDC9A0', '#54716B', '#C98B5E'][v]} />
        <Rect x={5} y={12} width={104} height={98} rx={4} fill="#1D1613" opacity={0.3} />
        <Rect x={3} y={8} width={104} height={98} rx={4} fill={top} />
        <Path d="M3 26q40-8 104-2M3 50q30 8 104 0M3 78q50-10 104 2" stroke="#000" strokeOpacity={0.08} strokeWidth={2} fill="none" />
        <Path d="M6 9.500h98" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.200} />
        <Circle cx={47} cy={58} r={42} fill={mat} />
        <Circle cx={47} cy={58} r={39.500} fill="#141416" />
        {[36, 32, 28, 24, 20].map((r) => (
          <Circle key={r} cx={47} cy={58} r={r} fill="none" stroke="#3C3C41" strokeWidth={0.8} />
        ))}
        <Path d="M47 58L22 28a39 39 0 0 1 16-8zM47 58l26 30a39 39 0 0 1-17 8z" fill="#fff" opacity={0.11} />
        <Circle cx={47} cy={58} r={14.500} fill={label} />
        <Path d="M39 53h16M41 64h12" stroke="#fff" strokeOpacity={0.75} strokeWidth={1.400} />
        <Circle cx={47} cy={58} r={11.500} fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={0.7} />
        <Circle cx={47} cy={58} r={1.900} fill="#F3EBD6" />
        {/* The arm. */}
        <Circle cx={95} cy={24} r={8.500} fill="#8F969B" />
        <Circle cx={95} cy={24} r={5} fill="#E9EDEE" />
        <Path d="M95 24q1 34-8 48l-14 11" stroke="#59606A" strokeWidth={3.600} fill="none" strokeLinecap="round" transform="translate(1.200 1.800)" opacity={0.4} />
        <Path d="M95 24q1 34-8 48l-14 11" stroke="#D5DADC" strokeWidth={2.800} fill="none" strokeLinecap="round" />
        <Path d="M69 80l8-5 4 6-8 6z" fill="#26282B" />
        <Circle cx={94} cy={94} r={5.500} fill="#E9EDEE" />
        <Path d="M94 90v4" stroke="#3B3B3E" strokeWidth={1.600} strokeLinecap="round" />
      </>
    );
  },
  recipe(v) {
    const [tile, line, pan] = [
      ['#F0EBDC', '#D2C9B2', '#C8412F'],
      ['#8FB3AE', '#76999A', '#E2A72E'],
      ['#F0CDB0', '#DBB292', '#2F5F7E'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={tile} />
        <Path d="M0 20h110M0 41h110M0 62h110M18 0v20M46 0v20M74 0v20M102 0v20M4 20v21M32 20v21M60 20v21M88 20v21M18 41v21M46 41v21M74 41v21M102 41v21M4 62v21M32 62v21M60 62v21M88 62v21" stroke={line} strokeWidth={1.400} />
        {/* Steam. */}
        <Path d="M38 38q-7-8 0-15t0-15M56 36q-7-8 0-15t0-15M74 38q-7-8 0-15t0-15" stroke="#fff" strokeOpacity={0.9} strokeWidth={3.600} fill="none" strokeLinecap="round" />
        {/* The pan, with a spoon in it. */}
        <Path d="M70 50l25-33 4.500 3.500L77 52z" fill="#B98246" />
        <Path d="M71 49l25-32" stroke="#EBC48E" strokeWidth={1.200} />
        <Path d="M14 58q-10-1-10 5t11 6zM98 58q10-1 10 5t-11 6z" fill="none" stroke={pan} strokeWidth={4} />
        <Path d="M13 50h86l-3 36q-1 6-8 6H24q-7 0-8-6z" fill={pan} />
        <Path d="M13 50h86l-.8 8H13.800z" fill="#000" opacity={0.16} />
        <Path d="M22 60q0 18 4 26" stroke="#fff" strokeOpacity={0.5} strokeWidth={3} fill="none" strokeLinecap="round" />
        <Ellipse cx={56} cy={50} rx={43} ry={6} fill="#F6EFDD" />
        <Ellipse cx={56} cy={50.600} rx={39} ry={4.600} fill="#C4561D" />
        <Path d="M30 50q4-2 8 0M46 52.500q5-2 9 0M64 49.500q4-2 8 0" stroke="#F2A93B" strokeWidth={1.500} fill="none" strokeLinecap="round" />
        <Path d="M42 48.500l3-1.500 1 2zM60 52.500l3.500-1 .5 2zM78 51.500l3-1.500 1 2z" fill="#4B8A3B" />
        {/* The ring under it. */}
        <Path d="M22 104q3-6 0-10 6 3 6 10zM36 104q3-7 0-11 6 4 6 11zM50 104q3-7 0-11 6 4 6 11zM64 104q3-7 0-11 6 4 6 11zM78 104q3-6 0-10 6 3 6 10z" fill="#3E8FD0" />
        <Path d="M25 104q1-3 0-5 3 2 3 5zM39 104q1-3 0-5 3 2 3 5zM53 104q1-3 0-5 3 2 3 5zM67 104q1-3 0-5 3 2 3 5zM81 104q1-3 0-5 3 2 3 5z" fill="#CDEBFA" />
        <Path d="M0 104h110v14H0z" fill="#2A2C2F" />
        <Path d="M0 104h110v1.800H0z" fill="#7C8388" />
        <Path d="M12 104l5-7h78l5 7" stroke="#17181A" strokeWidth={2.400} fill="none" />
      </>
    );
  },
  restaurant(v) {
    const [night, wall, cloth] = [
      ['#27395A', '#7E3B2E', '#C8312F'],
      ['#4B2F55', '#2F4E4A', '#2E6E9E'],
      ['#1F3F46', '#A2703A', '#2F7D5B'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={wall} />
        <Path d="M14 8h52v48H14z" fill="#F0E2C2" />
        <Path d="M18 12h21v40H18zM42 12h20v40H42z" fill={night} />
        <Path d="M24 18h.01M33 25h.01M48 17h.01M57 22h.01M52 30h.01M28 34h.01" stroke="#FFF1C4" strokeWidth={1.800} strokeLinecap="round" />
        <Path d="M18 45l7-6 6 5 8-7v15H18zM42 52V40l8 5 6-7 6 6v8z" fill="#141A24" />
        {/* The candle in its bottle. */}
        <Circle cx={81} cy={27} r={22} fill="#FFDFA0" opacity={0.2} />
        <Circle cx={81} cy={27} r={12} fill="#FFDFA0" opacity={0.3} />
        <Path d="M81 15q6 8 0 13-6-5 0-13z" fill="#FFB53B" />
        <Path d="M81 20q2.600 4 0 7-2.600-3 0-7z" fill="#FFF6D0" />
        <Path d="M78.500 29h5v13h-5z" fill="#FBF3DF" />
        <Path d="M78 41h6v10q7 4 7 12v14H71V63q0-8 7-12z" fill="#2F5B3E" />
        <Path d="M75 62q0-6 4-8" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.700} fill="none" strokeLinecap="round" />
        <Path d="M77.500 40q1 9 2.500 9t1-5 2.500 0 1.500-4z" fill="#FBF3DF" />
        {/* The table: gingham. */}
        <Path d="M0 76h110v42H0z" fill="#FBF6E8" />
        <Path d="M6 76v42M18 76v42M30 76v42M42 76v42M54 76v42M66 76v42M78 76v42M90 76v42M102 76v42" stroke={cloth} strokeOpacity={0.5} strokeWidth={6} />
        <Path d="M0 82h110M0 94h110M0 106h110" stroke={cloth} strokeOpacity={0.5} strokeWidth={6} />
        <Ellipse cx={44} cy={97} rx={31} ry={12.500} fill="#1D1613" opacity={0.22} />
        <Ellipse cx={43} cy={95} rx={31} ry={12.500} fill="#FFFDF6" />
        <Ellipse cx={43} cy={95} rx={21} ry={7.800} fill="none" stroke="#C9C0AB" strokeWidth={1.100} />
        <Path d="M30 95q5-8 13-6t12 5q-3 6-12 5.500T30 95z" fill="#D98A3B" />
        <Path d="M33 93q6-4 14 0M38 97q5-2 10 0" stroke="#8E4A12" strokeWidth={1.100} fill="none" />
        <Path d="M54 90l5-3 1 5z" fill="#4B8A3B" />
        <Path d="M6 84v24M3.500 84v7q2.500 3 5 0v-7" stroke="#8F969B" strokeWidth={1.700} fill="none" strokeLinecap="round" />
        <Path d="M81 108V84q5 4 4 13h-4" stroke="#8F969B" strokeWidth={1.700} fill="#C9CED1" strokeLinejoin="round" />
        {/* A glass. */}
        <Path d="M92 62h14q1 14-5.500 16v12h5v2h-13v-2h5V78Q91 76 92 62z" fill="#fff" opacity={0.6} />
        <Path d="M92.600 68h12.800q-.4 8.500-6.400 8.500T92.600 68z" fill="#8E1F2B" />
      </>
    );
  },
  diy(v) {
    const [board, paint, handle] = [
      ['#D8B179', '#2E78B7', '#D4432F'],
      ['#A9BDB4', '#E2882E', '#E9B429'],
      ['#C9917A', '#3C9A5F', '#2E5E9A'],
    ][v];
    const holes = [10, 24, 38, 52, 66, 80].map((y) => `M8 ${y}h.01M22 ${y}h.01M36 ${y}h.01M50 ${y}h.01M64 ${y}h.01M78 ${y}h.01M92 ${y}h.01M106 ${y}h.01`).join('');
    return (
      <>
        <Rect width={110} height={118} fill={board} />
        <Path d={holes} stroke="#3A2A18" strokeOpacity={0.45} strokeWidth={2.600} strokeLinecap="round" />
        {/* A hammer on its hook, and a spanner. */}
        <G transform="translate(2.500 3)" opacity={0.22}>
          <Path d="M24 27h7v52h-7zM10 14h28q6 0 8 7l-6 1q-2-2-5 0v5H18q-4 0-8-3z" fill="#1D1613" />
        </G>
        <Path d="M24.500 26h6l1 50q-4 5-8 0z" fill={handle} />
        <Path d="M25.500 28h1.600l-.4 46" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.200} fill="none" />
        <Path d="M10 14h26q7 0 10 8l-7 0q-2-2-5 0v5H18q-4 0-8-3z" fill="#7C8388" />
        <Path d="M10 14h26q4 0 6.500 2.500H10z" fill="#D5DADC" />
        <Path d="M55 10q-7 1-6 9 1 4 5 5l3 33q-4 2-4 7 1 7 8 7 7-1 7-8-1-4-5-5l-3-33q4-3 4-7-1-6-5-7l1 8-4 1z" fill="#9BA3A8" />
        <Path d="M57 26l3 30" stroke="#fff" strokeOpacity={0.6} strokeWidth={1.400} />
        {/* The bench, a pot of paint and a brush. */}
        <Path d="M0 98h110v20H0z" fill="#8A5C33" />
        <Path d="M0 98h110v2.200H0z" fill="#E7BC86" />
        <Path d="M10 108h40M62 112h38M4 114h20" stroke="#5B371B" strokeWidth={1.200} opacity={0.6} />
        <Path d="M70 62h32v38q-16 5-32 0z" fill="#C9CED1" />
        <Path d="M70 70h32v20q-16 4-32 0z" fill={paint} />
        <Path d="M73 64v34" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} />
        <Ellipse cx={86} cy={62} rx={16} ry={4.200} fill="#8F969B" />
        <Ellipse cx={86} cy={62} rx={13.500} ry={3.200} fill={paint} />
        <Path d="M70 62q16-26 32 0" stroke="#59606A" strokeWidth={1.300} fill="none" />
        <Path d="M97 64q1 14 3 14t2-9v-8z" fill={paint} />
        <Path d="M12 92h26v8H12z" fill="#D9A873" />
        <Path d="M38 91h9v10h-9z" fill="#B9BFC3" />
        <Path d="M47 91q12 0 17 6-7 4-17 4z" fill={paint} />
        <Path d="M12 92h26v2H12z" fill="#fff" opacity={0.35} />
      </>
    );
  },
  gift(v) {
    const [wall, paper, ribbon] = [
      ['#F3D9C4', '#2F7D74', '#D4432F'],
      ['#33475F', '#D9A441', '#F6EBCB'],
      ['#CFE0D6', '#B4435E', '#F6E3A0'],
    ][v];
    return (
      <>
        <Rect width={110} height={118} fill={wall} />
        <Path d="M8 14h4M10 12v4M94 20h4M96 18v4M24 34h4M26 32v4M86 44h4M88 42v4M52 9h4M54 7v4M6 62h4M8 60v4" stroke="#fff" strokeOpacity={0.75} strokeWidth={1.600} strokeLinecap="round" />
        <Path d="M0 98h110v20H0z" fill="#000" opacity={0.14} />
        <Ellipse cx={56} cy={104} rx={48} ry={5} fill="#000" opacity={0.2} />
        <Path d="M14 54h78v50H14z" fill={paper} />
        <Path d="M20 64h.01M32 72h.01M22 84h.01M34 94h.01M70 66h.01M82 76h.01M72 88h.01M84 97h.01" stroke="#fff" strokeOpacity={0.5} strokeWidth={4} strokeLinecap="round" />
        <Path d="M10 44h86v14H10z" fill={paper} />
        <Path d="M10 44h86v3H10z" fill="#fff" opacity={0.3} />
        <Path d="M10 58h86v3H10z" fill="#000" opacity={0.18} />
        <Path d="M46 44h14v60H46z" fill={ribbon} />
        <Path d="M46 44h3v60h-3z" fill="#fff" opacity={0.3} />
        {/* The bow. */}
        <Path d="M53 42Q28 44 26 30q2-13 14-8 9 5 13 20zM53 42q25 2 27-12-2-13-14-8-9 5-13 20z" fill={ribbon} />
        <Path d="M50 39q-14-1-16-9 3-7 9 0 5 4 7 9zM56 39q14-1 16-9-3-7-9 0-5 4-7 9z" fill="#000" opacity={0.2} />
        <Path d="M49 42q-9 9-15 9M57 42q9 9 15 9" stroke={ribbon} strokeWidth={5} fill="none" />
        <Circle cx={53} cy={41} r={6} fill={ribbon} />
        <Path d="M49.500 39q3-3 7 0" stroke="#fff" strokeOpacity={0.55} strokeWidth={1.200} fill="none" />
        {/* Its tag. */}
        <Path d="M60 45q14 8 17 16" stroke="#F6EBCB" strokeWidth={1} fill="none" />
        <Path d="M72 62l8-4 13 17-9 7-13-14z" fill="#FBF3DF" />
        <Circle cx={77} cy={64} r={1.500} fill={paper} />
      </>
    );
  },
  other(v) {
    const [sky, haze, sun] = SKIES[v];
    const [one, two] = [
      ['#D4432F', '#F6E6B8'],
      ['#2F6B77', '#F6E3A0'],
      ['#B4435E', '#FBF3DF'],
    ][v];
    return (
      <>
        {/* A balloon over somewhere: for a list that could be of anything. */}
        <Rect width={110} height={118} fill={sky} />
        <Rect y={58} width={110} height={34} fill={haze} opacity={0.8} />
        <Circle cx={18} cy={24} r={8} fill={sun} />
        <Path d="M4 50q1-6 7-5 3-6 9-3 6-2 6 5 4 0 4 3zM80 70q1-4 5-3 3-4 7-2 5-1 5 3 3 0 3 2z" fill="#fff" opacity={0.9} />
        <Path d="M0 96q24-14 50-6t60-8v36H0z" fill={['#8FB06B', '#A8713F', '#8DA38B'][v]} />
        <Path d="M0 107q34-13 62-3t48-5v19H0z" fill={['#5F8C4C', '#7A4E30', '#5F7F74'][v]} />
        <Path d="M60 8q27 0 27 27 0 15-19 34H52Q33 50 33 35 33 8 60 8z" fill={one} />
        <Path d="M60 8q-14 4-14 27 0 16 8 34h-2Q33 50 33 35 33 8 60 8zM60 8q14 4 14 27 0 16-8 34h-6q-5-20-5-34Q55 14 60 8z" fill={two} />
        <Path d="M60 8q27 0 27 27 0 15-19 34" fill="none" stroke="#000" strokeOpacity={0.16} strokeWidth={5} transform="translate(-2.500 0)" />
        <Path d="M42 20q4-6 11-8" stroke="#fff" strokeOpacity={0.6} strokeWidth={2.200} fill="none" strokeLinecap="round" />
        <Path d="M53 69l2 11M67 69l-2 11M60 69v11" stroke="#4A2D13" strokeWidth={0.9} />
        <Path d="M53.500 80h13l-1.500 10H55z" fill="#8A5C33" />
        <Path d="M53.500 80h13v2.400h-13zM54.500 85.500h11" fill="#C79458" stroke="#5E3E1E" strokeWidth={0.6} />
      </>
    );
  },
};

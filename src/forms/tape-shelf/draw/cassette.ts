import { BlendMode, ClipOp, Skia, TileMode, type SkCanvas } from '@shopify/react-native-skia';

import type { StandIn } from '../../shared/sheets';
import type { Look } from '../look';
import { C, mix } from '../palette';
import { seededFrom } from '../seed';
import { box, glow, ink, path, round, soft, wash } from './brush';
import { drawn, type Sheet } from './drawn';
import { penOf, type Faces } from './faces';
import { labelPaper } from './labels';
import { FACE, faceHeight } from './size';
import { sleevePrint, sticker, type Sleeved, type Written } from './tape';
import { broken, dry, print, write } from './writing';

export const WINDOW = { x: 60, y: 42, w: 254, h: 64 } as const;
export const REEL = { left: 130, right: 244, y: 74, hub: 21 } as const;
export const FACE_LABEL = { x: 24, y: 116, w: 326, h: 80 } as const;
/** The record-protect tab, on the edge the spine label is on. */
export const FACE_TAB = { x: 38, y: 198, w: 16, h: 8 } as const;
/** How far the tape sticks out of its sleeve. */
export const PEEK = 60;

const TONES = [
  { light: '#3B3D42', face: '#202124', foot: '#131416' },
  { light: '#48433E', face: '#292623', foot: '#171513' },
  { light: '#3E444C', face: '#23282E', foot: '#14171B' },
] as const;

const scaled = (canvas: SkCanvas, width: number) => canvas.scale(width / FACE.w, width / FACE.w);

/** Pressed into the plastic: dark above, lit below. */
function moulded(canvas: SkCanvas, faces: Faces, text: string, x: number, y: number, size: number, align: 'left' | 'middle' = 'middle') {
  print(canvas, faces.print, text, x, y + 0.7, size, '#FFFFFF', { track: size * 0.14, align, alpha: 0.22 });
  print(canvas, faces.print, text, x, y, size, '#000000', { track: size * 0.14, align, alpha: 0.8 });
}

function screw(canvas: SkCanvas, x: number, y: number, turn: number) {
  canvas.drawCircle(x, y, 6.6, ink('#000000', 0.75));
  canvas.drawCircle(x, y + 0.8, 6.6, ink('#FFFFFF', 0.13, 0.7));
  canvas.drawCircle(x, y, 4.5, glow(x - 1.6, y - 2, 7, ['#C9CBCE', '#85888D', '#46484C']));
  canvas.save();
  canvas.rotate(turn, x, y);
  for (const angle of [0, 90]) {
    canvas.save();
    canvas.rotate(angle, x, y);
    canvas.drawRect(box(x - 3, y - 0.75, 6, 1.5), ink('#16171A', 0.95));
    canvas.drawRect(box(x - 3, y + 0.75, 6, 0.4), ink('#FFFFFF', 0.35));
    canvas.restore();
  }
  canvas.restore();
}

/** The shell, face up: flap along the top edge, window, grips, screws, and the well for the label. */
export function shellSheet(width: number, kind: Look['shell'], faces: Faces | null): Sheet {
  const height = faceHeight(width);
  const tone = TONES[kind];
  return drawn(`face-${width}-${kind}-${!!faces}`, width, height, (canvas) => {
    scaled(canvas, width);
    const random = seededFrom(`face ${kind}`);
    const { w, h } = FACE;
    // The flap is a little narrower than the body, which has cut corners and a guide groove down each side.
    const body = path(`M3 27H371L374 30V118L372.4 120V150L374 152V201L369 206H5L0 201V152L1.6 150V120L0 118V30Z`);
    const flap = path(`M8 0H366Q370.4 0 370.4 5V25.4H3.6V5Q3.6 0 8 0Z`);
    canvas.save();
    canvas.translate(2, 7);
    canvas.drawPath(body, soft('#000000', 0.7, 6));
    canvas.restore();
    canvas.drawPath(body, wash(0, 26, 60, h, [tone.light, tone.face, tone.face, tone.foot], [0, 0.22, 0.75, 1]));
    canvas.save();
    canvas.clipPath(body, ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, w, h), glow(70, 40, 330, ['#FFFFFF1F', '#FFFFFF08', '#00000038'], [0, 0.45, 1]));
    // Edges: lit along the top and the left, in shade along the foot.
    canvas.drawRect(box(0, 27, w, 1), ink('#FFFFFF', 0.3));
    canvas.drawRect(box(0, 27, 1, h), ink('#FFFFFF', 0.18));
    canvas.drawRect(box(0, h - 3, w, 3), wash(0, h - 3, 0, h, ['#00000000', '#000000AA']));
    canvas.drawRect(box(w - 2, 27, 2, h), ink('#000000', 0.4));
    // The step where the face is raised above the rim.
    canvas.drawRRect(round(8.5, 33.5, w - 17, h - 40, 4), ink('#000000', 0.5, 1));
    canvas.drawRRect(round(9.4, 34.4, w - 18.8, h - 41.8, 3.4), ink('#FFFFFF', 0.11, 0.8));
    // Grips either side of the window.
    const grips = (from: number) => {
      for (let at = 0; at < 7; at++) {
        const x = from + at * 4.4;
        canvas.drawRRect(round(x, 50, 2.1, 48, 1), wash(x, 0, x + 2.1, 0, ['#000000', '#0A0A0B']));
        canvas.drawRect(box(x + 2.1, 50.6, 0.8, 47), ink('#FFFFFF', 0.24));
      }
    };
    grips(24);
    grips(322);
    // The frame of the window.
    canvas.drawRRect(round(WINDOW.x - 4, WINDOW.y - 4, WINDOW.w + 8, WINDOW.h + 8, 8), ink('#000000', 0.65));
    canvas.drawRRect(round(WINDOW.x - 4, WINDOW.y - 3.2, WINDOW.w + 8, WINDOW.h + 8, 8), ink('#FFFFFF', 0.22, 0.8));
    canvas.drawRRect(round(WINDOW.x, WINDOW.y, WINDOW.w, WINDOW.h, 5), ink('#0B0B0C'));
    // The well of the label.
    canvas.drawRRect(round(FACE_LABEL.x - 3, FACE_LABEL.y - 3, FACE_LABEL.w + 6, FACE_LABEL.h + 6, 4), ink('#000000', 0.5));
    canvas.drawRRect(round(FACE_LABEL.x - 3, FACE_LABEL.y - 2, FACE_LABEL.w + 6, FACE_LABEL.h + 6, 4), ink('#FFFFFF', 0.18, 0.8));
    ([[17, 43], [357, 43], [15.5, 190], [358.5, 190]] as const).forEach(([x, y]) => screw(canvas, x, y, random() * 90));
    // Which way in.
    canvas.drawPath(path('M187 30.4l5.4 4.8h-10.8Z'), ink('#000000', 0.8));
    canvas.drawPath(path('M181.6 35.8h10.8'), ink('#FFFFFF', 0.24, 0.6));
    // Marks from the shelf, and from being posted into the slot in the dark.
    for (let at = 0; at < 26; at++) {
      const [x, y] = [random() * w, 30 + random() * (h - 34)];
      const long = 6 + random() * 40;
      const lean = (random() - 0.5) * (at % 5 === 0 ? 1.6 : 0.24);
      canvas.drawLine(x, y, x + Math.cos(lean) * long, y + Math.sin(lean) * long, ink('#FFFFFF', 0.03 + random() * 0.09, 0.35 + random() * 0.4));
    }
    canvas.restore();

    // The flap, smoother than the rest, on its two pins.
    canvas.drawRect(box(2, 24.6, w - 4, 2.8), ink('#000000', 0.95));
    canvas.drawPath(flap, wash(0, 0, 0, 26, ['#6A6D73', tone.light, tone.face, tone.foot], [0, 0.12, 0.5, 1]));
    canvas.save();
    canvas.clipPath(flap, ClipOp.Intersect, true);
    canvas.drawRect(box(4, 0.4, w - 8, 0.9), ink('#FFFFFF', 0.5));
    canvas.drawRect(box(0, 17, w, 0.9), ink('#000000', 0.6));
    canvas.drawRect(box(0, 17.9, w, 0.6), ink('#FFFFFF', 0.16));
    canvas.drawRect(box(0, 0, w, 26), wash(60, 0, 190, 26, ['#FFFFFF00', '#FFFFFF24', '#FFFFFF00'], [0.2, 0.5, 0.8]));
    canvas.restore();
    for (const x of [12, w - 12]) {
      canvas.drawCircle(x, 9, 4, ink('#000000', 0.7));
      canvas.drawCircle(x, 8.6, 2.6, glow(x - 1, 7.6, 4, ['#8C8F95', '#3A3C40']));
    }
    // The catch that lets the flap go.
    canvas.drawRRect(round(358, 19.4, 9, 4, 1), ink('#000000', 0.8));
    canvas.drawRRect(round(359, 19.8, 6.4, 2.6, 0.8), ink('#8B8E94', 0.9));
    if (faces) {
      moulded(canvas, faces, 'DO NOT TOUCH THE TAPE INSIDE', w / 2, 12.6, 6.4);
      moulded(canvas, faces, 'THIS SIDE', 37, 44.6, 4);
      moulded(canvas, faces, 'E  PAL', 337, 44.6, 4);
    }
    // The hole in the edge for the tab.
    canvas.drawRect(box(FACE_TAB.x - 1.4, FACE_TAB.y - 1, FACE_TAB.w + 2.8, FACE_TAB.h + 1), ink('#000000', 0.95));
    canvas.drawRect(box(FACE_TAB.x - 1.4, FACE_TAB.y - 1.6, FACE_TAB.w + 2.8, 0.6), ink('#FFFFFF', 0.2));
  }, { pad: 16, density: 3, rank: 0, stand: shellStand(tone) });
}

const bar = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

/** The shell in a few flat shapes, its own edges and tones: for a finger that is quicker than the paint. */
function shellStand({ light, face, foot }: (typeof TONES)[number]): StandIn {
  const { w, h } = FACE;
  let grips = '';
  let ridges = '';
  for (const from of [24, 322]) {
    for (let at = 0; at < 7; at++) {
      grips += bar(from + at * 4.4, 50, 2.1, 48);
      ridges += bar(from + at * 4.4 + 2.1, 50.6, 0.8, 47);
    }
  }
  const screws = [[17, 43], [357, 43], [15.5, 190], [358.5, 190]];
  const body = 'M3 27H371L374 30V118L372.4 120V150L374 152V201L369 206H5L0 201V152L1.6 150V120L0 118V30Z';
  return {
    colour: face,
    shape: {
      w, h,
      parts: [
        // Lit from the left, as it is when it is painted.
        { d: body, colour: mix(face, light, 0.6) },
        { d: `M318 27H371L374 30V201L369 206H318Z`, colour: face },
        { d: `M0 128H318V206H5L0 201Z`, colour: mix(face, light, 0.4) },
        { d: `M318 128H374V201L369 206H318Z`, colour: mix(face, foot, 0.6) },
        { d: bar(1, 27, w - 3, 1), colour: mix(face, '#FFFFFF', 0.36) },
        { d: bar(0, 30, 1, 170), colour: mix(face, '#FFFFFF', 0.22) },
        { d: bar(w - 2, 30, 2, 170), colour: foot },
        { d: bar(5, h - 3, w - 10, 3), colour: mix(foot, '#000000', 0.35) },
        { d: 'M12 34H362V199H12Z', stroke: 1.4, colour: mix(face, '#000000', 0.4) },
        { d: bar(2, 24.6, w - 4, 2.8), colour: '#060607' },
        { d: 'M8 0H366Q370.4 0 370.4 5V25.4H3.6V5Q3.6 0 8 0Z', colour: mix(face, light, 0.25) },
        { d: bar(4.6, 1.4, w - 9.2, 4), colour: light },
        { d: bar(3.6, 17.6, w - 7.2, 7.8), colour: mix(face, foot, 0.5) },
        { d: bar(7, 0.4, w - 14, 0.9), colour: mix(light, '#FFFFFF', 0.45) },
        { d: bar(4, 17, w - 8, 0.9), colour: mix(foot, '#000000', 0.5) },
        { d: disc(12, 9, 4) + disc(w - 12, 9, 4), colour: '#0B0B0D' },
        { d: disc(12, 8.6, 2.6) + disc(w - 12, 8.6, 2.6), colour: '#6B6E74' },
        { d: grips, colour: '#070708' },
        { d: ridges, colour: mix(face, '#FFFFFF', 0.24) },
        { d: `M56 46Q56 38 64 38H310Q318 38 318 46V102Q318 110 310 110H64Q56 110 56 102Z`, colour: mix(face, '#000000', 0.62) },
        { d: 'M60 110.6H314', stroke: 0.8, colour: mix(face, '#FFFFFF', 0.22) },
        { d: 'M24 113H350Q353 113 353 116V199H21V116Q21 113 24 113Z', colour: mix(face, '#000000', 0.5) },
        { d: screws.map(([x, y]) => disc(x, y, 6.6)).join(''), colour: '#0B0B0D' },
        { d: screws.map(([x, y]) => disc(x, y, 4.5)).join(''), colour: '#85888D' },
        { d: screws.map(([x, y]) => `M${x - 3} ${y}h6M${x} ${y - 3}v6`).join(''), stroke: 1.4, colour: '#1C1D20' },
      ],
    },
  };
}

/** The same for the reels: dark turns of tape, not a brown slab. */
function packsStand(left: number, right: number): StandIn {
  const y = REEL.y - WINDOW.y;
  const [a, b] = [REEL.left - WINDOW.x, REEL.right - WINDOW.x];
  // As much of a circle as the window shows.
  const seen = (x: number, r: number) => {
    const out = r > y ? Math.sqrt(r * r - y * y) : 0;
    return out ? `M${Math.max(0, x - out)} 0H${x + out}A${r} ${r} 0 0 1 ${x + out} ${WINDOW.h}H${Math.max(0, x - out)}${x - r > 0 ? `A${r} ${r} 0 0 1 ${x - out} 0` : ''}Z` : disc(x, y, r);
  };
  return {
    colour: '#121214',
    shape: {
      w: WINDOW.w, h: WINDOW.h,
      parts: [
        { d: `M5 0H${WINDOW.w - 5}Q${WINDOW.w} 0 ${WINDOW.w} 5V${WINDOW.h - 5}Q${WINDOW.w} ${WINDOW.h} ${WINDOW.w - 5} ${WINDOW.h}H5Q0 ${WINDOW.h} 0 ${WINDOW.h - 5}V5Q0 0 5 0Z` },
        { d: seen(a, left), colour: '#3A2821' },
        { d: seen(b, right), colour: '#33231D' },
        { d: disc(a, y, REEL.hub + 5), stroke: 1, colour: '#57402F' },
        { d: disc(b, y, REEL.hub + 5), stroke: 1, colour: '#57402F' },
      ],
    },
  };
}

/** And for a hub: with its opening, so that it is never a plain white disc. */
const hubStand: StandIn = {
  colour: '#E0DDD2',
  shape: {
    w: REEL.hub * 2, h: REEL.hub * 2,
    parts: [
      { d: disc(REEL.hub, REEL.hub, REEL.hub) },
      { d: disc(REEL.hub, REEL.hub, REEL.hub - 0.6), stroke: 0.8, colour: '#9C988C' },
      { d: disc(REEL.hub, REEL.hub, 11.4), colour: '#121214' },
      { d: [0, 1, 2].map((at) => { const [x, y] = [Math.cos((at * Math.PI) / 3), Math.sin((at * Math.PI) / 3)]; return [-1, 1].map((way) => `M${REEL.hub + way * x * 12} ${REEL.hub + way * y * 12}L${REEL.hub + way * x * 8} ${REEL.hub + way * y * 8}`).join(''); }).join(''), stroke: 3, colour: '#D3D0C4' },
    ],
  },
};

export function faceTabSheet(width: number): Sheet {
  const s = width / FACE.w;
  return drawn(`face-tab-${width}`, FACE_TAB.w * s, FACE_TAB.h * s, (canvas) => {
    canvas.scale(s, s);
    canvas.drawRect(box(0, 0, FACE_TAB.w, FACE_TAB.h), wash(0, 0, 0, FACE_TAB.h, ['#7A7D83', '#4A4C51', '#26272A']));
    canvas.drawRect(box(0, 1.4, FACE_TAB.w, 0.8), ink('#000000', 0.7));
    canvas.drawRect(box(0.6, 0.3, FACE_TAB.w - 1.2, 0.6), ink('#FFFFFF', 0.45));
  }, { pad: 1, density: 3 });
}

/** The two packs of tape, with `share` of it run over to the right. */
export function packsSheet(width: number, share: number): Sheet {
  const s = width / FACE.w;
  const step = Math.round(share * 20) / 20;
  const [hub, full] = [REEL.hub + 2, 79];
  // Never quite all of it on one side: there is always a turn or two left.
  const reach = (part: number) => Math.sqrt(hub * hub + (0.015 + part * 0.97) * (full * full - hub * hub));
  return drawn(`packs-${width}-${step}`, WINDOW.w * s, WINDOW.h * s, (canvas) => {
    canvas.scale(s, s);
    canvas.save();
    canvas.clipRRect(round(0, 0, WINDOW.w, WINDOW.h, 5), ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, WINDOW.w, WINDOW.h), wash(0, 0, 0, WINDOW.h, ['#0A0A0B', '#1A1A1D', '#121214']));
    // Ribs in the floor of the shell.
    for (let x = 8; x < WINDOW.w; x += 26) canvas.drawRect(box(x, 0, 1, WINDOW.h), ink('#FFFFFF', 0.05));
    const packs = [
      { x: REEL.left - WINDOW.x, r: reach(1 - step), seed: 'left' },
      { x: REEL.right - WINDOW.x, r: reach(step), seed: 'right' },
    ].sort((a, b) => a.r - b.r);
    for (const pack of packs) {
      const y = REEL.y - WINDOW.y;
      const random = seededFrom(pack.seed);
      canvas.drawCircle(pack.x + 1.5, y + 2.5, pack.r + 0.5, soft('#000000', 0.9, 2.4));
      canvas.drawCircle(pack.x, y, pack.r, ink('#2A1D18'));
      // It never winds evenly: some turns stand proud, and a few bands went on fast.
      for (let r = hub + 0.6; r < pack.r; r += 0.55 + random() * 0.7) {
        const proud = random();
        canvas.drawCircle(pack.x, y, r, ink(proud > 0.55 ? '#6B4B3E' : '#0E0806', 0.16 + random() * 0.4, 0.35 + random() * 0.4));
      }
      for (let at = 0; at < 3 && pack.r > hub + 14; at++) {
        const r = hub + 6 + random() * (pack.r - hub - 9);
        canvas.drawCircle(pack.x, y, r, ink(at === 1 ? '#7E5B4B' : '#140C09', 0.5, 1.2 + random() * 1.8));
      }
      // Light on the edge of the windings, in two fans.
      const sheen = ink('#FFFFFF');
      sheen.setShader(Skia.Shader.MakeSweepGradient(
        pack.x, y,
        ['#FFE6D200', '#FFE6D266', '#FFE6D200', '#FFE6D200', '#FFE6D244', '#FFE6D200', '#FFE6D200'].map((one) => Skia.Color(one)),
        [0.02, 0.1, 0.18, 0.52, 0.61, 0.7, 1], TileMode.Clamp,
      ));
      sheen.setBlendMode(BlendMode.Screen);
      canvas.drawCircle(pack.x, y, pack.r, sheen);
      canvas.drawCircle(pack.x, y, pack.r - 0.4, ink('#A27C69', 0.35, 0.7));
    }
    canvas.restore();
  }, { density: 3, rank: 0, stand: packsStand(reach(1 - step), reach(step)) });
}

/** One white hub: a ring with six teeth, which the machine's spindle turns. */
export function hubSheet(width: number): Sheet {
  const s = width / FACE.w;
  const size = REEL.hub * 2;
  return drawn(`hub-${width}`, size * s, size * s, (canvas) => {
    canvas.scale(s, s);
    const c = REEL.hub;
    canvas.drawCircle(c + 0.6, c + 1.2, c, soft('#000000', 0.7, 1.2));
    canvas.drawCircle(c, c, c, glow(c - 8, c - 10, c * 2, ['#FBFAF4', '#E4E1D6', '#B5B1A4'], [0, 0.5, 1]));
    canvas.drawCircle(c, c, c - 0.6, ink('#7F7B70', 0.7, 0.8));
    canvas.drawCircle(c, c, c - 4, ink('#8D897D', 0.55, 0.7));
    // Drawn as one opening with the teeth left standing in it.
    let opening = '';
    const [out, inner] = [11.8, 7.6];
    const at = (r: number, degrees: number) => `${(c + r * Math.cos((degrees * Math.PI) / 180)).toFixed(2)} ${(c + r * Math.sin((degrees * Math.PI) / 180)).toFixed(2)}`;
    for (let tooth = 0; tooth < 6; tooth++) {
      const from = tooth * 60;
      opening += `${tooth === 0 ? `M${at(out, from + 9)}` : `L${at(out, from + 9)}`}A${out} ${out} 0 0 1 ${at(out, from + 51)}L${at(inner, from + 53)}A${inner} ${inner} 0 0 1 ${at(inner, from + 67)}`;
    }
    const hole = path(`${opening}Z`);
    canvas.drawPath(hole, ink('#0B0B0C'));
    canvas.save();
    canvas.clipPath(hole, ClipOp.Intersect, true);
    canvas.translate(1.2, 2);
    canvas.drawPath(hole, ink('#1F2024'));
    canvas.restore();
    canvas.drawPath(hole, ink('#6E6A5F', 0.9, 0.7));
    // A mark moulded on one side, so that you can see it turn.
    canvas.drawCircle(c + 15.6, c, 1.3, ink('#8D897D'));
  }, { pad: 3, density: 3, rank: 0, stand: hubStand });
}

/** The clear window over the reels, with the minutes marked on it. */
export function glassSheet(width: number, minutes: number, faces: Faces | null): Sheet {
  const s = width / FACE.w;
  return drawn(`glass-${width}-${minutes}-${!!faces}`, WINDOW.w * s, WINDOW.h * s, (canvas) => {
    canvas.scale(s, s);
    const { w, h } = WINDOW;
    canvas.clipRRect(round(0, 0, w, h, 5), ClipOp.Intersect, true);
    canvas.drawRect(box(0, 0, w, h), wash(0, 0, 0, h, ['#00000088', '#00000000'], [0, 0.16]));
    canvas.drawRect(box(0, 0, w, h), ink('#BFD4DC', 0.05));
    // The minutes left, by how thick the pack is.
    for (let at = 0; at <= 8; at++) {
      const x = w / 2 - 18 + at * 4.5;
      const long = at % 4 === 0;
      canvas.drawRect(box(x - 0.35, h - 6 - (long ? 5 : 2.6), 0.8, long ? 5 : 2.6), ink('#F2EFE4', 0.85));
    }
    if (faces) {
      [0, minutes / 2, minutes].forEach((left, at) => print(canvas, faces.print, String(left), w / 2 - 18 + at * 18, h - 13.6, 4.6, '#F2EFE4', { align: 'middle', alpha: 0.85 }));
    }
    // A window, somewhere behind you, across the plastic.
    canvas.drawPath(path(`M34 0H88L52 ${h}H-2Z`), wash(0, 0, 40, h, ['#FFFFFF3D', '#FFFFFF14']));
    canvas.drawPath(path(`M98 0H108L72 ${h}H62Z`), ink('#FFFFFF', 0.13));
    canvas.drawRRect(round(0.6, 0.6, w - 1.2, h - 1.2, 4.6), ink('#FFFFFF', 0.14, 1));
    for (let at = 0; at < 5; at++) canvas.drawLine(150 + at * 17, 12 + at * 7, 176 + at * 20, 9 + at * 8.5, ink('#FFFFFF', 0.1, 0.4));
  }, { density: 3, rank: 0 });
}

export interface FaceWritten extends Written {
  /** Written small under the title: "crime, series 1 to 5". */
  under: string;
}

/** The label on the face: the title large, and what is known under it. */
export function faceLabelSheet(width: number, what: FaceWritten, faces: Faces | null, writes: boolean): Sheet {
  const s = width / FACE.w;
  const { look, title, under, quiet = false } = what;
  const name = ['face-label', what.key, title, under, look.label, look.accent, look.length, look.hand, quiet, writes, !!faces, width].join('/');
  return drawn(name, FACE_LABEL.w * s, FACE_LABEL.h * s, (canvas) => {
    canvas.scale(s, s);
    const random = seededFrom(`face label ${what.key}`);
    const seed = Math.floor(random() * 90);
    const { w, h } = FACE_LABEL;
    canvas.rotate((random() - 0.5) * 0.8, w / 2, h / 2);
    const edge = labelPaper(canvas, look, faces, w, h, seed, quiet);
    const from = edge.left + 1;
    const room = w - from - edge.right - 4;
    const line = h - edge.foot - 11;
    // Ruled where the packet says to write the date.
    canvas.drawRect(box(from, line + 3.4, room - 34, 0.6), ink(quiet ? '#8F8977' : mix(look.accent, '#B0A58A', 0.6), 0.8));
    if (!faces || !writes) return;
    const pen = penOf(faces, look.hand, 31, quiet);
    dry(canvas, { x: 0, y: 0, w, h }, look.hand, seed, () => {
      const set = broken(pen.face, title, pen.size, room, 2);
      const biro = look.hand === 'biro';
      const space = line - 9 - edge.top;
      const size = set.lines.length > 1 ? Math.min(set.size, space * (biro ? 0.68 : 0.52)) : set.size;
      const step = size * (biro ? 0.74 : 0.98);
      const middle = edge.top + space / 2 + 1;
      const first = middle - ((set.lines.length - 1) * step) / 2 + size * (biro ? 0.26 : 0.36);
      set.lines.forEach((words, at) => write(canvas, words, { ...pen, size }, from + at * 7, first + at * step, room - at * 7, `${what.key}${at}`));
      if (under) write(canvas, under, { ...penOf(faces, look.hand, look.hand === 'biro' ? 11.5 : 10, quiet) }, from + 2, line + 1.2, room - 38, `${what.key} under`);
    });
  }, { pad: 4, density: 3, rank: 0, stand: { colour: quiet ? C.labelQuiet : C.label, radius: 2 } });
}

/** The front of the card sleeve. It begins where the tape goes in, and covers the rest. */
export function sleeveFrontSheet(width: number, what: Sleeved & { under: string; pictured: boolean }, faces: Faces | null, writes: boolean): Sheet {
  const s = width / FACE.w;
  const { look } = what;
  const name = ['sleeve-front', what.key, what.title, what.under, look.label, look.sleeve, look.accent, look.card, look.length, look.hand, what.score, what.pictured, writes, !!faces, width].join('/');
  const [w, h] = [FACE.w - PEEK, FACE.h];
  return drawn(name, w * s, h * s, (canvas) => {
    canvas.scale(s, s);
    const random = seededFrom(`sleeve front ${what.key}`);
    const seed = Math.floor(random() * 90);
    const shape = path(`M0 1H${w - 4}Q${w} 1 ${w} 5V${h - 3}Q${w - 0.6} ${h} ${w - 4} ${h}H0V130Q17 126 17 103Q17 80 0 76Z`);
    canvas.save();
    canvas.translate(2, 6);
    canvas.drawPath(shape, soft('#000000', 0.7, 6));
    canvas.restore();
    canvas.drawPath(shape, ink(look.card));
    canvas.save();
    canvas.clipPath(shape, ClipOp.Intersect, true);
    sleevePrint(canvas, look, w, h, true);
    // Its length, as large as the packet could make it.
    if (faces && !what.pictured) {
      const pale = mix(look.card, '#FFF9EA', 0.86);
      print(canvas, faces.print, look.length, 26, 66, 58, mix(look.card, '#160E08', 0.6), { track: -1, alpha: 0.5 });
      print(canvas, faces.print, look.length, 24, 64, 58, pale, { track: -1 });
      print(canvas, faces.print, 'HIGH GRADE VIDEO CASSETTE', 26, 80, 8.4, pale, { track: 1.35 });
    }
    canvas.restore();
    // The label, moved here when the tape was finished with.
    const label = { x: 24, y: 118, w: w - 48, h: 74 };
    canvas.save();
    canvas.translate(label.x, label.y);
    canvas.rotate((random() - 0.5) * 1.6, label.w / 2, label.h / 2);
    const edge = labelPaper(canvas, look, null, label.w, label.h, seed, false);
    if (faces && writes) {
      const pen = penOf(faces, look.hand, 28);
      const from = edge.left + 1;
      const room = label.w - from - edge.right - 4;
      const biro = look.hand === 'biro';
      dry(canvas, { x: 0, y: 0, w: label.w, h: label.h }, look.hand, seed, () => {
        const set = broken(pen.face, what.title, pen.size, room, 2);
        const line = label.h - edge.foot - 7;
        const space = line - 9 - edge.top;
        const size = set.lines.length > 1 ? Math.min(set.size, space * (biro ? 0.68 : 0.52)) : set.size;
        const step = size * (biro ? 0.74 : 0.98);
        const first = edge.top + space / 2 + 1 - ((set.lines.length - 1) * step) / 2 + size * (biro ? 0.26 : 0.36);
        set.lines.forEach((words, at) => write(canvas, words, { ...pen, size }, from + at * 6, first + at * step, room - at * 6, `${what.key}${at}`));
        if (what.under) write(canvas, what.under, penOf(faces, look.hand, biro ? 11.5 : 10), from + 2, line, room - 4, `${what.key} under`);
      });
    }
    canvas.restore();
    if (what.score) sticker(canvas, faces, what.score, w - 42, 46, 31, what.key);
  }, { pad: 16, density: 3, rank: 0, stand: { colour: look.card, radius: 2 } });
}

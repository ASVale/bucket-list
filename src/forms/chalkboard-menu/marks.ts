import type { ItemView } from '@/core';

import { colour } from './palette';
import { blurred, chalk, chalkFill, drawSheet, noisePaint, paintOf, randomFrom, strokeWith, svg, type Sheet, type SheetOptions } from './sheet';

/** Every mark a stick of chalk makes on the board, drawn once each. */

type Stroke = { d: string; stroke?: number; colour?: string };

/** The same strokes in flat colour stand in until they have been chalked. */
const inChalk = (w: number, h: number, tone: string, parts: Stroke[], pad = 3): SheetOptions => ({
  pad,
  rank: 0,
  stand: { colour: tone, shape: { w, h, parts } },
});

/** A line that wanders a little, as a hand's does. */
function wavering(x1: number, y1: number, x2: number, y2: number, random: () => number, sway = 1.4) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(2, Math.round(length / 34));
  const at = (step: number) => ({
    x: x1 + ((x2 - x1) * step) / steps + (step % steps ? (random() - 0.5) * sway * 2 : 0),
    y: y1 + ((y2 - y1) * step) / steps + (step % steps ? (random() - 0.5) * sway * 2 : 0),
  });
  let d = `M${at(0).x} ${at(0).y}`;
  for (let step = 1; step <= steps; step++) {
    const point = at(step);
    const via = at(step - 0.5);
    d += ` Q${via.x + (random() - 0.5) * sway} ${via.y + (random() - 0.5) * sway} ${point.x} ${point.y}`;
  }
  return d;
}

/** The dashed box round tonight's special: single strokes, not a border style. */
export function boxSheet(w: number, h: number): Sheet {
  const along = (length: number, dash: (at: number) => string) =>
    Array.from({ length: Math.round(length / 19) }, (_, at) => dash(13 + at * 19)).join('');
  const across = along(w - 26, (x) => `M${x} 1h11M${x} ${h - 1}h11`);
  const down = along(h - 26, (y) => `M1 ${y}v11M${w - 1} ${y}v11`);
  return drawSheet(
    'box',
    w,
    h,
    (canvas) => {
      const random = randomFrom(5);
      const dash = (x1: number, y1: number, x2: number, y2: number) => {
        const length = Math.hypot(x2 - x1, y2 - y1);
        const count = Math.round(length / 19);
        for (let at = 0; at < count; at++) {
          const from = (at + 0.12 + random() * 0.1) / count;
          const to = (at + 0.68 + random() * 0.12) / count;
          const [dx, dy] = [(random() - 0.5) * 1.8, (random() - 0.5) * 1.8];
          const path = svg(
            `M${x1 + (x2 - x1) * from + dx} ${y1 + (y2 - y1) * from + dy} ` +
              `L${x1 + (x2 - x1) * to - dx} ${y1 + (y2 - y1) * to - dy}`,
          );
          chalk(canvas, path, colour.yellow, 2.7, at + 1);
        }
      };
      const r = 13;
      dash(r, 1, w - r, 0);
      dash(w, r, w - 1, h - r);
      dash(w - r, h, r, h - 1);
      dash(0, h - r, 1, r);
      for (const d of [
        `M1 ${r - 3} Q1 1 ${r - 3} 1`,
        `M${w - r + 3} 0 Q${w} 0 ${w} ${r - 3}`,
        `M${w - 1} ${h - r + 3} Q${w - 1} ${h} ${w - r + 3} ${h}`,
        `M${r - 3} ${h - 1} Q0 ${h - 1} 0 ${h - r + 3}`,
      ]) {
        chalk(canvas, svg(d), colour.yellow, 2.7, 3);
      }
    },
    inChalk(w, h, colour.yellow, [{ d: across + down, stroke: 2 }], 5),
  );
}

/** The flourish under the heading: a running wave with a curl at each end. */
export function flourishSheet(w: number): Sheet {
  const h = 16;
  const waves = 6;
  const from = 18;
  const step = (w - from * 2) / waves;
  let d = `M8 5 Q1 3 3 10 Q8 16 ${from} 8`;
  for (let at = 0; at < waves; at++) {
    const x = from + at * step;
    d += ` Q${x + step * 0.28} ${at % 2 ? 0 : 1} ${x + step * 0.52} 8 T${x + step} 8`;
  }
  d += ` Q${w - 6} 0 ${w - 3} 7 Q${w - 4} 14 ${w - 11} 11`;
  return drawSheet(
    'flourish',
    w,
    h,
    (canvas) => chalk(canvas, svg(d), colour.pink, 2.8, 4),
    inChalk(w, h, colour.pink, [{ d, stroke: 2.2 }], 4),
  );
}

/** One quick stroke under a word. Two of them make up your mind. */
export function underlineSheet(w: number, second: boolean): Sheet {
  const width = Math.max(40, Math.round(w / 12) * 12);
  const d = second
    ? `M${width * 0.08} 5 Q${width * 0.5} 1 ${width * 0.94} 4`
    : `M2 6 Q${width * 0.35} 1 ${width * 0.7} 3 T${width - 2} 2`;
  return drawSheet(
    `underline-${second}`,
    width,
    9,
    (canvas) => chalk(canvas, svg(d), colour.yellow, second ? 2.6 : 3.4, second ? 8 : 6),
    inChalk(width, 9, colour.yellow, [{ d, stroke: 2.2 }], 4),
  );
}

/** The big tick struck beside a dish. */
export function bigTickSheet(size: number): Sheet {
  const w = size;
  const h = size * 0.86;
  const d = `M${w * 0.06} ${h * 0.55} Q${w * 0.2} ${h * 0.66} ${w * 0.31} ${h * 0.94} Q${w * 0.52} ${h * 0.42} ${w * 0.97} ${h * 0.05}`;
  return drawSheet(
    'big-tick',
    w,
    h,
    (canvas) => {
      chalk(canvas, svg(d), colour.green, size * 0.095, 9);
      chalk(canvas, svg(d), colour.white, size * 0.035, 3);
    },
    inChalk(w, h, colour.green, [{ d, stroke: size * 0.085 }], 8),
  );
}

/** Small ticks for the cooked list. Three hands' worth, so they do not repeat. */
export function tickSheet(variant: number): Sheet {
  const shapes = [
    'M2 10 Q5 12 7 17 Q11 7 20 2',
    'M1 9 Q5 11 7 16 Q12 8 19 1',
    'M3 11 Q5 12 8 17 Q12 9 21 4',
  ];
  return drawSheet(
    `tick-${variant % 3}`,
    22,
    19,
    (canvas) => chalk(canvas, svg(shapes[variant % 3]), colour.green, 2.8, variant % 3),
    inChalk(22, 19, colour.green, [{ d: shapes[variant % 3], stroke: 2.3 }]),
  );
}

const roundOf = (size: number, inset: number) => {
  const [c, r] = [size / 2, size / 2 - inset];
  return `M${c} ${inset}A${r} ${r} 0 1 1 ${c - 0.1} ${inset}Z`;
};

/** A ring drawn in one go, its ends overlapping. */
export function ringSheet(size: number, hex: string, width = 2.4): Sheet {
  return drawSheet(
    `ring-${hex}-${width}`,
    size,
    size,
    (canvas) => {
      const c = size / 2;
      const r = size / 2 - width;
      let d = '';
      for (let at = 0; at <= 26; at++) {
        const angle = -2.1 + (at / 24) * Math.PI * 2;
        const wobble = r * (1 + 0.05 * Math.sin(angle * 2 + 1) - at * 0.0035);
        d += `${at ? 'L' : 'M'}${c + Math.cos(angle) * wobble} ${c + Math.sin(angle) * wobble}`;
      }
      chalk(canvas, svg(d), hex, width, 7);
    },
    inChalk(size, size, hex, [{ d: roundOf(size, width), stroke: width * 0.8 }]),
  );
}

/** The dot that fills the ring while it is held. */
export function dotSheet(size: number): Sheet {
  return drawSheet(
    'dot',
    size,
    size,
    (canvas) => {
      const c = size / 2;
      chalkFill(canvas, svg(`M${c} 2 A${c - 2} ${c - 2} 0 1 1 ${c - 0.1} 2 Z`), colour.green, 3);
    },
    inChalk(size, size, colour.green, [{ d: roundOf(size, 2) }]),
  );
}

/** Dots running to the end of a menu line. Rows show as much as they have room for. */
export function leaderSheet(w: number): Sheet {
  return drawSheet(
    'leader',
    w,
    6,
    (canvas) => {
      const random = randomFrom(12);
      for (let x = 3; x < w; x += 7.2) {
        const y = 3 + (random() - 0.5) * 1.3;
        canvas.drawCircle(x + (random() - 0.5) * 1.4, y, 0.85 + random() * 0.4, paintOf(colour.dusty, 0.55 + random() * 0.3));
      }
    },
    { density: 3 },
  );
}

/** Marks 1–4 of a five-bar gate, and the bar across. */
const GATE = [
  'M4 2 Q3 12 4 23',
  'M11 3 Q11 13 10 22',
  'M17 1 Q17 12 18 23',
  'M24 3 Q23 12 24 22',
  'M0 19 Q14 13 30 5',
];

export const GATE_SIZE = { w: 30, h: 25 };

/** `count` strokes of a gate; or, with `only`, just the last of them. */
export function gateSheet(count: number, only = false): Sheet {
  const from = only ? count - 1 : 0;
  const toneOf = (at: number) => (at === 4 ? colour.pink : colour.white);
  return drawSheet(
    `gate-${count}-${only}`,
    GATE_SIZE.w,
    GATE_SIZE.h,
    (canvas) => {
      for (let at = from; at < count; at++) chalk(canvas, svg(GATE[at]), toneOf(at), 2.7, at + 2);
    },
    inChalk(GATE_SIZE.w, GATE_SIZE.h, colour.white, GATE.slice(from, count).map((d, at) => ({ d, stroke: 2.2, colour: toneOf(from + at) }))),
  );
}

/** A patch rubbed solid with the side of the chalk, to write on. */
export function patchSheet(w: number, h: number): Sheet {
  const d =
    `M9 2 Q${w * 0.4} 0 ${w - 10} 2 Q${w} 3 ${w - 1} ${h * 0.5} Q${w} ${h - 3} ${w - 11} ${h - 2} ` +
    `Q${w * 0.5} ${h} 10 ${h - 1} Q1 ${h - 2} 1 ${h * 0.5} Q0 3 9 2 Z`;
  return drawSheet(
    'patch',
    w,
    h,
    (canvas) => chalkFill(canvas, svg(d), colour.yellow, 4),
    inChalk(w, h, '#D3C07E', [{ d }], 4),
  );
}

/** A hand-drawn outline for a quieter choice. */
export function outlineSheet(w: number, h: number): Sheet {
  const r = h * 0.36;
  const d =
    `${wavering(r, 2, w - r, 1, randomFrom(21))} Q${w - 1} 2 ${w - 2} ${h * 0.5} Q${w - 1} ${h - 2} ${w - r} ${h - 2} ` +
    `L${r} ${h - 1} Q1 ${h - 1} 2 ${h * 0.5} Q1 1 ${r + 6} 3`;
  return drawSheet(
    'outline',
    w,
    h,
    (canvas) => chalk(canvas, svg(d), colour.dusty, 2, 5),
    inChalk(w, h, colour.dusty, [{ d, stroke: 1.6 }], 4),
  );
}

/** What an eraser leaves: soft streaks of dust, never quite clean. */
export function smearSheet(w: number, h: number): Sheet {
  return drawSheet(
    'smear',
    w,
    h,
    (canvas) => {
      const random = randomFrom(33);
      let d = `M${w * 0.09} ${h * 0.5}`;
      const passes = 7;
      for (let pass = 1; pass <= passes; pass++) {
        const x = w * (0.09 + (0.82 * pass) / passes);
        const y = h * (pass % 2 ? 0.28 + random() * 0.12 : 0.64 + random() * 0.12);
        d += ` Q${x - w * 0.09} ${y + (pass % 2 ? -h * 0.1 : h * 0.1)} ${x} ${y}`;
      }
      const path = svg(d);
      const wide = Math.min(38, h * 0.36);
      const dust = (seed: number, stroke: number, gain: number, sigma: number) =>
        canvas.drawPath(
          path,
          blurred(strokeWith(noisePaint(canvas, colour.white, { fx: 0.02, fy: 0.12, octaves: 3, seed, gain, floor: 0.42 }), stroke), sigma),
        );
      dust(4, wide, 0.8, 9);
      dust(9, wide * 0.7, 0.8, 5);
    },
    // Nothing of it shows until something has been rubbed out.
    { density: 1, pad: 22, rank: 3 },
  );
}

/** A curling arrow: "turn the board over". */
export function arrowSheet(): Sheet {
  const [curl, head] = ['M4 12 Q30 -4 50 12 Q66 27 40 34 Q24 34 34 22 Q48 14 66 40', 'M52 40 Q60 41 67 43 Q68 34 70 27'];
  return drawSheet(
    'arrow',
    74,
    54,
    (canvas) => {
      chalk(canvas, svg(curl), colour.yellow, 2.8, 2);
      chalk(canvas, svg(head), colour.yellow, 2.8, 5);
    },
    inChalk(74, 54, colour.yellow, [{ d: curl + head, stroke: 2.3 }], 4),
  );
}

/** A card with writing on it: this dish has its recipe written down. */
export function recipeSheet(hex: string): Sheet {
  const [card, words] = ['M2 2 Q7 1 12 2 Q13 8 12 15 Q7 16 2 15 Q1 8 2 2', 'M4.5 6 L9.5 5.8 M4.5 9 L9.6 8.8 M4.5 12 L8 11.9'];
  return drawSheet(
    `recipe-${hex}`,
    14,
    17,
    (canvas) => {
      chalk(canvas, svg(card), hex, 1.7, 4);
      chalk(canvas, svg(words), hex, 1.3, 6);
    },
    inChalk(14, 17, hex, [{ d: card, stroke: 1.4 }, { d: words, stroke: 1.1 }]),
  );
}

/** A small arrow pointing at the dish that is up next. */
export function pointerSheet(): Sheet {
  const [shaft, head] = ['M1 7 Q8 5 16 7', 'M10 2 Q14 5 16 7 Q13 9 10 13'];
  return drawSheet(
    'pointer',
    18,
    14,
    (canvas) => {
      chalk(canvas, svg(shaft), colour.yellow, 2.4, 2);
      chalk(canvas, svg(head), colour.yellow, 2.4, 3);
    },
    inChalk(18, 14, colour.yellow, [{ d: shaft + head, stroke: 2 }]),
  );
}

const DOODLES = {
  /** A soup bowl with steam coming off it. */
  bowl: [
    'M6 27 Q33 22 60 27 Q57 50 40 52 L26 52 Q10 49 6 27',
    'M6 27 Q33 33 60 27',
    'M22 18 Q18 13 22 9 Q26 5 22 1',
    'M33 18 Q29 12 33 8 Q37 4 34 0',
    'M44 18 Q40 13 44 9 Q48 5 44 1',
  ],
  /** A casserole with its lid on. */
  pot: [
    'M10 26 L12 48 Q13 53 19 53 L47 53 Q53 53 54 48 L56 26',
    'M6 26 Q33 23 60 26',
    'M11 24 Q14 12 33 11 Q52 12 55 24',
    'M29 11 Q29 5 33 5 Q38 5 37 11',
    'M10 33 Q2 32 3 38 Q4 42 11 41',
    'M56 33 Q64 32 63 38 Q62 42 55 41',
  ],
  /** A steamed pudding with sauce running down it. */
  pudding: [
    'M15 44 Q14 16 33 14 Q52 16 51 44',
    'M5 46 Q33 51 61 46',
    'M12 48 Q33 58 54 48',
    'M17 28 Q20 36 24 29 Q28 40 33 31 Q38 38 42 29 Q46 35 49 28',
    'M33 14 Q28 7 34 5 Q40 7 33 14',
  ],
  /** A fish, for fish. */
  fish: [
    'M4 30 Q22 8 48 28 Q24 50 4 30',
    'M47 28 Q56 20 62 15 Q58 28 63 41 Q55 37 47 28',
    'M17 21 Q22 30 16 38',
    'M10 27 L11 28',
    'M27 22 Q31 25 27 28 M34 25 Q38 28 34 31 M27 33 Q31 35 28 39',
  ],
  /** A covered plate, when we know nothing about it. */
  cloche: [
    'M8 42 Q9 14 33 13 Q57 14 58 42',
    'M3 43 Q33 40 63 43',
    'M8 48 Q33 52 58 48',
    'M30 12 Q29 5 33 5 Q38 5 36 12',
    'M18 33 Q19 24 28 20',
  ],
  /** For a board that is not a menu at all. */
  star: [
    'M33 6 Q37 16 41 23 Q51 23 61 25 Q52 32 46 38 Q48 47 51 55 Q42 50 33 45 Q24 50 15 55 Q18 46 20 38 Q13 32 5 25 Q16 24 25 23 Q30 14 33 6',
    'M29 30 Q33 27 37 30',
    'M57 8 L60 3 M61 13 L65 11 M9 9 L5 5',
  ],
} as const;

export type Doodle = keyof typeof DOODLES;
export const DOODLE_SIZE = { w: 66, h: 58 };

export function doodleFor(item: ItemView): Doodle {
  if (item.tags?.includes('fish')) return 'fish';
  const course = (item.group ?? '').toLowerCase();
  if (/pudding|dessert|bake|cake|sweet/.test(course)) return 'pudding';
  if (/soup|starter/.test(course) || /soup|broth|ramen/i.test(item.title)) return 'bowl';
  return /main|dinner|supper/.test(course) ? 'pot' : 'cloche';
}

/** A line down the board between two pieces of writing. */
export function dividerSheet(h: number): Sheet {
  return drawSheet(
    'divider',
    8,
    h,
    (canvas) => {
      for (let y = 4, at = 0; y < h - 8; y += 17, at++) {
        chalk(canvas, svg(`M${4 + (at % 3) * 0.5} ${y} Q${3.4 + (at % 2)} ${y + 5} 4 ${Math.min(h - 2, y + 9)}`), colour.dusty, 1.7, at + 3);
      }
    },
    { pad: 3 },
  );
}

export function doodleSheet(doodle: Doodle): Sheet {
  const toneOf = (at: number) => (at === 0 ? colour.white : at > 1 ? colour.pink : colour.dusty);
  return drawSheet(
    `doodle-${doodle}`,
    DOODLE_SIZE.w,
    DOODLE_SIZE.h,
    (canvas) =>
      DOODLES[doodle].forEach((d, at) => chalk(canvas, svg(d), toneOf(at), 2.1, at + 2)),
    inChalk(DOODLE_SIZE.w, DOODLE_SIZE.h, colour.white, DOODLES[doodle].map((d, at) => ({ d, stroke: 1.7, colour: toneOf(at) }))),
  );
}

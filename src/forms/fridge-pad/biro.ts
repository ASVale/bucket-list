import { randomFrom } from './hand';

/** A biro line: ink laid down by a ball under a hand that presses, wavers and lifts. */

/** Height of the band a strike is drawn in, and where its middle is. */
export const STRIKE = { height: 26, middle: 13, over: 7 } as const;

const n = (value: number) => value.toFixed(1);

interface Dot {
  x: number;
  y: number;
  /** Half the width of the ink here. */
  half: number;
}

/** Outline of a stroke whose width changes along it, as a closed path. */
function outline(dots: Dot[]): string {
  const upper: string[] = [];
  const lower: string[] = [];
  dots.forEach(({ x, y, half }, at) => {
    const before = dots[at - 1] ?? dots[at];
    const after = dots[at + 1] ?? dots[at];
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const [nx, ny] = [(-(after.y - before.y) / length) * half, ((after.x - before.x) / length) * half];
    upper.push(`${n(x - nx)} ${n(y - ny)}`);
    lower.unshift(`${n(x + nx)} ${n(y + ny)}`);
  });
  return `M${upper.join('L')}L${lower.join('L')}Z`;
}

function pass(from: number, to: number, y: number, random: () => number, press: number): string {
  const length = Math.abs(to - from);
  const steps = Math.max(5, Math.round(length / 4));
  // Two slow waves and a tremor, all out of step with one another.
  const waves = [
    { size: 1 + random() * 1.7, span: 55 + random() * 60, at: random() * 7 },
    { size: 0.5 + random() * 0.8, span: 22 + random() * 18, at: random() * 7 },
    { size: 0.22, span: 8 + random() * 4, at: random() * 7 },
  ];
  const lean = (random() - 0.5) * 5;
  const flick = (random() - 0.7) * 5;
  const heavy = { span: 34 + random() * 50, at: random() * 7 };
  const dots: Dot[] = [];
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const along = length * t;
    let dy = lean * (t - 0.5) + flick * Math.max(0, t - 0.86) * 6;
    for (const { size, span, at } of waves) dy += Math.sin((along / span) * Math.PI * 2 + at) * size;
    // It goes down firmly, eases off, bears down here and there, and lifts.
    const down = 1 + 0.45 * Math.max(0, 1 - along / 7);
    const bearing = 0.86 + 0.24 * Math.sin((along / heavy.span) * Math.PI * 2 + heavy.at);
    const lift = Math.min(1, 0.22 + ((length - along) / 13) * 0.78);
    dots.push({ x: from + (to - from) * t, y: y + dy, half: press * down * bearing * lift });
  }
  return outline(dots);
}

/**
 * Ink across `width` points of writing, a little over at both ends. No two
 * seeds give the same line; one seed always gives the same one.
 * @param twice go back over it, as the other person does
 */
export function strikePath(width: number, seed: number, twice = false): string {
  const random = randomFrom(seed);
  const end = Math.max(12, width + STRIKE.over * 2);
  const from = 1.5 + random() * 3;
  const to = end - 1.5 - random() * 3;
  if (!twice) return pass(from, to, STRIKE.middle, random, 1.25);
  return (
    pass(from, to, STRIKE.middle - 2.2, random, 1.05) +
    pass(to - 2 - random() * 5, from + 2 + random() * 8, STRIKE.middle + 2.8, random, 0.95)
  );
}

/** A ring drawn quickly round something, its ends crossing. */
export function ringPath(w: number, h: number, seed: number): string {
  const random = randomFrom(seed);
  const start = 2.9 + random() * 0.5;
  const squash = 0.05 + random() * 0.05;
  const steps = 46;
  const dots: Dot[] = [];
  for (let step = 0; step <= steps; step++) {
    const t = step / steps;
    const angle = start + t * (Math.PI * 2 + 0.62);
    const swell = 1 - squash * (1 - t) + 0.025 * Math.sin(angle * 2 + start);
    dots.push({
      x: w / 2 + Math.cos(angle) * (w / 2 - 3) * swell,
      y: h / 2 + Math.sin(angle) * (h / 2 - 3) * swell,
      half: (0.8 + 0.3 * Math.sin(t * 9 + start)) * Math.min(1, 0.3 + (1 - t) * 8),
    });
  }
  return outline(dots);
}

/** A tick in one movement. */
export const tickPath = (seed: number): string => {
  const random = randomFrom(seed);
  const low = 14 + random() * 2;
  return `M2 ${n(8 + random() * 2)}Q5 ${n(10 + random())} 7 ${n(low)}Q${n(10 + random() * 2)} 7 ${n(19 + random() * 2)} ${n(1 + random() * 2)}`;
};

/** The torn fringe left at a perforation: teeth of uneven length along the top of a strip. */
export function fringePath(width: number, depth: number, seed: number, up: boolean): string {
  const random = randomFrom(seed);
  const pitch = 5.2;
  const count = Math.ceil(width / pitch);
  let d = up ? `M0 ${depth}` : 'M0 0';
  for (let at = 0; at <= count; at++) {
    const x = Math.min(width, at * pitch);
    const torn = random() < 0.16 ? 0.95 : 0.35 + random() * 0.35;
    const edge = up ? depth * (1 - torn) : depth * torn;
    const nick = up ? depth * 0.92 : depth * 0.1;
    d += `L${n(x)} ${n(edge)}L${n(Math.min(width, x + pitch * 0.62))} ${n(edge + (random() - 0.5) * 1.4)}L${n(Math.min(width, x + pitch * 0.8))} ${n(nick)}`;
  }
  return `${d}L${n(width)} ${up ? depth : 0}Z`;
}

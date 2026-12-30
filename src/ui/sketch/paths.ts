/**
 * Hand-drawn line work for the stationery layer. Every path is a pure function
 * of its size and seed, so a mark never "re-wobbles" when a screen re-renders.
 */

/** Small seeded generator (mulberry32): 0 to 1. */
function random(seed: number): () => number {
  let state = seed * 7919 + 13;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (value: number) => value.toFixed(1);

/** One pencil stroke from a to b with a slight bow. */
export function roughLine(x1: number, y1: number, x2: number, y2: number, seed = 1): string {
  const r = random(seed);
  const wobble = () => (r() - 0.5) * 3;
  const mx = (x1 + x2) / 2 + wobble();
  const my = (y1 + y2) / 2 + wobble();
  return `M${n(x1)} ${n(y1 + wobble() / 2)}Q${n(mx)} ${n(my)} ${n(x2)} ${n(y2 + wobble() / 2)}`;
}

/** A box drawn as four separate strokes that overshoot at the corners. */
export function roughBox(width: number, height: number, seed = 1): string {
  const [l, t, right, b] = [3, 3, width - 3, height - 3];
  return [
    roughLine(l - 2, t, right + 1, t, seed),
    roughLine(right, t - 2, right, b + 2, seed + 1),
    roughLine(right + 2, b, l - 1, b, seed + 2),
    roughLine(l, b + 1, l, t - 1, seed + 3),
  ].join('');
}

/** A filled slab whose edges are not quite straight, like a rubber stamp. */
export function roughSlab(width: number, height: number, seed = 1): string {
  const r = random(seed);
  const j = () => r() * 2.4;
  const c = 7;
  const top = j();
  return (
    `M${n(c)} ${n(top)}Q${n(width / 2)} ${n(j())} ${n(width - c)} ${n(j())}` +
    `Q${n(width - j())} ${n(1)} ${n(width - j())} ${n(c)}Q${n(width - j())} ${n(height / 2)} ${n(width - j())} ${n(height - c)}` +
    `Q${n(width - 1)} ${n(height - j())} ${n(width - c)} ${n(height - j())}Q${n(width / 2)} ${n(height - j())} ${n(c)} ${n(height - j())}` +
    `Q${n(1)} ${n(height - j())} ${n(j())} ${n(height - c)}Q${n(j())} ${n(height / 2)} ${n(j())} ${n(c)}Q${n(1)} ${n(top)} ${n(c)} ${n(top)}Z`
  );
}

/** A quick pencil ring: goes round a little more than once and does not close. */
export function roughRing(width: number, height: number, seed = 1): string {
  const r = random(seed);
  const [cx, cy] = [width / 2, height / 2];
  const [rx, ry] = [width / 2 - 4, height / 2 - 4];
  const start = -2.3 + r() * 0.4;
  const steps = 56;
  const sweep = Math.PI * 2 + 0.55;
  const drift = 0.05 + r() * 0.03;
  let path = '';
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = start + sweep * t;
    const swell = 1 - drift + drift * 2 * t * (0.6 + 0.4 * Math.sin(angle * 2));
    const x = cx + Math.cos(angle) * rx * swell;
    const y = cy + Math.sin(angle) * ry * swell;
    path += `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`;
  }
  return path;
}

/** A single highlighter pass: slanted ends, uneven edges. */
export function highlighterSwipe(width: number, height: number, seed = 1): string {
  const r = random(seed);
  const j = () => r() * 3;
  return (
    `M${n(3 + j())} ${n(2 + j())}Q${n(width * 0.4)} ${n(j())} ${n(width - j())} ${n(1 + j())}` +
    `L${n(width - 3 - j())} ${n(height - 1 - j())}Q${n(width * 0.5)} ${n(height - j())} ${n(j())} ${n(height - j())}Z`
  );
}

/** A wavy underline. */
export function squiggle(width: number, height: number): string {
  const waves = Math.max(2, Math.round(width / 22));
  const step = width / waves;
  let path = `M1 ${n(height / 2)}`;
  for (let i = 0; i < waves; i++) {
    path += `q${n(step / 4)} ${n(-height / 2)} ${n(step / 2)} 0t${n(step / 2 - (i === waves - 1 ? 2 : 0))} 0`;
  }
  return path;
}

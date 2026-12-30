import { disc, leaf, star } from './shapes';

/** Papers for the boards: a figure repeated until the sheet is full. Two colours, one string of path each. */
export interface Sheet {
  fill: [string, string];
  line: [string, string];
}

type Paper = (w: number, h: number, step: number, run: () => number) => Sheet;

function each(w: number, h: number, dx: number, dy: number, half: boolean, draw: (x: number, y: number, at: number) => void) {
  for (let row = 0, y = 0; y < h + dy; row++, y += dy) {
    for (let col = 0, x = half && row % 2 ? -dx / 2 : 0; x < w + dx; col++, x += dx) draw(x, y, row + col);
  }
}

const PAPERS: Record<string, Paper> = {
  /** Overlapping fish scales. */
  scales: (w, h, s) => {
    const out: Sheet = { fill: ['', ''], line: ['', ''] };
    each(w, h, s, s / 2, true, (x, y) => {
      for (const [at, r] of [0.5, 0.34, 0.18].entries()) out.line[at % 2] += `M${x - s * r} ${y}A${s * r} ${s * r} 0 0 1 ${x + s * r} ${y}`;
    });
    return out;
  },
  /** Sprigs, every other one leaning the other way. */
  sprigs: (w, h, s, run) => {
    const out: Sheet = { fill: ['', ''], line: ['', ''] };
    each(w, h, s, s * 0.86, true, (x, y, at) => {
      const lean = (at % 2 ? 14 : -14) + (run() - 0.5) * 8;
      for (const turn of [-52, 0, 52]) out.fill[0] += leaf(x, y, s * (turn ? 0.3 : 0.4), -90 + lean + turn, 0.3);
      out.fill[1] += disc(x + s * 0.02, y + s * 0.13, s * 0.055);
    });
    return out;
  },
  /** Paste paper: a comb drawn through wet colour. */
  combed: (w, h, s) => {
    const out: Sheet = { fill: ['', ''], line: ['', ''] };
    const step = s * 0.2;
    for (let at = 0, y = -s; y < h + s; at++, y += step) {
      let d = `M${-s} ${y}`;
      for (let x = -s; x < w + s; x += s) d += `q${s / 4} ${-s * 0.42} ${s / 2} 0t${s / 2} 0`;
      out.line[at % 5 === 0 ? 1 : 0] += d;
    }
    return out;
  },
  /** Lozenges with a pip in each. */
  lozenges: (w, h, s) => {
    const out: Sheet = { fill: ['', ''], line: ['', ''] };
    each(w, h, s * 0.8, s * 0.6, true, (x, y, at) => {
      const [a, b] = [s * 0.32, s * 0.48];
      out.line[0] += `M${x} ${y - b}L${x + a} ${y}L${x} ${y + b}L${x - a} ${y}Z`;
      out.fill[at % 2] += disc(x, y, s * 0.075);
    });
    return out;
  },
  /** Small stars, and dots between them. */
  stars: (w, h, s) => {
    const out: Sheet = { fill: ['', ''], line: ['', ''] };
    each(w, h, s * 0.8, s * 0.4, true, (x, y) => {
      out.fill[0] += star(x, y, s * 0.23);
      out.fill[1] += disc(x + s * 0.4, y, s * 0.045);
    });
    return out;
  },
  /** Herringbone. */
  herring: (w, h, s) => {
    const out: Sheet = { fill: ['', ''], line: ['', ''] };
    each(w, h, s * 0.6, s * 0.24, false, (x, y, at) => {
      out.line[at % 4 === 0 ? 1 : 0] += `M${x} ${y}l${s * 0.3} ${-s * 0.2}l${s * 0.3} ${s * 0.2}`;
    });
    return out;
  },
};

export function paperFor(which: number, w: number, h: number, step: number, run: () => number): Sheet {
  const names = Object.keys(PAPERS);
  return PAPERS[names[which % names.length]](w, h, step, run);
}

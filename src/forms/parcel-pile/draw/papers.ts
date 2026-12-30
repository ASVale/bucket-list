import { BlendMode, type SkCanvas } from '@shopify/react-native-skia';

import { PAPERS, type WrappingPaper } from '../palette';
import { grain, gradient, paintOf, pathOf, rect } from './brush';

/**
 * The wrapping papers. Each is a repeat, printed one plate at a time and a hair
 * out of register as cheap paper is, and runs off the edges of whatever it is
 * cut to. `scale` is the size of the print; `from` where on the roll it was cut.
 */
export const paperAt = (index: number): WrappingPaper => PAPERS[index % PAPERS.length];

/** Out of register: every plate after the first lands a little off. */
const OFF = 0.35;

const star = (r: number, turn = 0) => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = ((i * 36 - 90 + turn) * Math.PI) / 180;
    const at = i % 2 ? r * 0.44 : r;
    return `${(Math.cos(angle) * at).toFixed(2)} ${(Math.sin(angle) * at).toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
};
const LEAF = 'M0 0C1.4 -2.6 4.2 -3.2 6.4 -2.4C5.2 -0.2 2.6 1 0 0Z';

type Print = (canvas: SkCanvas, w: number, h: number, paper: WrappingPaper) => void;

/** Calls `draw` at every place of a half-drop repeat that shows. */
function halfDrop(w: number, h: number, dx: number, dy: number, draw: (x: number, y: number, column: number, row: number) => void) {
  for (let column = -1; column * dx < w + dx; column++) {
    for (let row = -1; row * dy < h + dy; row++) draw(column * dx, row * dy + (column % 2 ? dy / 2 : 0), column, row);
  }
}

const PRINTS: Record<WrappingPaper['pattern'], Print> = {
  dots(canvas, w, h, { inks }) {
    const [cream, pink] = [paintOf(inks[0]), paintOf(inks[1])];
    halfDrop(w, h, 9, 14, (x, y, column, row) => {
      const odd = (column + row * 2) % 3 === 0;
      canvas.drawCircle(x + (odd ? OFF : 0), y, odd ? 2.2 : 2.5, odd ? pink : cream);
    });
  },
  stars(canvas, w, h, { inks }) {
    const [gold, tiny, faint] = [paintOf(inks[0]), paintOf(inks[1]), paintOf(inks[2])];
    const shapes = [pathOf(star(4.6, -8)), pathOf(star(3.3, 14))];
    halfDrop(w, h, 15, 21, (x, y, column, row) => {
      canvas.save();
      canvas.translate(x, y);
      canvas.drawPath(shapes[(column + row + 4) % 2], gold);
      canvas.restore();
      canvas.drawCircle(x + 7.2, y + 3.4, 0.85, tiny);
      canvas.drawCircle(x + 3.6, y + 10.6, 0.6, faint);
      canvas.drawCircle(x + 10.4, y - 5.2, 0.6, faint);
    });
  },
  tartan(canvas, w, h, { inks }) {
    // The sett: how wide each band is and which ink, the same both ways, and half as strong as it is woven.
    const sett: [at: number, size: number, ink: string, strength: number][] = [
      [0, 9, inks[0], 0.46], [11.5, 1, inks[2], 0.75], [14.5, 3.4, inks[0], 0.34], [21, 1.1, inks[1], 0.8], [24.5, 3.4, inks[0], 0.34],
    ];
    const size = 30;
    for (const across of [true, false]) {
      for (let at = -size; at < (across ? w : h) + size; at += size) {
        for (const [offset, wide, ink, strength] of sett) {
          canvas.drawRect(across ? rect(at + offset, 0, wide, h) : rect(0, at + offset, w, wide), paintOf(ink, strength));
        }
      }
    }
    // The twill, on the slant.
    const twill = paintOf('#000000', 0.16, 0.45);
    let lines = '';
    for (let x = -h; x < w; x += 1.7) lines += `M${x.toFixed(1)} ${h}L${(x + h).toFixed(1)} 0`;
    canvas.drawPath(pathOf(lines), twill);
  },
  stripes(canvas, w, h, { inks }) {
    let wide = '';
    let thin = '';
    const lean = h * 0.8;
    for (let x = -lean - 20; x < w + 20; x += 15) {
      wide += `M${x} ${h}l${lean} ${-h}h4.6l${-lean} ${h}Z`;
      thin += `M${x + 9.1} ${h}l${lean} ${-h}h1.1l${-lean} ${h}Z`;
    }
    canvas.drawPath(pathOf(wide), paintOf(inks[0]));
    canvas.save();
    canvas.translate(OFF, 0);
    canvas.drawPath(pathOf(thin), paintOf(inks[1]));
    canvas.restore();
  },
  sprigs(canvas, w, h, { inks }) {
    const [leaf, berry, pale] = [paintOf(inks[0]), paintOf(inks[1]), paintOf(inks[2])];
    const shape = pathOf(LEAF);
    const stem = pathOf('M-5 5Q-1 1 5.5 -4.5');
    halfDrop(w, h, 19, 25, (x, y, column, row) => {
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate((column + row) % 2 ? 78 : -12, 0, 0);
      canvas.drawPath(stem, paintOf(inks[0], 1, 0.7));
      for (const [lx, ly, turn, paint] of [[-2.6, 2.7, -64, leaf], [-1.4, 1.5, 44, pale], [1.2, -1, -72, leaf], [2.4, -2, 36, leaf]] as const) {
        canvas.save();
        canvas.translate(lx, ly);
        canvas.rotate(turn, 0, 0);
        canvas.drawPath(shape, paint);
        canvas.restore();
      }
      canvas.restore();
      for (const [bx, by] of [[-6.2, 5.4], [-4.4, 7.4], [-7.2, 7.8]]) canvas.drawCircle(x + bx + OFF, y + by, 1.25, berry);
    });
  },
  scallops(canvas, w, h, { inks, ground }) {
    const size = 15;
    for (let row = 0; (row - 1) * size * 0.5 < h + size; row++) {
      for (let x = -size + (row % 2 ? size / 2 : 0); x < w + size; x += size) {
        const y = row * size * 0.5 - size * 0.5;
        canvas.drawCircle(x, y, size / 2, paintOf(row % 3 === 1 ? inks[1] : ground));
        for (const r of [size / 2 - 0.5, size / 2 - 2.9]) canvas.drawCircle(x, y, r, paintOf(inks[0], 0.92, 0.9));
        canvas.drawCircle(x, y + OFF, 1.7, paintOf(inks[2]));
      }
    }
  },
  gingham(canvas, w, h, { inks }) {
    const size = 13;
    for (let x = 0; x < w; x += size) canvas.drawRect(rect(x, 0, size / 2, h), paintOf(inks[0], 0.5));
    for (let y = 0; y < h; y += size) canvas.drawRect(rect(0, y, w, size / 2), paintOf(inks[1], 0.5));
    for (let x = 0; x < w; x += size) for (let y = 0; y < h; y += size) canvas.drawRect(rect(x, y, size / 2, size / 2), paintOf(inks[2], 0.35));
  },
  robins(canvas, w, h, { inks }) {
    // Not robins, on a second look: small round birds of no particular kind, all facing the wrong way.
    const body = pathOf('M-5.4 0.4C-4.6 -3.6 -0.8 -4.6 1.6 -3.2C2.4 -5.4 5 -5.2 5.4 -3.2L7 -2.6L5.4 -2C5.2 2.2 1.6 4 -1.4 3.2L-6.6 4.2Z');
    halfDrop(w, h, 21, 24, (x, y, column) => {
      canvas.save();
      canvas.translate(x, y);
      if (column % 2) canvas.scale(-1, 1);
      canvas.drawPath(body, paintOf(inks[0]));
      canvas.drawCircle(3.1 + OFF, -0.2, 2, paintOf(inks[1]));
      canvas.drawCircle(3.7, -3.3, 0.5, paintOf('#2A1526'));
      canvas.drawPath(pathOf('M-0.8 3.4V5.8M1 3.2V5.6'), paintOf(inks[0], 1, 0.6));
      canvas.restore();
      canvas.drawCircle(x + 10.5, y + 0.6, 0.8, paintOf(inks[1]));
    });
  },
};

/** Lays it over 0, 0 to w, h. Clip first. */
export function layPaper(canvas: SkCanvas, w: number, h: number, index: number, { scale = 1, from = 0 }: { scale?: number; from?: number } = {}) {
  const paper = paperAt(index);
  const [dx, dy] = [((from * 5.3) % 17) + 4, ((from * 3.1) % 13) + 3];
  canvas.drawRect(rect(-4, -4, w + 8, h + 8), paintOf(paper.ground));
  canvas.save();
  canvas.scale(scale, scale);
  canvas.translate(-dx, -dy);
  PRINTS[paper.pattern](canvas, w / scale + dx, h / scale + dy, paper);
  canvas.restore();
  // The tooth of the paper, and the ink lying unevenly on it.
  grain(canvas, w, h, 'tooth', 4, 0.2, { seed: 11 + index });
  grain(canvas, w, h, 'blotch', 2.4, 0.22, { seed: 5 + index, contrast: 2 });
}

/** A light from the top left across a flat side of it. */
export function sheen(canvas: SkCanvas, w: number, h: number, deep: string) {
  const light = gradient([0, 0], [w * 0.75, h * 1.2], ['rgba(255,255,255,0.34)', 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.2)'], [0, 0.35, 0.55, 1]);
  canvas.drawRect(rect(-4, -4, w + 8, h + 8), light);
  const side = gradient([w - 16, 0], [w, 0], ['rgba(0,0,0,0)', deep]);
  side.setAlphaf(0.5);
  side.setBlendMode(BlendMode.Multiply);
  canvas.drawRect(rect(w - 16, -4, 20, h + 8), side);
}

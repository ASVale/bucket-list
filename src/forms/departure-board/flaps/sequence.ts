import { CHARSET } from '../text';
import { TONES, type Tone } from '../palette';

/**
 * One cell's run of characters. `seq` holds glyph ids (tone row × charset
 * length + character), first the one showing now, last the one it settles on.
 */
export interface CellRun {
  /** Offset of the cell from the left of its strip. */
  x: number;
  seq: number[];
  /** Milliseconds before the first flap falls. */
  delay: number;
  /** Milliseconds from the first flap falling to the last one landing. */
  duration: number;
  /** 0 turns at a steady rate; 1 starts fast and slows to a stop. */
  ease: 0 | 1;
}

/** Text with the tone it is printed in, already padded to the strip's width. */
export interface Print {
  text: string;
  tone: Tone;
}

const SIZE = CHARSET.length;
const FLIP_MS = 62;

export const glyph = (char: string, tone: Tone) =>
  TONES.indexOf(tone) * SIZE + Math.max(0, CHARSET.indexOf(char));

/** The character `back` places before `index`, staying among its own kind. */
function before(index: number, back: number): number {
  const [first, count] = index <= 26 ? [1, 26] : index <= 36 ? [27, 10] : [37, SIZE - 37];
  return first + ((index - first - back + count * 2) % count);
}

/**
 * A few steps up to the target, as the drum would turn through them, printed
 * in the new tone: J … then L, M, N. Never the whole alphabet.
 */
function shortRun(from: number, to: number, toTone: Tone, steps: number): number[] {
  const target = to % SIZE;
  // Going blank, the letters passing are still in the colour being cleared.
  const base = target === 0 ? from - (from % SIZE) : TONES.indexOf(toTone) * SIZE;
  const run = [from];
  for (let back = steps - 1; back > 0; back--) {
    // Going blank should look like clearing, so it passes letters, not signs.
    run.push(base + (target === 0 ? 1 + ((from + back * 7) % 26) : before(target, back)));
  }
  run.push(to);
  return run;
}

export interface RippleOptions {
  delay: number;
  /** Extra wait per cell, so the change runs left to right. */
  stagger?: number;
  pitch: number;
}

/** The cells that must turn for one strip to change from `from` to `to`. */
export function ripple(from: Print, to: Print, options: RippleOptions): CellRun[] {
  const { delay, pitch, stagger = 14 } = options;
  const runs: CellRun[] = [];
  let order = 0;
  for (let index = 0; index < to.text.length; index++) {
    const start = glyph(from.text[index] ?? ' ', from.tone);
    const end = glyph(to.text[index], to.tone);
    // Blank flaps of the dark tones are the same flap.
    const bothBlank =
      start % SIZE === 0 && end % SIZE === 0 && (from.tone === 'next') === (to.tone === 'next');
    if (start === end || bothBlank) continue;
    const steps = end % SIZE === 0 ? 2 : 3 + (index % 2);
    runs.push({
      x: index * pitch,
      seq: shortRun(start, end, to.tone, steps),
      delay: delay + order * stagger,
      duration: steps * FLIP_MS,
      ease: 0,
    });
    order++;
  }
  return runs;
}

export interface ScrambleOptions {
  delay: number;
  duration: number;
  /** Extra settling time per cell. */
  stagger: number;
  pitch: number;
}

/** Every cell of a strip turning through random letters, slowing to a stop. */
export function scramble(from: Print, to: Print, options: ScrambleOptions): CellRun[] {
  const { delay, duration, stagger, pitch } = options;
  const base = TONES.indexOf(to.tone) * SIZE;
  return Array.from(to.text, (char, index) => {
    const length = duration + index * stagger;
    const steps = Math.max(4, Math.round(length / 105));
    const seq = [glyph(from.text[index] ?? ' ', from.tone)];
    let last = -1;
    for (let step = 1; step < steps; step++) {
      let letter = 1 + Math.floor(Math.random() * 26);
      if (letter === last) letter = 1 + (letter % 26);
      last = letter;
      seq.push(base + letter);
    }
    seq.push(glyph(char, to.tone));
    return { x: index * pitch, seq, delay: delay + index * 6, duration: length, ease: 1 };
  });
}

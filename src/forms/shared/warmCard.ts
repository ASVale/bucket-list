import { Skia } from '@shopify/react-native-skia';

import { without } from './baseline';
import { easelFor, type Easel } from './easel';
import { noisePaint } from './noiseTile';
import { painting } from './turns';

/**
 * The first time a graphics card is asked for a kind of drawing it builds a
 * small program for it, with the page held up until it has. Some kinds every
 * painted form asks for, through this folder's own code: the card itself has to
 * be set up, grain is worked out as noise (`noiseTile.ts`), and each sheet is
 * read back as a picture (`easel.web.ts`). Left to the first list that is
 * opened, those came to about a third of a second in which nothing answered,
 * on a slow machine, in the middle of the list appearing.
 *
 * So they are asked for here once, on a scrap nobody sees, while the home
 * screen is at rest: one to a quiet moment, never while anything is being
 * painted, and not for a while after a touch. Where there is no card (a phone,
 * a browser without one) there is nothing to do and nothing is done.
 *
 * What a form draws with its own brushes cannot be met ahead like this, since
 * it is not known here: `parts.ts` spreads those out as they come.
 */
const SIDE = 16;
/** Left alone for this long after a touch or a key. */
const AFTER_TOUCH_MS = 400;

type Kind = (easel: Easel) => void;

const noise = (octaves: number): Kind => ({ surface }) => {
  const paint = noisePaint(0.2, 0.2, octaves, SIDE, SIDE, false);
  try {
    surface.getCanvas().drawRect(Skia.XYWHRect(0, 0, SIDE, SIDE), paint);
    surface.flush();
  } finally {
    paint.dispose();
  }
};

const KINDS: readonly Kind[] = [
  // The card itself: a place to draw.
  ({ surface }) => surface.flush(),
  // Grain, of the two sorts nearly every tile is made of.
  noise(2),
  noise(3),
  // A tile read back to be laid, and a sheet read back as a picture.
  (easel) => easel.image()?.dispose(),
  (easel) => easel.picture()?.free(),
];

let begun = false;
let touched = 0;

export function warmCard(): void {
  if (begun || without('warm') || typeof window === 'undefined') return;
  begun = true;
  const touch = () => {
    touched = performance.now();
  };
  const signs = ['pointerdown', 'touchstart', 'wheel', 'keydown'] as const;
  signs.forEach((sign) => window.addEventListener(sign, touch, { capture: true, passive: true }));
  let at = 0;
  const over = () => signs.forEach((sign) => window.removeEventListener(sign, touch, { capture: true }));
  const next = () => {
    if (at >= KINDS.length) return over();
    const turn = () => {
      // Not now: look again in a while.
      if (painting() || performance.now() - touched < AFTER_TOUCH_MS) return void setTimeout(next, AFTER_TOUCH_MS);
      const easel = easelFor(SIDE, SIDE);
      // No card, or it has gone: sheets are painted the other way, which needs none of this.
      if (!easel) return over();
      try {
        easel.surface.getCanvas().clear(Float32Array.of(0, 0, 0, 0));
        KINDS[at++](easel);
      } catch {
        at = KINDS.length;
      } finally {
        easel.surface.dispose();
      }
      next();
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(turn);
    else setTimeout(turn, 200);
  };
  next();
}

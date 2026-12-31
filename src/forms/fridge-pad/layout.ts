import { grown, PAINTED } from '@/ui/a11y/textScale';

import type { Pen } from './page';

export interface PadLayout {
  width: number;
  height: number;
  /** Scale of the fittings against a 393 pt phone. */
  scale: number;
  chrome: { x: number; y: number; w: number };
  /** The two magnets that are the tabs: between the buttons, and over the top of the pad. */
  magnets: { x: number; y: number; w: number; h: number; gap: number };
  /** The pad on the door. */
  pad: { x: number; y: number; w: number; h: number };
  bind: number;
  /** Heading band, from the binding down to the double rule. */
  head: number;
  /** Of the head, the lines at its foot that say how to tick. */
  howTo: number;
  /** The strip at the foot. */
  foot: number;
  /** The printed margin line, and where writing starts. */
  margin: number;
  text: number;
  pen: Pen;
  /** Text enlargement asked for by the system, up to what the ruling can take. */
  grow: number;
  /** The pencil on its string, beside the pad. */
  pencil: { x: number; y: number; w: number; h: number };
  /** An iPad: the stretch of door beside the pad, for the notes under magnets. */
  door: { x: number; y: number; w: number; h: number } | null;
}

/** From this width the pad stays the size of a pad, and the door beside it is used. */
const REGULAR = 600;
const WIDEST = { upright: 404, flat: 436 };
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function layoutPad(
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  fontScale: number,
): PadLayout {
  const scale = clamp(width / 393, 0.84, 1.16);
  const grow = grown(fontScale, PAINTED);
  const wide = width >= REGULAR;
  const flat = wide && width >= 720;
  const side = width < 350 ? 8 : Math.round(16 * scale);
  const beside = Math.round((width < 350 ? 40 : 52) * scale);
  const top = Math.max(insets.top, 6);
  const y = Math.round(top + 40 + 31 * scale);
  const w = wide ? (flat ? WIDEST.flat : WIDEST.upright) : Math.round(width - side - beside);
  // Lying down the pencil hangs between the pad and the notes; standing up, under them.
  const between = flat ? beside + 14 : 24;
  const doorW = flat ? 214 : width - side - w - between - 16;
  const x = wide ? Math.max(side, Math.round((width - w - between - doorW) / 2)) : side;
  const h = Math.round(height - y - Math.max(insets.bottom, 10) - 2);
  // How to tick, under the name of the list: two lines of it on a narrow phone.
  const howTo = Math.round((width < 350 ? 28 : 10) * grow);
  const margin = Math.round((width < 350 ? 18 : 30) * scale);
  const text = margin + 10;
  // Never less than a thumb needs, whatever the size of the phone.
  const line = Math.round(44 * Math.max(1, scale) * grow);
  const bind = Math.round(15 * scale);
  // On a phone the back button is beside them; on an iPad only standing up is.
  const from = Math.max(x, side - 6 + 44 + 4);
  // Two buttons on the other side: add, and turn over.
  const to = Math.min(x + w - 2, width - side + 6 - 84 - 2);
  const gap = Math.round(6 * scale);
  const magnetW = Math.floor(Math.min(156, (to - from - gap) / 2));
  const magnets = { x: Math.round((from + to - magnetW * 2 - gap) / 2), y: top + 11, w: magnetW, h: y + bind - 8 - top, gap };
  const letters = clamp(scale, 0.92, 1.12) * grow;
  return {
    width,
    height,
    scale,
    chrome: { x: side - 6, y: top, w: width - side * 2 + 12 },
    magnets,
    pad: { x, y, w, h },
    bind,
    // Large, what is left goes under the name of the list, and not beside it.
    howTo,
    head: Math.round((grow > 1 ? 66 + 40 * grow : 68) * scale) + howTo,
    foot: Math.round(62 * Math.max(0.94, scale) * grow),
    margin,
    text,
    pen: { width: w - text - 14, line, title: 30 * letters, small: 20 * letters, heading: 21 * letters, struck: 25 * letters, large: grow > 1 },
    grow,
    pencil: wide && !flat
      ? { x: x + w + between + (doorW - beside) / 2, y: y + h - 330, w: beside - 4, h: 320 }
      : { x: x + w + 4, y: y + 12, w: beside - 4, h: Math.min(340 * scale, h * 0.62) },
    door: wide ? { x: x + w + between, y: y + 6, w: doorW, h: flat ? h - 6 : h - 360 } : null,
  };
}

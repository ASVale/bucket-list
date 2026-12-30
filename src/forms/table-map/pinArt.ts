import type { Mark } from './cuisine';
import { ink } from './palette';

/**
 * A place on the map is a place setting seen from above, drawn as SVG text so
 * that the very same drawing can be used on all three maps: as an `SvgXml` on
 * our own drawing and on Apple's map, and as the HTML of a marker on Google's.
 *
 *  - still to try: the table is laid. Fork to the left of the plate, knife to the right.
 *  - been: knife and fork lie together on the plate, handles towards you, which
 *    is how you tell a waiter you have finished.
 *  - several too close to tell apart: a stack of plates with how many.
 *
 * What is cooked there is the two letters in the well of the plate and the
 * pattern round its rim (`cuisine.ts`).
 */
export const PIN_BOX = 48;

export interface PinLook {
  mark?: Mark;
  done: boolean;
  next?: boolean;
  selected?: boolean;
}

/** The lettering face, with stand-ins for a page (Google's map in a web view) that does not have ours. */
const FACE = "SofiaSansCondensed_700Bold, 'Avenir Next Condensed', 'Arial Narrow', 'Roboto Condensed', sans-serif";

const esc = (text: string) =>
  text.replace(/[&<>"']/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[one] as string);

/** The pattern round a plate's rim, between the edge and the well. */
function rim(mark: Mark | undefined, cx: number, cy: number): string {
  if (!mark) return `<circle cx="${cx}" cy="${cy}" r="11" fill="none" stroke="${ink.chinaLine}" stroke-width="0.7"/>`;
  const ring = (r: number, width: number, extra = '') =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${mark.colour}" stroke-width="${width}"${extra}/>`;
  switch (mark.rim) {
    case 'band':
      return ring(10.9, 2.3);
    case 'rings':
      return ring(11.9, 0.9) + ring(9.9, 0.9);
    case 'dots':
      // 20 dots: the circumference of r=10.9 is 68.5, so each dot and gap takes 3.42.
      return ring(10.9, 2.1, ' stroke-linecap="round" stroke-dasharray="0.01 3.414"');
    case 'checks':
      // 14 squares, as on a bistro cloth.
      return ring(10.9, 2.5, ' stroke-dasharray="2.446 2.446"');
    case 'ticks':
      // A fluted edge: 36 fine strokes.
      return ring(10.9, 2.7, ' stroke-dasharray="0.75 1.152"') + ring(9.3, 0.5);
  }
}

function plate(mark: Mark | undefined, cx: number, cy: number, well = true): string {
  return (
    `<circle cx="${cx}" cy="${cy}" r="13" fill="${ink.china}" stroke="${ink.chinaLine}" stroke-width="0.8"/>` +
    rim(mark, cx, cy) +
    (well ? `<circle cx="${cx}" cy="${cy}" r="8.5" fill="${ink.china}" stroke="${ink.chinaShade}" stroke-width="0.6"/>` : '')
  );
}

const letters = (text: string, x: number, y: number, size: number) =>
  `<text x="${x}" y="${y}" font-family="${FACE}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${ink.sepia}">${esc(text)}</text>`;

/** A fork, tines up, its middle at `x`. */
function fork(x: number, top: number, bottom: number): string {
  const tine = (dx: number) => `M${x + dx} ${top}V${top + 6.2}`;
  return (
    `<path d="${tine(-1.8)}${tine(-0.6)}${tine(0.6)}${tine(1.8)}" stroke="${ink.steelDark}" stroke-width="0.7" stroke-linecap="round" fill="none"/>` +
    `<path d="M${x - 2.2} ${top + 5.6}h4.4c0 3-1 4.2-1.3 5.2l0.5 ${bottom - top - 12.2}c0 1.2-2.8 1.2-2.8 0l0.5-${bottom - top - 12.2}c-0.3-1-1.3-2.2-1.3-5.2z" fill="${ink.steel}" stroke="${ink.steelDark}" stroke-width="0.5" stroke-linejoin="round"/>`
  );
}

/** A table knife, blade up and edge to the left, its middle at `x`. */
function knife(x: number, top: number, bottom: number): string {
  const neck = top + (bottom - top) * 0.56;
  return (
    `<path d="M${x + 1.2} ${top}c-2.6 1.6-3 7-2.6 ${neck - top}h2.6z" fill="${ink.steel}" stroke="${ink.steelDark}" stroke-width="0.5" stroke-linejoin="round"/>` +
    `<path d="M${x - 1.3} ${neck}h2.6l0.2 ${bottom - neck - 1}c0 1.3-3 1.3-3 0z" fill="${ink.steel}" stroke="${ink.steelDark}" stroke-width="0.5" stroke-linejoin="round"/>`
  );
}

/** The little card that stands on a table that is spoken for. */
const tent =
  `<path d="M33.5 12.5l2.2-8.2h7.6l2.2 8.2z" fill="${ink.china}" stroke="${ink.sepia}" stroke-width="0.6" stroke-linejoin="round"/>` +
  `<path d="M35.2 9.4h8.6" stroke="${ink.tomato}" stroke-width="1.6"/>`;

/** One place. The plate's middle is the middle of the box, and that is where the place is. */
export function pinSvg({ mark, done, next, selected }: PinLook): string {
  const c = PIN_BOX / 2;
  const parts: string[] = [];
  if (selected) {
    parts.push(`<circle cx="${c}" cy="${c}" r="17.2" fill="${ink.tomato}" fill-opacity="0.16" stroke="${ink.tomato}" stroke-width="1.4"/>`);
  }
  parts.push(`<ellipse cx="${c + 1.2}" cy="${c + 2.2}" rx="13.4" ry="13" fill="${ink.sepia}" fill-opacity="0.26"/>`);
  if (!done) {
    parts.push(fork(5.4, 12.5, 36), knife(42.6, 12, 36));
    parts.push(plate(mark, c, c));
    if (mark) parts.push(letters(mark.letters, c, c + 3.5, 10.2));
  } else {
    parts.push(plate(mark, c, c));
    // The letters keep the well to themselves; the cutlery lies together on the right of the rim.
    if (mark) parts.push(letters(mark.letters, c - 2, c + 3.4, 9.6));
    // Laid together at half past six, a little askew, handles over the edge.
    parts.push(`<g transform="rotate(-7 ${c + 10} ${c + 2})">${fork(c + 8.2, 10.5, 41)}${knife(c + 12.2, 10, 41)}</g>`);
    // And ticked off in biro, as on the menu.
    parts.push(`<path d="M5.2 12.4c1.5 1.3 2.5 2.6 3.4 4.6 2.2-4.6 5-8.2 9-10.8" stroke="${ink.biro}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
  }
  if (next && !done) parts.push(tent);
  return svg(parts.join(''));
}

/** Several places as a stack of plates with how many. `mark` only when they all cook the same thing. */
export function pileSvg(count: number, options: { mark?: Mark; allDone?: boolean; selected?: boolean } = {}): string {
  const c = PIN_BOX / 2;
  const parts: string[] = [];
  if (options.selected) {
    parts.push(`<circle cx="${c}" cy="${c}" r="18.6" fill="${ink.tomato}" fill-opacity="0.16" stroke="${ink.tomato}" stroke-width="1.4"/>`);
  }
  parts.push(`<ellipse cx="${c + 2}" cy="${c + 5.4}" rx="14" ry="13.2" fill="${ink.sepia}" fill-opacity="0.28"/>`);
  // Each plate a little up and to the left of the one under it, as a careless stack is.
  const steps = count > 5 ? 3 : count > 2 ? 2 : 1;
  for (let under = steps; under >= 1; under--) {
    parts.push(
      `<circle cx="${c + under * 0.9}" cy="${c + under * 2.2}" r="13" fill="${ink.china}" stroke="${ink.chinaLine}" stroke-width="0.8"/>` +
        `<circle cx="${c + under * 0.9}" cy="${c + under * 2.2}" r="11.6" fill="none" stroke="${ink.chinaShade}" stroke-width="0.6"/>`,
    );
  }
  parts.push(plate(options.mark, c, c));
  const text = count > 99 ? '99+' : String(count);
  parts.push(letters(text, c, c + 3.9, text.length > 2 ? 8.4 : 11));
  return svg(parts.join(''));
}

/** A plate on its own, for the key and the rows of the menu: no shadow, no cutlery. */
export function plateSvg(mark: Mark | undefined, withLetters = true): string {
  const c = PIN_BOX / 2;
  return svg(plate(mark, c, c) + (mark && withLetters ? letters(mark.letters, c, c + 3.5, 10.2) : ''), `${c - 14} ${c - 14} 28 28`);
}

function svg(body: string, viewBox = `0 0 ${PIN_BOX} ${PIN_BOX}`): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>`;
}

/** What a screen reader says for a pin. */
export function pinLabel(title: string, look: { cuisine?: string; done: boolean; doneWord: string; todoWord: string; next?: boolean }): string {
  return [title, look.cuisine, look.done ? look.doneWord : look.todoWord, look.next ? 'next' : ''].filter(Boolean).join(', ');
}

/** A fork on its own, tines up, in a box 12 wide and 48 tall: for the place setting on a card, where it moves. */
export const forkSvg = (): string => svg(fork(6, 2.5, 46), '0 0 12 48');
/** And the knife that goes with it. */
export const knifeSvg = (): string => svg(knife(6, 2, 46), '0 0 12 48');

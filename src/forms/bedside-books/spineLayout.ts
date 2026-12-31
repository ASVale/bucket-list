import type { ItemView } from '@/core';

import { bindingOf, type Binding } from './binding';
import { setType, type Face, type SetType } from './typeset';

/** Where everything goes on a spine lying on its side, its name reading left to right. */
export interface SpineLayout {
  b: Binding;
  title: { set: SetType; x: number; y: number; width: number };
  author: { set: SetType; face: Face; x: number; y: number; width: number; boxed: boolean } | null;
  /** The pasted label, or the block of colour the author stands in. */
  box: { x: number; width: number } | null;
  /** Where the decoration at the head and the foot has to stop. */
  head: number;
  tail: number;
}

/** Room taken at the head and the foot by what is printed there. */
function ends({ design, hard }: Binding, thick: number): [number, number] {
  switch (design) {
    case 'cutout': return [13, 13 + thick * 0.52];
    case 'field': return [13 + thick * 0.46, 13];
    case 'blocks': return [thick * 0.5 + 9, 12];
    case 'boards': return [22, 22];
    case 'press': return [29, 28];
    case 'initial': return [hard ? 22 : 17, hard ? 22 : 17];
    case 'poster': return [12, 11];
  }
}

const HAIR = 1.5;

type Printed = Pick<ItemView, 'title' | 'subtitle' | 'group' | 'facts'>;

/** For bigger words both the name and the author grow; but where that would squeeze the name, the author stays as it was. */
export function layoutSpine(item: Printed, length: number, thick: number, grown = 1): SpineLayout {
  const bigger = layOut(item, length, thick, grown);
  if (grown === 1) return bigger;
  const usual = layOut(item, length, thick, 1);
  const [a, b] = [bigger.title.set, usual.title.set];
  return a.cut === b.cut ? (a.size >= b.size ? bigger : usual) : a.cut ? usual : bigger;
}

function layOut(item: Printed, length: number, thick: number, grown: number): SpineLayout {
  const b = bindingOf(item);
  const [head, tail] = ends(b, thick);
  const name = b.caps ? item.title.toUpperCase() : item.title;
  const writer = item.subtitle?.trim() ?? '';
  const boxed = b.design === 'poster';
  const label = b.design === 'boards';
  const authorFace: Face = label ? 'baskerville' : 'jostSemi';
  const authorCaps = !label;
  const start = head + (label ? 9 : 0);
  const across = length - head - tail - (label ? 18 : 0);
  const deep = thick - (label ? 17 : 11);
  const lead = 1.04;
  const biggest = Math.min(thick * (b.caps ? 0.44 : 0.52), 28 * grown);
  // However much bigger it would like to be, no name is cut that was whole before.
  const least = 10.5;
  const wrote = (width: number, lines = 1) => setType(authorCaps ? writer.toUpperCase() : writer, authorFace, {
    width, height: 30 * grown, lines, max: (authorCaps ? 10 : 11.5) * grown, min: 8.5, track: authorCaps ? 0.1 : 0, lead: 1.15,
  });
  const surname = (width: number) => {
    const last = writer.split(/\s+/).pop()!;
    return setType(authorCaps ? last.toUpperCase() : last, authorFace, { width, height: 14 * grown, lines: 1, max: (authorCaps ? 9.5 : 11.5) * grown, min: 8, track: authorCaps ? 0.08 : 0, lead: 1.15 });
  };
  const named = (width: number, height: number) => setType(name, b.face, { width, height, lines: 2, max: biggest, min: least, lead, track: b.track });

  if (!writer) {
    const set = named(across, deep);
    return {
      b, head, tail, author: null, title: { set, x: start, y: (thick - set.height) / 2, width: across },
      box: label ? { x: head, width: Math.min(across, set.width + 6) + 18 } : null,
    };
  }

  // Side by side, or the author under the title: whichever leaves the title larger.
  const whole = wrote(Math.min(across * 0.42, 130 * grown), 2);
  // A short spine has room for a surname, which is all most of them give.
  const beside = length < 230 * grown || whole.cut ? surname(Math.min(across * 0.45, 90 * grown)) : whole;
  const gap = boxed ? 24 : 12;
  const one = named(across - beside.width - gap - HAIR * 2, deep);
  const below = wrote(across);
  const two = named(across, deep - below.height - 1);
  const stacked = beside.cut !== below.cut ? beside.cut : two.cut === one.cut ? two.size > one.size * 1.12 : one.cut;

  if (stacked && !boxed) {
    const tall = two.height + 1 + below.height;
    const y = (thick - tall) / 2;
    return {
      b, head, tail, title: { set: two, x: start, y, width: across },
      author: { set: below, face: authorFace, x: start, y: y + two.height + 1, width: across, boxed: false },
      box: label ? { x: head, width: Math.min(across, Math.max(two.width, below.width) + 6) + 18 } : null,
    };
  }
  const width = beside.width + HAIR * 2;
  const x = boxed ? length - tail - width - 2 : start + across - width;
  return {
    b, head, tail, title: { set: one, x: start, y: (thick - one.height) / 2, width: across - width - gap },
    author: { set: beside, face: authorFace, x, y: (thick - beside.height) / 2, width, boxed },
    box: boxed ? { x: x - 11, width: length - x + 11 } : label ? { x: head, width: across + 18 } : null,
  };
}

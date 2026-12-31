/** From this much width it is laid out for an iPad: the cupboard door beside the shelves. */
export const REGULAR = 600;

export interface Metrics {
  width: number;
  height: number;
  top: number;
  bottom: number;
  /** Beside the shelves on an iPad: the sign, the people, the string and scissors. */
  door: { width: number } | null;
  /** The shelves. */
  shelf: { x: number; width: number; pad: number };
  /** Parcels side by side in a pile. */
  across: number;
  /** Wrapped ones to a shelf. */
  gifts: number;
  /** The worktop along the foot of a phone. */
  worktop: number;
  small: boolean;
  /** How much bigger than usual the words are, and with them what they are written on. */
  grown: number;
}

export function measure(width: number, height: number, insets: { top: number; bottom: number }, grown = 1): Metrics {
  const { top, bottom } = insets;
  const small = width < 350 || height < 620;
  if (width >= REGULAR) {
    const door = width >= 720 ? 236 : 206;
    const shelf = { x: door, width: width - door, pad: 18 };
    const room = shelf.width - shelf.pad * 2;
    return { width, height, top, bottom, door: { width: door }, shelf, across: room >= 470 ? 2 : 1, gifts: room >= 470 ? 3 : 2, worktop: 0, small: false, grown };
  }
  return {
    width, height, top, bottom, door: null, small, grown,
    shelf: { x: 0, width, pad: small ? 12 : 16 },
    across: 1, gifts: 2,
    worktop: (small ? 66 : 78) + Math.round((small ? 50 : 58) * (grown - 1)) + Math.max(bottom, 8),
  };
}

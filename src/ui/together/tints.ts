/**
 * Everyone choosing has their own colour of writing paper: their envelope, the
 * blotter while it is their turn, and the leather round it. A change of colour
 * is how the room knows the phone has changed hands.
 */
export interface Tint {
  /** Blotting paper. Ink on it is above 9:1, pencil above 4.5:1. */
  blotter: string;
  leather: string;
  /** The stitching on the leather. */
  thread: string;
  envelope: string;
  /** The folds of the envelope, a shade down. */
  fold: string;
  /** Its patterned inside. */
  lining: string;
}

export const TINTS: readonly Tint[] = [
  { blotter: '#C9DAE0', leather: '#2F4A57', thread: '#8FB0BD', envelope: '#EFF5F5', fold: '#DAE6E8', lining: '#6E97A8' },
  { blotter: '#EDCFC5', leather: '#6E3B35', thread: '#D9A097', envelope: '#FBF0EA', fold: '#F2DDD4', lining: '#C4796C' },
  { blotter: '#CFDCC1', leather: '#40573D', thread: '#9DB890', envelope: '#F3F6EA', fold: '#E0E8D2', lining: '#7FA072' },
  { blotter: '#EFE0A6', leather: '#6A5322', thread: '#CDB56A', envelope: '#FCF7E1', fold: '#F2E8C3', lining: '#C29F3C' },
];

/** The desk between turns, and when everyone is looking. */
export const NEUTRAL: Tint = {
  blotter: '#E4DECF', leather: '#4A3728', thread: '#B59A78', envelope: '#FFFDF8', fold: '#EFE9DB', lining: '#B7AC95',
};

export const tintOf = (place: number): Tint => TINTS[place % TINTS.length];

/** Pencil, dark enough to read on any blotter. */
export const PENCIL = '#4F4A41';
export const GOLD = '#F5B800';

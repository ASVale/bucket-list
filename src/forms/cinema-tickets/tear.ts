/** The geometry of tearing a stub off, shared by the ticket and the flight. */

export interface Pose {
  /** Offset of the stub's centre from where it sits on the ticket. */
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
}

/** How far the finger must travel for the stub to come away. */
export const TEAR_DISTANCE = 52;

/**
 * Pose of the stub when `pull` (0–1) of the perforation has gone. It hinges on
 * the last hole still holding, which moves along the edge as it rips.
 * @param from 1 rips from the top down, -1 from the bottom up
 */
export function tearPose(pull: number, from: number, stubW: number, h: number): Pose {
  'worklet';
  const turn = from * pull * 15;
  const angle = (turn * Math.PI) / 180;
  const gone = Math.max(0, pull) * h * 0.86;
  const pivotX = -stubW / 2;
  const pivotY = (from > 0 ? gone : h - gone) - h / 2;
  return {
    x: pivotX - (pivotX * Math.cos(angle) - pivotY * Math.sin(angle)) + pull * pull * 5,
    y: pivotY - (pivotX * Math.sin(angle) + pivotY * Math.cos(angle)),
    turn,
  };
}

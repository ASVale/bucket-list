/** The size of the few weeks on Me, known before anything on them has been drawn. */
export const WEEKS = 3;
export const WEEKS_ROW = { wire: 12, title: 46, names: 21, square: 58, foot: 48 } as const;

export function weeksHeight(k: number): number {
  const { wire, title, names, square, foot } = WEEKS_ROW;
  return wire * 2 + Math.round((title + names + square * WEEKS + foot) * k);
}

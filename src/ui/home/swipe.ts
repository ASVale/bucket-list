/** The stroke of highlighter behind the tab that is open, from `x` for so many points, `s` times its usual height. */
export function swipePath(x: number, width: number, s: number): string {
  'worklet';
  const at = (n: number) => Math.round(n * 10) / 10;
  return `M${at(x + 3)} ${at(15 * s)}Q${at(x + width * 0.5)} ${at(11 * s)} ${at(x + width)} ${at(12.5 * s)}L${at(x + width - 4)} ${at(40 * s)}Q${at(x + width * 0.4)} ${at(43.5 * s)} ${at(x)} ${at(41.5 * s)}Z`;
}

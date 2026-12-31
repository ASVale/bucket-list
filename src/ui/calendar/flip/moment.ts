/** Now, in thousandths of a second, by a clock that only goes on. */
export function moment(): number {
  'worklet';
  return performance.now();
}

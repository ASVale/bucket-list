/**
 * When what is being dealt with happened, by a clock that only goes on. A busy
 * browser hands over a movement long after it was made, but says when that was.
 */
export function moment(): number {
  return window.event?.timeStamp ?? performance.now();
}

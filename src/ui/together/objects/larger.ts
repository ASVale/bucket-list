import { setName } from '../../launcher/format';

/**
 * How large a name goes when the device asks for larger text: up to `t` times
 * `most`, as far as the object has room, and never less than its usual size.
 */
export function largerName(name: string, usual: number, t: number, most: number, room: { width: number; height: number; ratio: number; leading: number; lines: number }): number {
  return t > 1 ? Math.max(usual, setName(name, { ...room, min: usual, max: Math.max(usual, most * t) }).size) : usual;
}

/** A line of small print, larger as far as it goes on one line. `ratio` is the typeface's average letter, as a share of its size. */
export const largerLine = (text: string, usual: number, t: number, width: number, ratio = 0.6): number =>
  Math.max(usual, Math.min(usual * t, width / (Math.max(1, text.length) * ratio)));

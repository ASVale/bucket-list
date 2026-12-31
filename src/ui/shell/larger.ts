import { useWindowDimensions } from 'react-native';

import { grown, PLAIN } from '../a11y/textScale';

/**
 * For plain pages, when the device's text is larger than usual. `k` is how much
 * larger. `lines` is for words kept to so many lines at the usual size: larger,
 * they have as many as they take, so that nothing that was whole is cut short.
 */
export function useLarger() {
  const { fontScale } = useWindowDimensions();
  const k = grown(fontScale, PLAIN);
  return {
    k,
    /** Large enough for things side by side to go one under the other. */
    big: k > 1.35,
    lines: (most: number) => (k > 1 ? undefined : most),
  };
}

/**
 * A size at which the longest word goes in whole: `size`, or as near to it as the
 * room allows. It has the scale in it already, so its text does not scale again.
 * `ratio` is the typeface's average character width, as a share of its size.
 */
export function wholeWords(text: string, size: number, width: number, ratio = 0.6): number {
  const longest = Math.max(1, ...text.split(/\s+/).map((word) => word.length));
  return Math.min(size, Math.floor((width / (longest * ratio)) * 2) / 2);
}

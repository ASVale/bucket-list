import { useWindowDimensions } from 'react-native';

import { grown, PLAIN } from '../a11y/textScale';

/** How much bigger than usual words are on plain paper, and whether that is enough to set things out another way. */
export function useWordSize() {
  const { fontScale, width } = useWindowDimensions();
  const scale = grown(fontScale, PLAIN);
  return { scale, large: scale > 1.2, width };
}

/** As big as `scale`, or as big as lets one line of words fit where it is. Never smaller than usual. */
export const fitted = (words: string, size: number, room: number, scale: number) =>
  Math.max(1, Math.min(scale, room / (Math.max(1, words.length) * size * 0.6)));

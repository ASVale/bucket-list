import { useId } from 'react';
import { Text, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';

import { grown, PAINTED } from '@/ui/a11y/textScale';

interface WordsProps {
  children: string;
  face: string;
  size: number;
  /** The size was worked out for the text size in use (`useLettering`), so it is not to grow again. */
  set?: boolean;
  colour: string;
  /** Line height, as a share of the size. */
  leading?: number;
  lines?: number;
  track?: number;
  caps?: boolean;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
}

/** Lettering on an object. It grows only a little with the phone's text size: the object cannot grow with it. */
export function Words({ children, face, size, set = false, colour, leading = 1.12, lines = 1, track = 0, caps = false, align, style }: WordsProps) {
  return (
    <Text
      numberOfLines={lines}
      allowFontScaling={!set}
      maxFontSizeMultiplier={PAINTED}
      style={[
        {
          fontFamily: face, fontSize: size, lineHeight: size * leading, letterSpacing: track, color: colour,
          textTransform: caps ? 'uppercase' : 'none', textAlign: align, includeFontPadding: false,
        },
        style,
      ]}>
      {children}
    </Text>
  );
}

/** How much larger lettering on an object is drawn, for an object that makes room for it. */
export const useLettering = (): number => grown(useWindowDimensions().fontScale, PAINTED);

/** A name for a gradient or a pattern that no other drawing has: in a browser they are shared by the whole page. */
export const useArtId = (kind: string): string => `${kind}${useId().replace(/\W/g, '')}`;

/** How large an object is drawn, against a tile of the home page on a phone: its borders and marks are sized by it. */
export const artUnit = (width: number, height: number): number => Math.max(0.6, Math.min(1.7, Math.min(width / 170, height / 128)));

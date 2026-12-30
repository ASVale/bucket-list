import { useId } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

interface WordsProps {
  children: string;
  face: string;
  size: number;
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
export function Words({ children, face, size, colour, leading = 1.12, lines = 1, track = 0, caps = false, align, style }: WordsProps) {
  return (
    <Text
      numberOfLines={lines}
      maxFontSizeMultiplier={1.1}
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

/** A name for a gradient or a pattern that no other drawing has: in a browser they are shared by the whole page. */
export const useArtId = (kind: string): string => `${kind}${useId().replace(/\W/g, '')}`;

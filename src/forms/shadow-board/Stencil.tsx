import { memo, useMemo } from 'react';
import { View } from 'react-native';

import { font } from '@/theme/fonts';

import { Words } from './Drawn';
import { CAPITAL, fitStencil, STENCIL_SPACING } from './lettering';

export interface StencilProps {
  text: string;
  color: string;
  /** The room there is. The lettering shrinks, or breaks in two, to fit it. */
  width: number;
  /** Height of a capital, at most. */
  size: number;
  minSize?: number;
  /** Height of a capital when it takes two lines. */
  twoLineSize?: number;
  maxLines?: 1 | 2;
  align?: 'left' | 'center';
}

/**
 * Stencilled lettering, as tall as its capitals. Hidden from screen readers:
 * whatever it is painted on says it aloud.
 */
export const Stencil = memo(function Stencil({
  text, color, width, size, minSize = size * 0.62, twoLineSize, maxLines = 1, align = 'left',
}: StencilProps) {
  const fit = useMemo(
    () => fitStencil(text, { width, max: size, min: minSize, maxLines, twoLineMax: twoLineSize }),
    [text, width, size, minSize, maxLines, twoLineSize],
  );
  if (!fit) {
    // Another alphabet, or far too long: condensed capitals, cut to fit.
    const oneLine = text.length * size * 0.62 <= width;
    const at = oneLine || maxLines === 1 ? size : (twoLineSize ?? size);
    return (
      <View aria-hidden style={{ width }}>
        <Words
          numberOfLines={oneLine ? 1 : maxLines}
          style={{ fontFamily: font.barlow.bold, fontSize: at * 1.12, lineHeight: at * 1.24, letterSpacing: 0.6, textTransform: 'uppercase', color, textAlign: align }}>
          {text}
        </Words>
      </View>
    );
  }
  const fontSize = fit.size / CAPITAL;
  const lineHeight = fontSize * 1.2;
  return (
    <View aria-hidden style={{ gap: fit.size * 0.42 }}>
      {fit.lines.map((line) => (
        <View key={line} style={{ height: fit.size, width: fit.width + 3, justifyContent: 'center' }}>
          <Words
            numberOfLines={1}
            style={{
              fontFamily: font.stencil.bold,
              fontSize,
              lineHeight,
              marginVertical: (fit.size - lineHeight) / 2,
              letterSpacing: fontSize * STENCIL_SPACING,
              includeFontPadding: false,
              textTransform: 'uppercase',
              textAlign: align,
              color,
              // Its capitals ride a little high in the line.
              transform: [{ translateY: fontSize * 0.066 }],
            }}>
            {line}
          </Words>
        </View>
      ))}
    </View>
  );
});

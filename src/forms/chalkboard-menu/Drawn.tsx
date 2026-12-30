import type { ReactNode } from 'react';
import { Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { SheetImage } from '../shared/SheetImage';
import type { Lettering } from './hand';
import { colour } from './palette';
import type { Sheet } from './sheet';
import { stubSheet } from './room';

/** Something drawn earlier, laid out so the drawing (not its padding) is at x, y. */
export function Mark({ sheet, x, y, style, first }: {
  sheet: Sheet;
  x?: number;
  y?: number;
  style?: StyleProp<ViewStyle>;
  /** Draw it before anything else that is waiting. */
  first?: boolean;
}) {
  const placed = x !== undefined || y !== undefined;
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={[
        { width: sheet.w, height: sheet.h },
        placed && { position: 'absolute', left: x ?? 0, top: y ?? 0 },
        style,
      ]}>
      <SheetImage sheet={sheet} first={first} />
    </View>
  );
}

/**
 * Chalk lettering: real text, dusty at its edges. Lines on the board do not
 * grow with the system text size (the board is a fixed size); every dish opens
 * to a sheet that does.
 */
export function Chalk({ style, size, tone = colour.white, weight = 'bold', ...rest }: TextProps & {
  size: number;
  tone?: string;
  weight?: 'semibold' | 'bold';
}) {
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      {...rest}
      style={[
        {
          color: tone,
          fontFamily: font.caveat[weight],
          fontSize: size,
          lineHeight: Math.round(size * 1.28),
          textShadowColor: `${tone}50`,
          // Letters lean out past their own width; without room they are cut off.
          paddingHorizontal: 5,
          textShadowRadius: 3.5,
          textShadowOffset: { width: 0, height: 0 },
        },
        style,
      ]}
    />
  );
}

export type Sweep = 'write' | 'rub' | 'rub-up' | 'draw-down';

/**
 * Uncovers or covers its children along a moving edge, using transforms only.
 * 'write' uncovers left to right, 'draw-down' top to bottom; 'rub' takes away
 * left to right, 'rub-up' from the bottom.
 */
export function Swept({ by, sweep, w, h, bleed = 8, style, children }: {
  by: SharedValue<number>;
  sweep: Sweep;
  w: number;
  h: number;
  bleed?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const wide = w + bleed * 2;
  const tall = h + bleed * 2;
  const shift = (at: number) => {
    'worklet';
    const t = Math.min(1, Math.max(0, at));
    if (sweep === 'write') return { x: (t - 1) * wide, y: 0 };
    if (sweep === 'rub') return { x: t * wide, y: 0 };
    if (sweep === 'rub-up') return { x: 0, y: -t * tall };
    return { x: 0, y: (t - 1) * tall };
  };
  const outer = useAnimatedStyle(() => {
    const { x, y } = shift(by.value);
    return { transform: [{ translateX: x }, { translateY: y }] };
  });
  const inner = useAnimatedStyle(() => {
    const { x, y } = shift(by.value);
    return { transform: [{ translateX: -x }, { translateY: -y }] };
  });
  return (
    <View style={[{ width: w, height: h, pointerEvents: 'none' }, style]}>
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', left: -bleed, top: -bleed, width: wide, height: tall, overflow: 'hidden' },
          outer,
        ]}>
        <Animated.View style={[{ width: wide, height: tall, pointerEvents: 'none' }, inner]}>
          <View pointerEvents="none" style={{ position: 'absolute', left: bleed, top: bleed, width: w, height: h }}>
            {children}
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const LEADING = 0.94;

interface WrittenProps {
  text: Lettering;
  w: number;
  h: number;
  tone?: string;
  /** Slant of this hand, in degrees. */
  slant?: number;
  by: SharedValue<number>;
  /** Show the stick of chalk that is writing. */
  pen?: boolean;
}

/** Where each line starts and stops in the 0–1 of the whole title. */
function spans({ widths }: Lettering) {
  const total = widths.reduce((sum, width) => sum + width, 0) || 1;
  let from = 0;
  return widths.map((width) => {
    const span = { from, to: from + width / total };
    from = span.to;
    return span;
  });
}

export const lineTop = (text: Lettering, h: number, line: number) =>
  (h - text.lines.length * text.size * LEADING) / 2 + line * text.size * LEADING - text.size * 0.16;

function Line({ props, index, from, to }: { props: WrittenProps; index: number; from: number; to: number }) {
  const { text, w, h, tone, by, slant = 0 } = props;
  const width = text.widths[index];
  const tall = text.size * 1.28;
  const style = { position: 'absolute' as const, left: (w - width) / 2 - 6, top: lineTop(text, h, index) };
  const outer = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (by.value - from) / (to - from)));
    return { transform: [{ translateX: (t - 1) * (width + 24) }, { skewX: '-14deg' }] };
  });
  const inner = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (by.value - from) / (to - from)));
    return { transform: [{ skewX: '14deg' }, { translateX: (1 - t) * (width + 24) }] };
  });
  // The edge leans like the hand does, so letters appear along their own slope.
  return (
    <View style={[style, { width: width + 12, height: tall }]}>
      <Animated.View
        style={[{ position: 'absolute', left: -20, top: -4, width: width + 52, height: tall + 8, overflow: 'hidden' }, outer]}>
        <Animated.View style={[{ width: width + 52, height: tall + 8 }, inner]}>
          <Chalk
            size={text.size}
            tone={tone}
            style={{
              position: 'absolute',
              left: 16,
              top: 4,
              width: width + 20,
              textAlign: 'center',
              transform: [{ skewX: `${-slant}deg` }],
            }}>
            {text.lines[index]}
          </Chalk>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** A title written out line by line. Screen readers get the label of its parent. */
export function Written(props: WrittenProps) {
  const { text, w, h, by, pen } = props;
  const parts = spans(text);
  const nib = useAnimatedStyle(() => {
    const at = by.value;
    let line = 0;
    while (line < parts.length - 1 && at > parts[line].to) line++;
    const { from, to } = parts[line];
    const t = (at - from) / (to - from);
    const width = text.widths[line];
    const top = (h - text.lines.length * text.size * LEADING) / 2 + line * text.size * LEADING;
    const stroke = Math.sin(at * width * 0.42);
    return {
      opacity: at > 0.001 && at < 0.999 ? 1 : 0,
      transform: [
        { translateX: (w - width) / 2 + t * width + stroke * 2 },
        { translateY: top + text.size * (0.52 + stroke * 0.24) },
        { rotate: '-52deg' },
      ],
    };
  });
  const stub = stubSheet('#FFFFFF', 30);
  return (
    <View aria-hidden style={{ width: w, height: h }}>
      {parts.map((part, index) => (
        <Line key={index} props={props} index={index} {...part} />
      ))}
      {pen ? (
        // A box of no size at the nib: the stick turns about the end that writes.
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 0, height: 0 }, nib]}>
          <Mark sheet={stub} x={0} y={-4} />
        </Animated.View>
      ) : null}
    </View>
  );
}

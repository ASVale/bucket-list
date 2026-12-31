import type { ComponentType, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { DRY, RING, WET } from './palette';

/**
 * The ring: a lifebuoy seen from above, four red quarters on white, a grab
 * line looped round it. `under` is how much of it is below the surface (0 to
 * 1, from the bottom): that part takes the colour of the water, and the
 * surface draws its own small wave across it.
 */
export function Lifebuoy({ size, under = 0, water = WET.deep, id = 'ring' }: { size: number; under?: number; water?: string; id?: string }) {
  const line = 39 - 78 * Math.min(1, Math.max(0, under));
  return (
    <Svg width={size} height={size} viewBox="-39 -39 78 78" aria-hidden>
      <Defs>
        <ClipPath id={`${id}-under`}>
          <Rect x={-39} y={line} width={78} height={78} />
        </ClipPath>
      </Defs>
      {/* Its shadow on whatever it lies on. */}
      <Circle r={26} cx={1.5} cy={3} fill="none" stroke="rgba(20,28,38,0.28)" strokeWidth={15.5} />
      <Circle r={26} fill="none" stroke={RING.white} strokeWidth={15} />
      {/* Four quarters of red, each an eighth of the way round. */}
      <Circle r={26} fill="none" stroke={RING.red} strokeWidth={15} strokeDasharray={`${(Math.PI * 52) / 8} ${(Math.PI * 52) / 8}`} transform="rotate(22.5)" />
      {/* The round of the tube: light on the shoulder nearest the sun, dark under the far one. */}
      <Circle r={30.5} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={1.6} strokeDasharray="40 152" transform="rotate(200)" />
      <Circle r={21} fill="none" stroke="rgba(60,20,14,0.22)" strokeWidth={1.6} strokeDasharray="34 98" transform="rotate(20)" />
      <Circle r={33.5} fill="none" stroke="rgba(30,20,16,0.42)" strokeWidth={1} />
      <Circle r={18.5} fill="none" stroke="rgba(30,20,16,0.46)" strokeWidth={1} />
      {/* The grab line, caught at four points. */}
      <Path d="M-23.7 -23.7Q0 -41 23.7 -23.7M23.7 -23.7Q41 0 23.7 23.7M23.7 23.7Q0 41 -23.7 23.7M-23.7 23.7Q-41 0 -23.7 -23.7" fill="none" stroke={RING.rope} strokeWidth={1.5} strokeLinecap="round" />
      {[45, 135, 225, 315].map((turn) => (
        <Rect key={turn} x={-2.6} y={-35.2} width={5.2} height={17.6} rx={1} fill="rgba(245,240,230,0.9)" stroke="rgba(30,20,16,0.35)" strokeWidth={0.6} transform={`rotate(${turn})`} />
      ))}
      {under > 0 ? (
        <G>
          <Circle r={26} fill="none" stroke={water} strokeOpacity={0.62} strokeWidth={15.6} clipPath={`url(#${id}-under)`} />
          <Path d={`M-36 ${line}q9 -4 18 0t18 0t18 0t18 0`} fill="none" stroke={WET.foam} strokeOpacity={0.85} strokeWidth={1.3} />
        </G>
      ) : null}
    </Svg>
  );
}

/** How far it is from one crest of the surface to the next. */
export const CREST = 24;

/** The path of a run of small waves `width` wide: closed underneath when `fill` is wanted. */
export function wavePath(width: number, closed: boolean, depth = 16): string {
  const crests = Math.ceil(width / CREST) + 1;
  let d = `M0 10Q${CREST / 2} 3 ${CREST} 10`;
  for (let at = 2; at <= crests; at++) d += `T${at * CREST} 10`;
  return closed ? `${d}V${depth}H0Z` : d;
}

/** The surface, seen from the side: a run of small waves with a line of light along them. */
export function Waves({ width, colour, height = 16 }: { width: number; colour: string; height?: number }) {
  if (width <= 0) return null;
  const run = width + CREST * 2;
  return (
    <Svg width={run} height={height} viewBox={`0 0 ${run} ${height}`} aria-hidden>
      <Path d={wavePath(run, true, height)} fill={colour} />
      <Path d={wavePath(run, false)} fill="none" stroke={WET.foam} strokeOpacity={0.9} strokeWidth={1.4} />
    </Svg>
  );
}

export type FloatState = 'done' | 'next' | 'short' | 'todo';

/**
 * A float on the rope down the side of the list: bare cork for a water still
 * to do, ringed like the buoy when it is on the shortlist, the water's own
 * colour once it has been swum.
 */
export function FloatMark({ state, colour, size = 26 }: { state: FloatState; colour: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="-13 -13 26 26" aria-hidden>
      <Rect x={-7.2} y={-5} width={16} height={12.4} rx={5.6} fill="rgba(0,0,0,0.32)" />
      {state === 'done' ? (
        <>
          <Rect x={-8} y={-6.2} width={16} height={12.4} rx={5.6} fill={colour} stroke={WET.paper} strokeWidth={1.6} />
          <Path d="M-3.6 0.2L-1 2.8L3.9 -2.6" fill="none" stroke={WET.paper} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : state === 'next' ? (
        <>
          <Rect x={-10.5} y={-8.7} width={21} height={17.4} rx={8} fill={RING.glow} opacity={0.42} />
          <Rect x={-8} y={-6.2} width={16} height={12.4} rx={5.6} fill={RING.red} stroke={RING.glow} strokeWidth={1.5} />
          <Rect x={-2} y={-6.2} width={4} height={12.4} fill={RING.white} />
        </>
      ) : state === 'short' ? (
        <>
          <Rect x={-8} y={-6.2} width={16} height={12.4} rx={5.6} fill={RING.white} stroke="rgba(30,20,16,0.4)" strokeWidth={0.8} />
          <Path d="M-4.6 -6.2H-0.9V6.2H-4.6ZM2.4 -6.2H6.1V6.2H2.4Z" fill={RING.red} />
        </>
      ) : (
        <Rect x={-8} y={-6.2} width={16} height={12.4} rx={5.6} fill="#E9DFCB" stroke="rgba(30,20,16,0.4)" strokeWidth={0.8} />
      )}
      {/* The light along the top of it. */}
      <Path d="M-4.6 -3.9H4.6" stroke="rgba(255,255,255,0.5)" strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

/** The small buoy that puts a thing on the shortlist, or takes it off. */
export function BuoyMark({ on, size = 22, ink = WET.quiet }: { on: boolean; size?: number; ink?: string }) {
  const eighth = (Math.PI * 14) / 8;
  return (
    <Svg width={size} height={size} viewBox="-11 -11 22 22" aria-hidden>
      {on ? (
        <>
          <Circle r={7} fill="none" stroke={RING.white} strokeWidth={5} />
          <Circle r={7} fill="none" stroke={RING.red} strokeWidth={5} strokeDasharray={`${eighth} ${eighth}`} transform="rotate(22.5)" />
          <Circle r={9.6} fill="none" stroke="rgba(30,20,16,0.5)" strokeWidth={0.7} />
          <Circle r={4.4} fill="none" stroke="rgba(30,20,16,0.5)" strokeWidth={0.7} />
        </>
      ) : (
        <>
          <Circle r={9.3} fill="none" stroke={ink} strokeWidth={1.2} />
          <Circle r={4.6} fill="none" stroke={ink} strokeWidth={1.2} />
          <Path d="M-6.6 -6.6L-3.3 -3.3M6.6 -6.6L3.3 -3.3M-6.6 6.6L-3.3 3.3M6.6 6.6L3.3 3.3" stroke={ink} strokeWidth={1.2} />
        </>
      )}
    </Svg>
  );
}

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** A round stone button standing on the chart: its shadow falls the way the land's does. */
export function Knob({ icon: IconOf, label, onPress, on = false }: { icon: Icon; label: string; onPress(event: GestureResponderEvent): void; on?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={(event) => {
        haptic.tap();
        onPress(event);
      }}
      style={styles.knobHit}>
      {({ pressed }) => (
        <View style={[styles.knob, on && styles.knobOn, pressed && styles.knobDown]}>
          <IconOf size={20} color={on ? WET.paper : DRY.ink} strokeWidth={1.9} />
        </View>
      )}
    </Pressable>
  );
}

/** The same stone with its name cut in it: for the one control that has to be read. */
export function Slab({ icon: IconOf, label, hint, onPress }: { icon: Icon; label: string; hint?: string; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={styles.slabHit}>
      {({ pressed }) => (
        <View style={[styles.knob, styles.slab, pressed && styles.knobDown]}>
          <IconOf size={17} color={DRY.ink} strokeWidth={2} />
          <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.slabText}>
            {label.toUpperCase()}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

/** A button drawn with a line round it: cream under the water, slate above it. */
export function LineButton(props: {
  label: string;
  onPress(): void;
  wet: boolean;
  icon?: ReactNode;
  quiet?: boolean;
  hint?: string;
  accessibilityLabel?: string;
  pressed?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { label, onPress, wet, icon, quiet = false, hint, accessibilityLabel, pressed: on, disabled = false, style } = props;
  const ink = wet ? WET.cream : DRY.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      aria-pressed={on}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.line,
        { borderColor: wet ? 'rgba(251,235,208,0.75)' : DRY.soft, backgroundColor: wet ? 'rgba(6,20,24,0.34)' : 'rgba(255,255,255,0.3)' },
        quiet && { borderColor: wet ? 'rgba(251,235,208,0.32)' : DRY.faint, backgroundColor: 'transparent' },
        { opacity: disabled ? 0.45 : pressed ? 0.6 : 1 },
        style,
      ]}>
      {icon}
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.lineText, { color: quiet ? (wet ? WET.sand : DRY.quiet) : ink }]}>
        {label.toUpperCase()}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  knobHit: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  knob: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DRY.stone,
    borderWidth: 1,
    borderColor: DRY.coast,
    boxShadow: '1.5px 2.5px 0px rgba(52,62,76,0.3), inset -1px -1.5px 0px rgba(52,62,76,0.12), inset 1px 1.2px 0px rgba(255,255,255,0.9)',
  },
  slabHit: { minHeight: 46, justifyContent: 'center' },
  slab: { width: 'auto', height: 'auto', minHeight: 38, flexDirection: 'row', gap: 7, paddingHorizontal: 13 },
  slabText: { fontFamily: font.barlow.bold, fontSize: 13.5, lineHeight: 17, letterSpacing: 1.2, color: DRY.ink },
  knobOn: { backgroundColor: RING.red, borderColor: RING.redDeep },
  knobDown: { transform: [{ translateX: 1 }, { translateY: 1.5 }], boxShadow: '0.5px 1px 0px rgba(52,62,76,0.3)' },
  line: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  lineText: { fontFamily: font.barlow.bold, fontSize: 13.5, lineHeight: 17, letterSpacing: 1.3, paddingLeft: 1.3 },
});

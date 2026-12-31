import IconMinus from '@tabler/icons-react-native/IconMinus';
import IconPlus from '@tabler/icons-react-native/IconPlus';
import { type ComponentType, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { opens } from '@/ui/a11y/useModal';

import { minTouch } from '../tokens';
import { Chalk, kitchen } from './paint';
import { LiveText } from '../a11y/Live';

export type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

interface PressProps {
  label: string;
  /** Spoken instead of the label where the label alone is ambiguous. */
  say?: string;
  icon?: Icon;
  disabled?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** The main thing to do, on a brass plate. */
export function BrassButton({ label, say, icon: Icon, onPress, style }: PressProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say ?? label}
      onPress={() => {
        haptic.thud();
        onPress();
      }}
      style={({ pressed }) => [styles.brass, pressed && styles.brassDown, style]}>
      {Icon ? <Icon size={22} color="#33240A" strokeWidth={2.2} /> : null}
      <Text maxFontSizeMultiplier={PLAIN} style={styles.brassText}>{label}</Text>
    </Pressable>
  );
}

/** A quieter choice, outlined in chalk. For slate and dark wood. */
export function ChalkButton({ label, say, icon: Icon, disabled = false, onPress, style }: PressProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say ?? label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={(event) => {
        opens(event);
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.chalkButton, disabled && styles.chalkOff, pressed && { opacity: 0.6 }, style]}>
      {Icon ? <Icon size={20} color={kitchen.chalk} /> : null}
      <Chalk size={22} style={{ flexShrink: 1, textAlign: 'center' }}>{label}</Chalk>
    </Pressable>
  );
}

/** A round button lying on slate or wood: an icon, and its name for those who cannot see it. */
export function RoundButton({ say, icon: Icon, onPress, style }: { say: string; icon: Icon; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      onPress={(event) => {
        opens(event);
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.round, pressed && { opacity: 0.6 }, style]}>
      <Icon size={22} color={kitchen.chalk} strokeWidth={2} />
    </Pressable>
  );
}

/** Words to press on card or paper, with a line under them in ink. */
export function InkWords({ label, say, icon: Icon, onPress, tone = kitchen.ink, style }: PressProps & { tone?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say ?? label}
      onPress={(event) => {
        opens(event);
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.words, pressed && { opacity: 0.55 }, style]}>
      {Icon ? <Icon size={18} color={tone} /> : null}
      <Text style={[styles.wordsText, { color: tone, borderBottomColor: tone }]}>{label}</Text>
    </Pressable>
  );
}

/** Fewer, more: on the docket. */
export function Dial({ value, unit, less, more, onLess, onMore }: {
  value: string;
  /** Said after the value: "people". */
  unit: string;
  less: string;
  more: string;
  /** Left out at the end of the range. */
  onLess?: () => void;
  onMore?: () => void;
}) {
  const step = (say: string, onPress: (() => void) | undefined, icon: ReactNode) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      aria-disabled={!onPress}
      disabled={!onPress}
      onPress={() => {
        haptic.step();
        onPress?.();
      }}
      style={({ pressed }) => [styles.step, { opacity: onPress ? (pressed ? 0.5 : 1) : 0.3 }]}>
      {icon}
    </Pressable>
  );
  return (
    <View style={styles.dial}>
      {step(less, onLess, <IconMinus size={20} color={kitchen.print} strokeWidth={2.4} />)}
      <LiveText arrives={false} accessibilityLabel={`${value} ${unit}`} maxFontSizeMultiplier={PLAIN} style={styles.dialValue}>
        {value}
      </LiveText>
      {step(more, onMore, <IconPlus size={20} color={kitchen.print} strokeWidth={2.4} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  brass: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: kitchen.brass,
    borderWidth: 1,
    borderColor: '#5E4212',
    boxShadow: '0px 4px 8px rgba(15,7,1,0.5), inset 0px 1.5px 0px #FFF0C2, inset 0px -9px 14px rgba(122,90,28,0.55)',
  },
  brassDown: { transform: [{ translateY: 2 }], boxShadow: '0px 1px 2px rgba(15,7,1,0.5), inset 0px 3px 8px rgba(90,62,12,0.6)' },
  brassText: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: 17, color: '#2A1D06', textAlign: 'center', textShadowColor: 'rgba(255,244,208,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0 },
  chalkButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1.8,
    borderColor: 'rgba(244,241,232,0.75)',
    // Four different corners, as a hand draws a box.
    borderTopLeftRadius: 15,
    borderTopRightRadius: 9,
    borderBottomRightRadius: 17,
    borderBottomLeftRadius: 8,
  },
  chalkOff: { opacity: 0.35, borderStyle: 'dashed' },
  round: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: kitchen.slateEdge,
    boxShadow: '0px 3px 7px rgba(15,7,1,0.5), inset 0px 1px 0px rgba(244,241,232,0.25)',
  },
  words: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start' },
  wordsText: { flexShrink: 1, fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, borderBottomWidth: 1.4 },
  dial: { flexDirection: 'row', alignItems: 'center' },
  step: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  dialValue: { minWidth: 34, textAlign: 'center', fontFamily: font.courier.bold, fontSize: 27, lineHeight: 34, color: kitchen.print },
});

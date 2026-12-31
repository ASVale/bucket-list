import IconDice5 from '@tabler/icons-react-native/IconDice5';
import IconListDetails from '@tabler/icons-react-native/IconListDetails';
import IconRefresh from '@tabler/icons-react-native/IconRefresh';
import IconTicket from '@tabler/icons-react-native/IconTicket';
import IconX from '@tabler/icons-react-native/IconX';
import { useEffect } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { font } from '@/theme/fonts';

import { haptic } from '../shared/haptics';
import type { FoyerLayout } from './layout';
import { colour } from './palette';
import { Print } from './PaperImage';

const ICONS = { dice: IconDice5, again: IconRefresh, ticket: IconTicket, turn: IconListDetails };

/** An enamel key on the ticket machine: it has a lip, and it goes down. */
export function MachineKey({
  label,
  icon,
  height,
  quiet = false,
  grow = 1,
  disabled = false,
  onPress,
}: {
  label: string;
  icon: keyof typeof ICONS;
  height: number;
  /** Dark key with yellow lettering, for the second choice. */
  quiet?: boolean;
  grow?: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  const Icon = ICONS[icon];
  const ink = quiet ? colour.bulb : colour.ink;
  const lip = 5;
  const paired = quiet || grow !== 1;
  // Two keys on a narrow phone: the words matter more than the pictures.
  const larger = useWindowDimensions().fontScale > 1;
  const tight = paired && (larger || height < 52);
  const size = paired ? (tight && !larger ? 15.5 : 16.5) : 21;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ flex: grow, height }}>
      {({ pressed }) => (
        <>
          <View
            style={[
              StyleSheet.absoluteFill,
              { top: lip, borderRadius: 10, backgroundColor: quiet ? '#0C0204' : '#9C6A1C' },
            ]}
          />
          <View
            style={[
              styles.key,
              {
                height: height - lip,
                backgroundColor: quiet ? '#3A0D15' : colour.bulb,
                borderColor: quiet ? colour.brass : '#FFE9A8',
                transform: [{ translateY: pressed || disabled ? lip - 1 : 0 }],
              },
            ]}>
            <View style={[styles.keyLine, { borderColor: quiet ? 'rgba(255,210,94,0.25)' : 'rgba(42,26,16,0.3)' }]} />
            {tight ? null : <Icon size={paired ? 19 : 23} color={ink} strokeWidth={2} />}
            <Print
              grows
              numberOfLines={larger ? 2 : 1}
              style={[
                styles.keyText,
                { color: ink, fontSize: size },
                tight && { letterSpacing: 0.3 },
                // In larger letters it may take two lines, close together.
                larger && { lineHeight: size * 1.08, textAlign: 'center', flexShrink: 1 },
              ]}>
              {label}
            </Print>
          </View>
        </>
      )}
    </Pressable>
  );
}

/** A switch whose knob is a marquee bulb: slide it across and it lights. */
export function BulbSwitch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const larger = useWindowDimensions().fontScale > 1;
  const lit = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    lit.value = withSpring(on ? 1 : 0, { damping: 16, stiffness: 240 });
  }, [on, lit]);
  const bulb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(lit.value, [0, 1], ['#7A5019', colour.bulb]),
    transform: [{ translateX: lit.value * 18 }],
  }));
  const halo = useAnimatedStyle(() => ({ opacity: Math.max(0, lit.value) }));
  return (
    <Pressable
      accessibilityRole="switch"
      aria-checked={on}
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 4, left: 10, right: 10 }}
      onPress={() => {
        haptic.tap();
        onChange(!on);
      }}
      style={styles.switchRow}>
      <View style={styles.track}>
        <Animated.View style={[styles.bulb, bulb]}>
          <Animated.View style={[styles.halo, halo]} />
          <View style={styles.glint} />
        </Animated.View>
      </View>
      <Print grows adjustsFontSizeToFit={larger} minimumFontScale={0.75} numberOfLines={larger ? 1 : undefined} style={[styles.rowText, larger && { flexShrink: 1 }, on && { color: colour.cream }]}>{label}</Print>
    </Pressable>
  );
}

export interface DockProps {
  layout: FoyerLayout;
  row?: React.ReactNode;
  /** How one is ticked off, under the keys. */
  how?: string;
  children: React.ReactNode;
}

/** Bottom of the screen: one line of small choices above the machine's keys. */
export function Dock({ layout, row, how, children }: DockProps) {
  const { dock, ticket, column, left } = layout;
  if (dock.beside) {
    return (
      <View style={[styles.across, { left: left + 26, top: dock.y, width: column - 52, height: dock.h }]}>
        {row ? <View style={[styles.row, styles.besideKeys]}>{row}</View> : null}
        <View style={[styles.keys, styles.keysAcross, { height: dock.buttonH }]}>{children}</View>
        {how ? <View style={styles.howAcross}><Print grows numberOfLines={3} style={styles.how}>{how}</Print></View> : null}
      </View>
    );
  }
  return (
    <View style={{ position: 'absolute', left: ticket.x, top: dock.y, width: ticket.w, height: dock.h }}>
      <View style={[styles.row, { height: dock.rowH }]}>{row}</View>
      <View style={[styles.keys, { height: dock.buttonH, marginTop: 4 }]}>{children}</View>
      {how ? <Print grows numberOfLines={3} style={[styles.how, { marginTop: 5 }]}>{how}</Print> : null}
    </View>
  );
}

/** Way back from a pick to the film that is really next. */
export function NeverMind({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 4, left: 10, right: 10 }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.switchRow, { flexShrink: 1, opacity: pressed ? 0.6 : 1 }]}>
      <IconX size={16} color={colour.rose} strokeWidth={2.4} />
      <Print grows numberOfLines={1} style={[styles.rowText, { flexShrink: 1 }]}>
        {label}
      </Print>
    </Pressable>
  );
}

/** Beside it: leave the choice to everyone on the sofa. */
export function TogetherSign({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Choose it together instead"
      hitSlop={{ top: 6, bottom: 4, left: 6, right: 10 }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.switchRow, styles.beside, { opacity: pressed ? 0.6 : 1 }]}>
      <Print grows numberOfLines={1} style={[styles.rowText, { color: colour.bulb, textDecorationLine: 'underline' }]}>
        Choose it together
      </Print>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  how: { fontFamily: font.mono.medium, fontSize: 11, lineHeight: 13.5, color: colour.cream, textAlign: 'center' },
  howAcross: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  across: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24 },
  besideKeys: { flexShrink: 1, height: 44 },
  keysAcross: { flex: 1, minWidth: 380, maxWidth: 460 },
  beside: { flexShrink: 0 },
  keys: { flexDirection: 'row', gap: 10 },
  key: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 8,
  },
  keyLine: { ...StyleSheet.absoluteFill, margin: 3, borderWidth: 1, borderRadius: 6 },
  keyText: { fontFamily: font.barlow.bold, letterSpacing: 0.7, textTransform: 'uppercase' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 9, height: '100%', minHeight: 44, marginVertical: -1 },
  rowText: {
    color: colour.rose,
    fontFamily: font.barlow.semibold,
    fontSize: 16,
    letterSpacing: 0.3,
  },
  track: {
    width: 42,
    height: 24,
    borderRadius: 12,
    backgroundColor: colour.sign,
    borderWidth: 1.5,
    borderColor: colour.brass,
    padding: 2.5,
  },
  bulb: { width: 16, height: 16, borderRadius: 8 },
  halo: {
    position: 'absolute',
    left: -5,
    top: -5,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,190,80,0.35)',
  },
  glint: {
    position: 'absolute',
    left: 4,
    top: 3,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
});

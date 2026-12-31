/**
 * What an address shows when there is no story to open at it: the sign on its
 * wall, saying why or when there will be one, and the way back. `Shut` is the
 * screen; `NotYet` is what it says for a person's own year. A group's are in
 * `GroupShut.tsx`.
 */
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/forms/shared/haptics';

import type { CardPlace } from '../Story';
import { stageOf } from './Card';
import { Cover } from './Cover';
import { brass, face } from './tokens';

export interface NotYetProps {
  /** The year that is still being lived, and how long until its story opens. Absent when it is not known. */
  waiting?: { year: number; daysLeft: number };
  onLeave(): void;
}

/** How long there is to wait, as it is written on the luggage label. */
export const daysToGo = (waiting: NotYetProps['waiting']) => (waiting ? (waiting.daysLeft === 1 ? 'one day to go' : `${waiting.daysLeft} days to go`) : 'not long now');

export function NotYet({ waiting, onLeave }: NotYetProps) {
  const days = daysToGo(waiting);
  const said = waiting
    ? `Your ${waiting.year} is not ready to open yet. It opens on the first of December, with ${days}.`
    : 'There is no year to open yet. It opens on the first of December.';
  return <Shut label={waiting ? String(waiting.year) : 'Soon'} line="opens on the first of December" tag={days} said={said} back="Back to your lists" onLeave={onLeave} />;
}

export interface ShutProps {
  /** On the sign in large, and in small under it. */
  label: string;
  line: string;
  /** On the luggage label. */
  tag: string;
  /** All of it, for a screen reader. */
  said: string;
  /** What the way out is called. */
  back: string;
  onLeave(): void;
}

export function Shut({ label, line, tag, said, back, onLeave }: ShutProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const place: CardPlace = { index: 0, active: true, width, height, insets, reduced, held: false, buttons: true };
  const stage = stageOf(place);
  return (
    <View style={styles.fill}>
      <Cover place={place} label={label} line={line} tag={tag} spoken={said} bare />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={back}
        onPress={() => {
          haptic.tap();
          onLeave();
        }}
        style={({ pressed }) => [
          styles.plate,
          { left: stage.x + 44 * stage.u, width: stage.width - 88 * stage.u, bottom: insets.bottom + 28 * stage.u, height: Math.max(48, 56 * stage.u), transform: [{ translateY: pressed ? 1.5 : 0 }] },
        ]}>
        <Text style={[styles.label, { fontSize: 19 * stage.u, lineHeight: 26 * stage.u }]} allowFontScaling={false}>
          {back}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  plate: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 5,
    backgroundColor: brass.mid,
    borderWidth: 1,
    borderColor: '#5A3E08',
    borderTopColor: brass.glint,
    ...Platform.select({ web: { boxShadow: '3px 5px 9px rgba(0,0,0,0.45)' }, default: { elevation: 4 } }),
  },
  label: { fontFamily: face.italic, color: '#3A2905' },
});

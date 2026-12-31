import IconPlayerPause from '@tabler/icons-react-native/IconPlayerPause';
import IconPlayerPlay from '@tabler/icons-react-native/IconPlayerPlay';
import IconX from '@tabler/icons-react-native/IconX';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { clockFace } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { minTouch } from '../tokens';
import type { Icon } from './controls';
import { addToTimer, holdTimer, resumeTimer, secondsLeft, stopTimer, useKitchen, useNow, type KitchenTimer } from './kitchen';
import { kitchen } from './paint';
import { Lined } from '../Lined';
import { useLive } from '../a11y/Live';

/** Every timer that is running, whichever dish it is for, as tickets on the pass. */
export function TimerRail({ itemId }: { itemId?: string }) {
  const timers = useKitchen((state) => state.timers);
  const now = useNow(timers.some(({ endsAt }) => endsAt !== null));
  const reduced = useReducedMotion();
  if (timers.length === 0) return null;
  return (
    <View style={styles.rail}>
      <View pointerEvents="none" style={styles.bar} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tickets}>
        {timers.map((timer) => (
          <Animated.View key={timer.id} entering={reduced ? undefined : FadeInDown.duration(220)}>
            <Ticket timer={timer} now={now} elsewhere={timer.itemId !== itemId} />
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

function Ticket({ timer, now, elsewhere }: { timer: KitchenTimer; now: number; elsewhere: boolean }) {
  const { id, rung, step, title, text } = timer;
  const held = timer.endsAt === null && !rung;
  const left = secondsLeft(timer, now);
  const about = `${elsewhere ? `${title}, ` : ''}step ${step}`;
  const live = useLive(rung ? `Time’s up, ${about}` : '', { how: 'assertive' });
  return (
    <View style={[styles.ticket, rung && styles.rung]}>
      <View style={styles.words}>
        <Lined style={styles.about} numberOfLines={1}>{elsewhere ? `${title}, step ${step}` : `Step ${step}: ${text}`}</Lined>
        <Text
          accessibilityRole="timer"
          accessibilityLabel={rung ? `Time’s up, ${about}` : `${clockFace(left)} left, ${about}${held ? ', paused' : ''}`}
          // Said aloud when it rings, and not at every second before.
          {...(rung ? live : {})}
          maxFontSizeMultiplier={PLAIN}
          style={[styles.clock, held && { color: kitchen.soft }]}>
          {rung ? 'Time’s up' : clockFace(left)}
        </Text>
      </View>
      <Press say={`One more minute, ${about}`} onPress={() => addToTimer(id, 60)} text="+1" />
      {rung ? null : held ? (
        <Press say={`Carry on the timer, ${about}`} onPress={() => resumeTimer(id)} icon={IconPlayerPlay} />
      ) : (
        <Press say={`Pause the timer, ${about}`} onPress={() => holdTimer(id)} icon={IconPlayerPause} />
      )}
      <Press say={rung ? `Dismiss, ${about}` : `Stop the timer, ${about}`} onPress={() => stopTimer(id)} icon={IconX} />
    </View>
  );
}

function Press({ say, icon: Icon, text, onPress }: { say: string; icon?: Icon; text?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={say}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.press, pressed && { opacity: 0.5 }]}>
      {Icon ? <Icon size={20} color={kitchen.print} strokeWidth={2.2} /> : <Text maxFontSizeMultiplier={PLAIN} style={styles.more}>{text}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { paddingTop: 5 },
  bar: {
    position: 'absolute', left: 0, right: 0, top: 0, height: 13, backgroundColor: '#B9BDBB',
    boxShadow: 'inset 0px 2px 1px #F3F5F4, inset 0px -4px 4px #6E7472, 0px 3px 5px rgba(0,0,0,0.5)',
  },
  tickets: { gap: 10, paddingHorizontal: 16, paddingBottom: 12 },
  ticket: {
    flexDirection: 'row', alignItems: 'center', paddingLeft: 13, paddingRight: 2, paddingTop: 8, paddingBottom: 3,
    backgroundColor: kitchen.docket, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, boxShadow: '0px 5px 9px rgba(0,0,0,0.42)',
  },
  rung: { backgroundColor: kitchen.yellow },
  words: { minWidth: 92, maxWidth: 200, marginRight: 4 },
  about: { fontFamily: font.inter.semibold, fontSize: 12, lineHeight: 16, color: kitchen.soft },
  clock: { fontFamily: font.courier.bold, fontSize: 25, lineHeight: 29, color: kitchen.print },
  press: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  more: { fontFamily: font.inter.bold, fontSize: 16, color: kitchen.print },
});

import { StyleSheet, Text, View } from 'react-native';

import type { ClockTime, ReminderSettings } from '@/core';
import { spokenTime } from '@/core/schedule/words';
import { haptic } from '@/forms/shared/haptics';
import { useSettings } from '@/state/settings';
import { font } from '@/theme/fonts';
import { LiveText } from '@/ui/a11y/Live';
import { PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { Stepper } from '../../sheets/Stepper';
import { useLarger } from '../../shell/larger';
import { colors, space } from '../../tokens';
import { Card, scrapText, Toggle } from '../pieces';
import { moved, quietParts } from './clock';

const STEP = 30;
const HOURS = [0, 6, 12, 18, 24];
const NAMES = ['midnight', '6 am', 'noon', '6 pm', 'midnight'];

/** When nothing may arrive: a ruler of the day with the quiet part pencilled over. */
export function QuietHours({ quiet }: { quiet: ReminderSettings['quietHours'] }) {
  const set = (change: Partial<ReminderSettings['quietHours']>) =>
    useSettings.getState().setReminders({ quietHours: change });
  const same = quiet.from === quiet.to;
  const { big } = useLarger();
  return (
    <Card title="Quiet hours" tilt={0.3}>
      <Toggle
        label="Keep quiet overnight"
        line="Anything due to arrive then comes just before or just after instead."
        on={quiet.on}
        onChange={(on) => set({ on })}
      />
      <View style={[styles.day, !quiet.on && styles.faded]} aria-hidden>
        <View style={styles.ruler}>
          {quietParts(quiet.from, quiet.to).map(({ start, end }) => (
            <View key={start} style={[styles.quiet, { left: `${start * 100}%`, width: `${(end - start) * 100}%` }]} />
          ))}
          {Array.from({ length: 23 }, (_, index) => (
            <View
              key={index}
              style={[styles.tick, { left: `${((index + 1) / 24) * 100}%`, height: (index + 1) % 6 === 0 ? 22 : 10 }]}
            />
          ))}
        </View>
        <View style={styles.names}>
          {/* Figures on a ruler: the times are in words underneath. Larger, there is room for every other one. */}
          {HOURS.map((hour, index) =>
            big && index % 2 ? null : (
              <Text key={hour} style={styles.hour} maxFontSizeMultiplier={PAINTED}>
                {NAMES[index]}
              </Text>
            ),
          )}
        </View>
      </View>
      {quiet.on ? (
        <>
          <Time label="From" time={quiet.from} onMove={(by) => set({ from: moved(quiet.from, by) })} />
          <Time label="Until" time={quiet.to} onMove={(by) => set({ to: moved(quiet.to, by) })} />
          {same ? (
            <Text style={[scrapText.problem, styles.same]}>Those are the same time, so there is no quiet at all.</Text>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

function Time({ label, time, onMove }: { label: string; time: ClockTime; onMove: (by: number) => void }) {
  const { big } = useLarger();
  const step = (by: number) => {
    haptic.step();
    onMove(by);
  };
  return (
    <View style={[styles.time, big && styles.timeTall]}>
      <Text style={[scrapText.strong, styles.label, big && styles.labelOver]}>{label}</Text>
      <Stepper label={`${label}: half an hour earlier`} side="left" onStep={() => step(-STEP)} />
      <LiveText style={styles.clock} arrives={false} maxFontSizeMultiplier={PLAIN} accessibilityLabel={`${label} ${spokenTime(time)}`}>
        {spokenTime(time)}
      </LiveText>
      <Stepper label={`${label}: half an hour later`} side="right" onStep={() => step(STEP)} />
    </View>
  );
}

const styles = StyleSheet.create({
  day: { marginTop: space.lg, marginBottom: space.sm },
  faded: { opacity: 0.4 },
  ruler: { height: 38, backgroundColor: '#F3D98B', borderWidth: 1, borderColor: '#B8923A', borderRadius: 2, overflow: 'hidden' },
  quiet: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#4A5568' },
  tick: { position: 'absolute', top: 0, width: 1, backgroundColor: '#8A6A22' },
  names: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  hour: { fontFamily: font.mono.medium, fontSize: 10.5, lineHeight: 15, color: '#5F5A50' },
  time: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.rule },
  label: { flex: 1 },
  // Larger: which time it is goes on a line of its own.
  timeTall: { flexWrap: 'wrap', justifyContent: 'space-between', paddingTop: 8 },
  labelOver: { flexBasis: '100%' },
  clock: { minWidth: 92, textAlign: 'center', fontFamily: font.mono.bold, fontSize: 17, lineHeight: 24, color: colors.ink },
  same: { marginTop: space.md },
});

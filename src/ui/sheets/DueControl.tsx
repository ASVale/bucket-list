import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { dateIn, type ClockTime, type Due } from '@/core';
import { spokenTime } from '@/core/schedule/words';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, space } from '../tokens';
import { CalendarPage } from './CalendarPage';
import { Chip } from './Chip';
import { quickDays } from './futureDates';
import { Stepper } from './Stepper';

const USUAL_TIMES: ClockTime[] = ['09:00', '13:00', '18:00'];

export interface DueControlProps {
  value: Due | null;
  onChange: (due: Due) => void;
}

/**
 * Picks the day something is due: the usual answers as words, any other day on
 * a calendar page, and a time if it matters. The future half of `DateControl`.
 */
export function DueControl({ value, onChange }: DueControlProps) {
  return (
    <View style={styles.control}>
      <QuickDays value={value} onChange={onChange} />
      <CalendarPage value={value?.on ?? null} onChange={(on) => onChange({ on, at: value?.at })} />
      {value ? <TimeOfDay value={value} onChange={onChange} /> : null}
    </View>
  );
}

/** Today, tomorrow, this weekend, next week, in a month. */
export function QuickDays({ value, onChange }: DueControlProps) {
  const [days] = useState(() => quickDays(dateIn(new Date())));
  return (
    <View style={styles.chips}>
      {days.map(({ label, on }) => (
        <Chip key={label} label={label} on={value?.on === on} onPress={() => onChange({ on, at: value?.at })} />
      ))}
    </View>
  );
}

function TimeOfDay({ value, onChange }: { value: Due; onChange: (due: Due) => void }) {
  const { on, at } = value;
  const [exact, setExact] = useState(at !== undefined && !USUAL_TIMES.includes(at));
  const minutes = at ? Number(at.slice(0, 2)) * 60 + Number(at.slice(3)) : 12 * 60;
  const move = (by: number) => {
    haptic.step();
    const next = (minutes + by + 24 * 60) % (24 * 60);
    const pad = (part: number) => String(part).padStart(2, '0');
    onChange({ on, at: `${pad(Math.floor(next / 60))}:${pad(next % 60)}` });
  };
  const choose = (time?: ClockTime) => {
    setExact(false);
    onChange({ on, at: time });
  };
  return (
    <View>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.question}>At a time?</Text>
      <View style={styles.chips}>
        <Chip label="Any time" on={!at} onPress={() => choose()} />
        {USUAL_TIMES.map((time) => (
          <Chip key={time} label={spokenTime(time)} on={at === time && !exact} onPress={() => choose(time)} />
        ))}
        <Chip
          label="Another"
          accessibilityLabel="Another time"
          on={exact}
          onPress={() => {
            setExact(true);
            if (!at) onChange({ on, at: '12:00' });
          }}
        />
      </View>
      {exact && at ? (
        <View style={styles.clock}>
          <View style={styles.dial}>
            <Stepper label="Hour before" side="left" onStep={() => move(-60)} />
            <Text maxFontSizeMultiplier={PLAIN} style={styles.digits}>{at.slice(0, 2)}</Text>
            <Stepper label="Hour after" side="right" onStep={() => move(60)} />
          </View>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.digits}>:</Text>
          <View style={styles.dial}>
            <Stepper label="Five minutes before" side="left" onStep={() => move(-5)} />
            <Text maxFontSizeMultiplier={PLAIN} style={styles.digits}>{at.slice(3)}</Text>
            <Stepper label="Five minutes after" side="right" onStep={() => move(5)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  control: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xs, marginLeft: -space.sm },
  question: { fontFamily: font.inter.semibold, fontSize: 15, color: colors.ink, marginTop: space.md },
  clock: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginLeft: -10 },
  dial: { flexDirection: 'row', alignItems: 'center' },
  digits: { fontFamily: font.mono.bold, fontSize: 24, color: colors.ink },
});

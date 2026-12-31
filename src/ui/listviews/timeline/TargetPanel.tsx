import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { dateIn, paceFor, type CalendarDate } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { LiveText } from '@/ui/a11y/Live';

import { CalendarPage } from '../../sheets/CalendarPage';
import { Chip } from '../../sheets/Chip';
import { longDay, quickTargets, shortDay } from '../../sheets/futureDates';
import { InkButton, TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { Panel } from '../Panel';

/** Sets the day a list is to be finished by, and shows what each day would ask. */
export function TargetPanel({ list, onClose }: { list: ListState; onClose: () => void }) {
  const { collection, tracker } = list;
  const [now] = useState(() => new Date());
  const today = dateIn(now);
  const current = tracker.target?.finishBy;
  const [on, setOn] = useState<CalendarDate | null>(current && current >= today ? current : null);
  const pace = on ? paceFor(tracker, { finishBy: on, setOn: today }, now) : null;
  return (
    <Panel title="Finish it by…" closeLabel="Close" onClose={onClose}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.chips}>
          {quickTargets(today).map(({ label, on: day }) => (
            <Chip key={label} label={label} on={on === day} onPress={() => setOn(day)} />
          ))}
        </View>
        <CalendarPage value={on} onChange={setOn} />
        <LiveText maxFontSizeMultiplier={PLAIN} arrives={false} style={styles.means}>
          {on && pace?.needed ? (
            <>
              {longDay(on, today)} means <Text style={styles.strong}>{pace.needed.text}</Text>.
            </>
          ) : (
            'Pick a day to see what it asks of you.'
          )}
        </LiveText>
        {on && on !== current ? (
          <InkButton
            label={`Finish by ${shortDay(on, today)}`}
            onPress={() => {
              useStore.getState().setTarget(collection.id, on);
              haptic.thud();
              onClose();
            }}
          />
        ) : null}
        {current ? (
          <TextButton
            destructive
            label="Take the finish date off"
            onPress={() => {
              useStore.getState().clearTarget(collection.id);
              haptic.warned();
              onClose();
            }}
          />
        ) : null}
      </ScrollView>
    </Panel>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  means: {
    fontFamily: font.inter.regular,
    fontSize: 16,
    lineHeight: 23,
    minHeight: 46,
    color: colors.ink,
    marginTop: space.sm,
  },
  strong: { fontFamily: font.mono.bold, color: colors.ink },
});

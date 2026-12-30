import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dateIn, daysBetween, type CollectionId, type Due, type ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { CalendarStub, LATE } from './CalendarStub';
import { DueControl, QuickDays } from './DueControl';
import { asDate, dueSentence, howFar } from './futureDates';
import { OfferSlip } from './OfferSlip';
import { useReminderOffer } from './reminderOffer';
import { Entry } from './Sheet';

interface DueEntryProps {
  listId: CollectionId;
  item: ItemView;
  /** Begin with the calendar out, for someone who came here to set a date. */
  startOpen?: boolean;
}

/** "Due": when a to-do item has to be done by, on its card. */
export function DueEntry({ listId, item, startOpen = false }: DueEntryProps) {
  const [open, setOpen] = useState(startOpen);
  const offering = useReminderOffer((state) => state.place === 'item');
  const due: Due | null = item.dueOn ? { on: item.dueOn, at: item.dueAt } : null;

  const set = (next: Due) => {
    useStore.getState().setDue(listId, item.id, next);
    void useReminderOffer.getState().dateSet('item');
  };
  const clear = () => {
    haptic.warned();
    useStore.getState().clearDue(listId, item.id);
    setOpen(false);
  };

  const now = new Date();
  const late = item.due === 'overdue';
  const heading = due ? dueSentence(due, now) : 'Due';

  return (
    <>
      <Entry mark={late ? 'late' : 'none'} label={heading}>
        {open ? (
          <>
            <DueControl value={due} onChange={set} />
            <View style={styles.row}>
              <TextButton label={due ? 'That’s the date' : 'Leave it open'} onPress={() => setOpen(false)} />
              {due ? <TextButton destructive label="Take the date off" onPress={clear} /> : null}
            </View>
          </>
        ) : due ? (
          <View style={styles.stubRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${heading}. Change the due date`}
              onPress={() => {
                haptic.tap();
                setOpen(true);
              }}
              style={({ pressed }) => ({ transform: [{ rotate: pressed ? '0deg' : '-2deg' }] })}>
              <CalendarStub
                date={asDate(due.on)}
                tone={late ? 'late' : item.due === 'today' ? 'today' : 'plain'}
              />
            </Pressable>
            <View style={styles.side}>
              {daysBetween(dateIn(now), due.on) > 1 ? (
                <Text style={styles.far}>{howFar(due.on, dateIn(now))}</Text>
              ) : null}
              {late ? <Text style={styles.late}>Do it, move it, or let it go.</Text> : null}
              <View style={styles.row}>
                <TextButton label="Change" accessibilityLabel="Change the due date" onPress={() => setOpen(true)} />
                <TextButton destructive label="Clear" accessibilityLabel="Clear the due date" onPress={clear} />
              </View>
            </View>
          </View>
        ) : (
          <>
            <Text style={styles.none}>No date on it. Give it one?</Text>
            <QuickDays value={null} onChange={set} />
            <TextButton label="Pick another day" onPress={() => setOpen(true)} />
          </>
        )}
      </Entry>
      {offering ? (
        <Entry>
          <OfferSlip place="item" />
        </Entry>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  stubRow: { flexDirection: 'row', alignItems: 'center', gap: space.xl, marginTop: 4 },
  side: { flex: 1 },
  far: { fontFamily: font.mono.medium, fontSize: 14, lineHeight: 20, color: colors.pencil },
  late: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: LATE },
  none: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
});

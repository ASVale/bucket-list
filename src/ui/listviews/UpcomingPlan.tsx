import { PLAIN } from '@/ui/a11y/textScale';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dateIn, type CalendarDate, type CollectionId, type PlannedReminder } from '@/core';
import { spokenTime } from '@/core/schedule/words';
import { haptic } from '@/forms/shared/haptics';
import { useReminderPlan } from '@/services/notifications';
import { isQuietExample, useSettings } from '@/state/settings';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { howFar, longDay } from '../sheets/futureDates';
import { TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { colors, minTouch, space } from '../tokens';

const MAX_SCALE = PLAIN;

interface Day {
  on: CalendarDate;
  reminders: PlannedReminder[];
}

function byDay(plan: readonly PlannedReminder[]): Day[] {
  const days: Day[] = [];
  for (const reminder of plan) {
    const on = dateIn(reminder.fireAt);
    const last = days[days.length - 1];
    if (last?.on === on) last.reminders.push(reminder);
    else days.push({ on, reminders: [reminder] });
  }
  return days;
}

const clock = (at: Date) =>
  spokenTime(`${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`);

/**
 * Every reminder that is coming, day by day, in the words it will use. It
 * needs nothing around it: on the web, where nothing can be sent, this is the
 * only place reminders are seen. With reminders off it shows what would come.
 */
export function UpcomingPlan() {
  const router = useRouter();
  const { large } = useWordSize();
  const { enabled, muted } = useSettings((state) => state.reminders);
  const setMuted = useSettings((state) => state.setMuted);
  const lists = useStore((state) => state.lists);
  const plan = useReminderPlan(true);
  const today = dateIn(new Date());
  const days = useMemo(() => byDay(plan), [plan]);
  const decided = useSettings((state) => state.decided);
  const quiet = muted.filter((id) => lists[id]);
  const examples = quiet.filter((id) => isQuietExample(id, decided));
  const chosen = quiet.filter((id) => !examples.includes(id));
  const [showExamples, setShowExamples] = useState(false);
  const listed = showExamples ? [...chosen, ...examples] : chosen;

  const mute = (id: CollectionId, on: boolean) => {
    haptic.tap();
    setMuted(id, on);
  };

  return (
    <View style={styles.plan}>
      {enabled || days.length === 0 ? null : (
        <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.text}>
          Reminders are off. With them on, this is what would come.
        </Text>
      )}
      {days.length === 0 ? (
        <View style={styles.empty}>
          <Sketch mark="box" dashed color={colors.faint} strokeWidth={1.3} seed={6} />
          <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.title}>
            Nothing coming up
          </Text>
          <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.text}>
            {examples.length > 0
              ? 'The example lists have dates on them, but they are kept quiet: they are not your plans.'
              : quiet.length > 0
                ? 'Nothing on the lists that may remind you has a date ahead of it.'
                : 'Nothing on your lists has a date ahead of it.'}
          </Text>
          <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.text}>
            Open anything you mean to do and give it a date. Its reminders are then written here, day by day.
          </Text>
          <TextButton label="Choose something to date" onPress={() => router.navigate('/')} style={styles.go} />
        </View>
      ) : null}
      {days.map(({ on, reminders }) => (
        <View key={on}>
          <View style={[styles.day, large && styles.wrap]}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_SCALE} style={styles.dayName}>
              {on === today ? 'Today' : longDay(on, today)}
            </Text>
            {on === today ? null : (
              <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.small}>
                {howFar(on, today)}
              </Text>
            )}
          </View>
          {reminders.map(({ id, fireAt, title, body, data }) => {
            const about = 'to' in data ? null : data;
            const list = about ? lists[about.collectionId] : undefined;
            return (
              <View key={id} style={[styles.reminder, large && styles.stack]}>
                <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.time}>
                  {clock(fireAt)}
                </Text>
                <View style={large ? null : styles.words}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${clock(fireAt)}. ${title}. ${body}`}
                    accessibilityHint={about && !about.itemId ? 'Opens the list' : 'Opens it'}
                    onPress={() => {
                      haptic.tap();
                      if (!about) router.push('/wrapped');
                      else if (about.itemId) router.push(`/list/${about.collectionId}/item/${about.itemId}`);
                      else router.push(`/list/${about.collectionId}`);
                    }}
                    style={({ pressed }) => [styles.press, { opacity: pressed ? 0.55 : 1 }]}>
                    <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.title}>
                      {title}
                    </Text>
                    {body ? (
                      <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.text}>
                        {body}
                      </Text>
                    ) : null}
                  </Pressable>
                  {list ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Mute ${list.title}`}
                      onPress={() => mute(list.id, true)}
                      style={({ pressed }) => [styles.mute, large && styles.wrap, { opacity: pressed ? 0.5 : 1 }]}>
                      <Text
                        numberOfLines={large ? undefined : 1}
                        maxFontSizeMultiplier={MAX_SCALE}
                        style={[styles.small, large ? null : styles.from]}>
                        {/* Most reminders are already headed with their list. */}
                        {list.title === title ? '' : list.title}
                      </Text>
                      <Text maxFontSizeMultiplier={MAX_SCALE} style={[styles.small, styles.link]}>
                        Mute this list
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      ))}
      {quiet.length > 0 ? (
        <View>
          <View style={styles.day}>
            <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_SCALE} style={styles.dayName}>
              Kept quiet
            </Text>
          </View>
          {listed.map((id) => (
            <View key={id} style={styles.quiet}>
              <Text numberOfLines={large ? undefined : 2} maxFontSizeMultiplier={MAX_SCALE} style={[styles.title, styles.words]}>
                {lists[id].title}
              </Text>
              <TextButton label="Unmute" accessibilityLabel={`Unmute ${lists[id].title}`} onPress={() => mute(id, false)} />
            </View>
          ))}
          {examples.length > 0 ? (
            <View style={styles.examples}>
              <Text maxFontSizeMultiplier={MAX_SCALE} style={styles.text}>
                {examples.length === 1
                  ? 'One example list is kept quiet until you give something on it a date.'
                  : `${examples.length} example lists are kept quiet until you give something on one a date.`}
              </Text>
              <TextButton
                label={showExamples ? 'Hide them' : examples.length === 1 ? 'See which' : 'See them'}
                onPress={() => setShowExamples(!showExamples)}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plan: { gap: space.xl },
  empty: { padding: space.xl, gap: space.xs },
  go: { alignSelf: 'flex-start' },
  day: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.md,
    paddingBottom: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.pencil,
  },
  dayName: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: 16, lineHeight: 22, color: colors.ink },
  reminder: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.rule, paddingTop: space.md },
  time: { width: 74, fontFamily: font.mono.medium, fontSize: 13, lineHeight: 21, color: colors.ink },
  words: { flex: 1 },
  wrap: { flexWrap: 'wrap' },
  stack: { flexDirection: 'column' },
  press: { minHeight: minTouch },
  title: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  small: { fontFamily: font.mono.regular, fontSize: 12, lineHeight: 17, color: colors.pencil },
  from: { flex: 1 },
  link: { color: colors.ink, textDecorationLine: 'underline' },
  mute: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: space.md },
  examples: { paddingTop: space.md, alignItems: 'flex-start' },
  quiet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
});

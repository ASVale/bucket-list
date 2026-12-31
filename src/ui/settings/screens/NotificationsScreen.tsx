import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import type { ReminderSettings } from '@/core';
import { HIDDEN_DUE, HIDDEN_NOTE, MORNING } from '@/core/schedule/reminders';
import { spokenTime } from '@/core/schedule/words';
import { useSettings } from '@/state/settings';
import { useCollections } from '@/state/useList';
import { LiveView } from '@/ui/a11y/Live';

import { UpcomingPlan } from '../../listviews/UpcomingPlan';
import { PencilButton, TextButton } from '../../sketch/buttons';
import { space } from '../../tokens';
import { SettingsPage } from '../SettingsPage';
import { Card, scrapText, Toggle } from '../pieces';
import { ReminderBell } from '../reminders/ReminderBell';
import { QuietHours } from '../reminders/QuietHours';
import { useReminderSwitch } from '../reminders/useReminderSwitch';

type Kind = keyof Omit<ReminderSettings, 'enabled' | 'hideDetails' | 'quietHours' | 'muted'>;

/** Every kind the engine plans (`core/schedule/reminders.ts`), and no others. */
const DUE: { kind: Kind; label: string; line: string }[] = [
  { kind: 'eveningBefore', label: 'The evening before', line: 'At 6.30 pm, the day before something is due.' },
  {
    kind: 'morningOf',
    label: 'On the morning',
    line: `At ${spokenTime(MORNING)}, or an hour ahead of anything due earlier.`,
  },
  { kind: 'overdue', label: 'If the day goes by', line: 'Once, the next morning. Not again after that.' },
];
const PACE: typeof DUE = [
  {
    kind: 'paceCheckIns',
    label: 'Falling behind a finish date',
    line: 'On a Saturday morning, for lists you want finished by a date. Never more than one a week.',
  },
];

export function NotificationsScreen() {
  const reminders = useSettings((state) => state.reminders);
  if (!flags.dueDates) return <SettingsPage title="Notifications" left={<Master />} right={<GoodNews />} />;
  return (
    <SettingsPage
      title="Notifications"
      left={
        <>
          <Master />
          <LockScreen hidden={reminders.hideDetails} />
          <Card title="What about">
            {[...DUE, ...PACE].map(({ kind, label, line }) => (
              <Toggle
                key={kind}
                label={label}
                line={line}
                on={reminders[kind]}
                onChange={(on) => useSettings.getState().setReminders({ [kind]: on })}
              />
            ))}
          </Card>
          <QuietHours quiet={reminders.quietHours} />
        </>
      }
      right={
        <>
          <Card title="What is planned">
            <View style={styles.plan}>
              <UpcomingPlan />
            </View>
          </Card>
          <PerList muted={reminders.muted} />
        </>
      }
    />
  );
}

/** All that is ever sent while due dates are off. */
function GoodNews() {
  return (
    <Card title="What you will hear">
      <Text style={scrapText.strong}>Your Wrapped is ready</Text>
      <Text style={scrapText.body}>
        Once a year, on 1 December, if you have ticked anything off that year. No reminders, and nothing about what is left to do. A kitchen timer you set yourself still rings.
      </Text>
    </Card>
  );
}

/** Offered before reminders are switched on as well as after. */
function LockScreen({ hidden }: { hidden: boolean }) {
  return (
    <Card title="On the lock screen" tilt={-0.4}>
      <Toggle
        label="Hide details on the lock screen"
        line={
          hidden
            ? `Reminders say only “${HIDDEN_DUE}”, or “${HIDDEN_NOTE}” when nothing is.`
            : 'Anyone who picks up your phone can read the names of lists and things on them. Your notes are never shown.'
        }
        on={hidden}
        onChange={(hideDetails) => useSettings.getState().setReminders({ hideDetails })}
      />
    </Card>
  );
}

function Master() {
  const { enabled, permission, busy, refused, turnOn, turnOff } = useReminderSwitch();
  const blocked = permission === 'denied' && (enabled || refused);
  return (
    <Card>
      <ReminderBell on={enabled} busy={busy} onPress={() => (enabled ? turnOff() : void turnOn())} />
      <LiveView arrives={false} style={styles.under}>
        {permission === 'unsupported' ? (
          <Text style={scrapText.body}>
            {enabled
              ? `A browser cannot send these. Your choice is kept${flags.dueDates ? ', and what would arrive on a phone is written under “What is planned”' : ''}.`
              : `A browser cannot send these: they arrive on the phone app.${flags.dueDates ? ' You can still set them up here and see what would come.' : ''}`}
          </Text>
        ) : blocked ? (
          <>
            <Text style={scrapText.problem}>
              {enabled
                ? 'Notifications are blocked in your phone’s own settings, so nothing will arrive.'
                : 'Your phone said no, and it only lets an app ask once. You can allow notifications in its settings.'}
            </Text>
            <PencilButton
              label="Open phone settings"
              onPress={() => void Linking.openSettings()}
              style={styles.open}
            />
          </>
        ) : enabled && permission === 'undetermined' ? (
          <>
            <Text style={scrapText.problem}>Your phone has not been asked yet, so nothing will arrive.</Text>
            <PencilButton label="Allow notifications" onPress={() => void turnOn()} style={styles.open} />
          </>
        ) : (
          <Text style={scrapText.body}>
            {enabled
              ? `They are made on this phone and sent nowhere.${flags.dueDates ? ' What they say can show on your lock screen: see below.' : ''}`
              : `Your phone will ask you to allow them.${flags.dueDates ? ' Reminders name the list and what is due, and can show on your lock screen. You can hide the details below.' : ''}`}
          </Text>
        )}
      </LiveView>
    </Card>
  );
}

const FEW = 6;

function PerList({ muted }: { muted: readonly string[] }) {
  const lists = useCollections();
  const [all, setAll] = useState(false);
  if (lists.length === 0) return null;
  const shown = all ? lists : lists.slice(0, FEW);
  return (
    <Card title="Which lists may ring" tilt={-0.3}>
      {shown.map(({ id, title }) => (
        <Toggle
          key={id}
          label={title}
          on={!muted.includes(id)}
          onChange={(on) => useSettings.getState().setMuted(id, !on)}
        />
      ))}
      {lists.length > FEW ? (
        <TextButton label={all ? 'Show fewer' : `Show all ${lists.length}`} onPress={() => setAll(!all)} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  under: { marginTop: space.md },
  open: { marginTop: space.md },
  plan: { marginTop: space.sm },
});

import { useRouter, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { flags } from '@/config/flags';
import { countOf, normaliseUsername } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useMyTrackers } from '@/state/rewards';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { LineField } from '../../onboarding/LineField';
import { InkButton, PencilButton, TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { deleteAccount } from '../data/erase';
import { SettingsPage } from '../SettingsPage';
import { EraseDevice } from '../EraseDevice';
import { Card, Outcome, scrapText } from '../pieces';
import { problemOf } from '../problem';

/** Deleting an account, or everything a guest has: what goes, what stays, then a deliberate yes. */
export function DeleteScreen() {
  const router = useRouter();
  const username = useSession((state) => state.profile?.username ?? null);
  const guest = useSession((state) => state.status === 'guest');
  return (
    <SettingsPage
      title={guest ? 'Erase everything' : 'Delete account'}
      parent="/settings/privacy"
      left={<Goes guest={guest} />}
      right={
        <>
          <Card title="What stays" tilt={0.4}>
            <Text style={scrapText.body}>
              {flags.demoBackend
                ? 'Nothing, on this device. The app will be as it was when it was first installed, example lists and all.'
                : 'Copies of your published lists that others saved, things you ticked or added on a group’s list, and the fact that a report was made. None of them with your name.'}
            </Text>
            <Text style={[scrapText.quiet, styles.gap]}>
              Files you have exported, and lists you have sent to people, are wherever you put them. A backup your phone
              made earlier may still hold a copy: pictures on an iPhone, or anything from an early version on Android.
              Those are for you to delete.
            </Text>
            {flags.demoBackend && !guest ? (
              <Text style={[scrapText.quiet, styles.gap]}>
                Once the app has a server, three things will stay, without your name: copies of your published lists
                that others saved, things you ticked or added on a group’s list, and the fact that a report was made.
              </Text>
            ) : null}
            <TextButton label="Export my data first" onPress={() => router.push('/settings/export' as Href)} />
          </Card>
          {guest ? <EraseDevice title="If you are sure" /> : <TypeToConfirm username={username ?? ''} />}
        </>
      }
    />
  );
}

function Goes({ guest }: { guest: boolean }) {
  const lists = useStore((state) => state.order.length);
  const trackers = useMyTrackers(useStore((state) => state.trackers));
  const { ticks, notes } = useMemo(() => {
    const entries = Object.values(trackers).flatMap((tracker) => Object.values(tracker.entries));
    return {
      ticks: entries.filter((entry) => entry.status === 'done').length,
      notes: entries.filter((entry) => entry.note).length,
    };
  }, [trackers]);
  const going = [
    `${countOf(lists, 'list')}, put-away ones included`,
    `${countOf(ticks, 'tick')} and ${countOf(notes, 'note')}, with every date and rating`,
    'Every picture you have given to something',
    'Points, badges, titles and avatars you have earned',
    'Your settings, and every reminder that is waiting',
    'Names typed for “Choose together”',
    ...(guest
      ? []
      : [
          'Your username, name and email address',
          'Your friends, groups, comments and anything you published',
        ]),
    ...(flags.demoBackend ? ['Any other account that has signed in on this device'] : []),
  ];
  return (
    <Card title="What goes" tilt={-0.4}>
      <View style={styles.red} />
      {going.map((line) => (
        <View key={line} style={styles.goes}>
          <Svg width={18} height={18} viewBox="0 0 18 18" style={styles.cross} aria-hidden>
            <Path d="M3 4Q9 9 15 15M15 3Q9 8 3 15" fill="none" stroke={colors.margin} strokeWidth={2.2} strokeLinecap="round" />
          </Svg>
          <Text style={[scrapText.strong, styles.words]}>{line}</Text>
        </View>
      ))}
      <Text style={[scrapText.body, styles.gap]}>It happens at once and cannot be undone, by you or by anyone else.</Text>
    </Card>
  );
}

function TypeToConfirm({ username }: { username: string }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    haptic.slam();
    // When it works, the entry guard goes to the welcome page.
    const result = await deleteAccount();
    if (result.ok) return;
    setBusy(false);
    setProblem(problemOf(result.error, 'Some of it may be gone already.'));
  };
  const matches = username !== '' && normaliseUsername(typed) === username;
  return (
    <>
      <Card title="If you are sure">
        <CutHere />
        <Text style={scrapText.body}>
          Write your username, <Text style={styles.mono}>{username}</Text>, on the line.
        </Text>
        <View style={styles.gap}>
          <LineField
            label="Your username"
            before={<Text style={styles.at}>@</Text>}
            value={typed}
            onChangeText={setTyped}
            editable={!busy}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            maxLength={24}
          />
        </View>
        {matches ? (
          <InkButton
            label={busy ? 'Deleting…' : 'Delete my account for good'}
            onPress={() => void run()}
          />
        ) : (
          <PencilButton label="Delete my account for good" disabled onPress={() => {}} />
        )}
        <Outcome tone="problem">{problem}</Outcome>
      </Card>
      {problem ? (
        <EraseDevice
          title="If it keeps failing"
          why="This device can be wiped without asking the account first. It works offline, and when what is saved is damaged."
        />
      ) : null}
    </>
  );
}

/** A dashed line and a pair of scissors. */
function CutHere() {
  return (
    <View style={styles.cut} aria-hidden>
      <Svg width={24} height={20} viewBox="0 0 24 20">
        <Path
          d="M8 6.5L22 14M8 13.5L22 6M8 5A3 3 0 1 1 2 5A3 3 0 1 1 8 5M8 15A3 3 0 1 1 2 15A3 3 0 1 1 8 15"
          fill="none"
          stroke={colors.ink}
          strokeWidth={1.6}
          strokeLinecap="round"
        />
      </Svg>
      <View style={styles.dashes} />
    </View>
  );
}

const styles = StyleSheet.create({
  red: { height: 2, backgroundColor: colors.margin, marginHorizontal: -space.lg, marginTop: space.xs },
  goes: { flexDirection: 'row', gap: space.md, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.rule },
  cross: { marginTop: 2 },
  words: { flex: 1 },
  gap: { marginTop: space.md },
  mono: { fontFamily: font.mono.bold },
  at: { fontFamily: font.inter.semibold, fontSize: 21, color: colors.pencil, marginRight: 2 },
  cut: { flexDirection: 'row', alignItems: 'center', gap: 6, marginHorizontal: -space.sm, marginBottom: space.md },
  dashes: { flex: 1, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: colors.ink },
});

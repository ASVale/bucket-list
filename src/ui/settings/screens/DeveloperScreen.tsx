import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { flags, type FlagName } from '@/config/flags';
import { demoInboxOf, getBackend } from '@/services/backend';
import { useReminderPlan, type SyncResult } from '@/services/notifications';
import { useCountsExamples, useRewardsStore } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { LetterboxdTrial } from '../../letterboxd/LetterboxdTrial';
import { DeveloperSwitches } from '../../premium';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { sizeOf } from '../data/copyOfData';
import { measureStorage, type StoredKey } from '../data/erase';
import { resetEverySample } from '../data/samples';
import { announceAgain, sendTestReminder } from '../data/testBench';
import { SettingsPage } from '../SettingsPage';
import { Card, Job, Outcome, scrapText, Toggle } from '../pieces';

/** What has to be true before each switch may be turned on. */
const NEEDS: Record<FlagName, string> = {
  ads: 'A real advert provider, a question about consent asked before any advert loads, and a new privacy policy.',
  purchases: 'Payment code, products set up with Apple, and the six blanks in section 8 of the terms.',
  demoBackend: 'A hosted service to turn it off. On, accounts run on this device and codes go to the demo inbox.',
  demoHistory: 'Nothing, but only for review and filming. With it on, a new person starts at level 10 having done nothing.',
  letterboxdFeed: 'A yes from the owner, a line in the privacy policy and the App Store labels, and a check with Letterboxd: see docs/letterboxd.md.',
  dueDates: 'A yes from the owner, who turned them off so that the app never nags, and the reminder line back in the privacy policy.',
  realArtwork: 'Already on while the app is not published or sold. Before it is, turn it off: the badges, posters and covers are not ours to sell.',
};

export function DeveloperScreen() {
  return (
    <SettingsPage
      title="Developer"
      left={
        <>
          <Samples />
          <TryOut />
          {__DEV__ ? <LetterboxdTrial /> : null}
          <Storage />
        </>
      }
      right={
        <>
          <Card>
            <DeveloperSwitches />
          </Card>
          <Card title="Before changing one" colour="#FFF1A8" tilt={0.4}>
            <Text style={scrapText.body}>They are fixed when the app is built, so there is nothing to press here.</Text>
            {(Object.keys(NEEDS) as FlagName[]).map((name) => (
              <View key={name} style={styles.need} accessible>
                <Text style={styles.code}>
                  {name}: {flags[name] ? 'on' : 'off'}
                </Text>
                <Text style={scrapText.body}>{NEEDS[name]}</Text>
              </View>
            ))}
          </Card>
        </>
      }
    />
  );
}

function Samples() {
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const counted = useCountsExamples();
  return (
    <Card title="Example lists">
      {/* Built in, it cannot be taken back here; and only a development build has the choice. */}
      {__DEV__ && !flags.demoHistory ? (
        <Toggle
          label="Count the example lists as mine"
          line="Fills the badges, the year and On this day, to look them over. Me says so while it is on."
          on={counted}
          onChange={(on) => useRewardsStore.getState().setCountExamples(on)}
        />
      ) : null}
      {asking ? (
        <ConfirmSlip
          question="Start every example list again?"
          consequence="Your ticks, notes, ratings and changes on the example lists go. Lists you made are not touched."
          confirmLabel="Start them again"
          cancelLabel="Leave them"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            resetEverySample();
            setAsking(false);
            setSaid('Every example list is as it shipped.');
          }}
        />
      ) : (
        <Job
          label="Start every example list again"
          line="Including ones you have ticked things on. You will be asked first."
          destructive
          last
          onPress={() => setAsking(true)}
        />
      )}
      <Outcome tone="good">{said}</Outcome>
    </Card>
  );
}

const SENT: Record<SyncResult['status'], string> = {
  synced: 'On its way. Lock the phone to see it arrive.',
  'not-allowed': 'Notifications are not allowed. Go to Notifications to put that right.',
  unsupported: 'A browser cannot send reminders. Try this on a phone.',
  failed: 'That did not work.',
};

function TryOut() {
  const plan = useReminderPlan();
  const [sent, setSent] = useState<SyncResult['status'] | null>(null);
  const [unlock, setUnlock] = useState<string | null>(null);
  const [mail, setMail] = useState<string | null>(null);
  const openInbox = () => {
    const inbox = demoInboxOf(getBackend());
    const waiting = inbox?.();
    if (!inbox) setMail('There is no demo inbox: people sign in with Google.');
    else setMail(waiting ? `For ${waiting.to}: ${waiting.code}` : 'Empty. A code waits here for ten minutes after someone asks for one.');
  };
  return (
    <Card title="Try something" tilt={-0.3}>
      <Job
        label="Send a test reminder in ten seconds"
        line="A real notification, beside whatever is already planned."
        onPress={() => void sendTestReminder(plan).then(setSent)}
      />
      <Outcome tone={sent === 'synced' ? 'good' : 'problem'}>{sent && SENT[sent]}</Outcome>
      <Job
        label="Announce the last unlock again"
        line="The app forgets that it told you, and tells you again wherever unlocks are shown."
        onPress={() => setUnlock(announceAgain() ? 'Forgotten. It is waiting to be shown.' : 'Nothing has been earned yet.')}
      />
      <Outcome tone="good">{unlock}</Outcome>
      <Job label="Open the demo inbox" line="Where sign-in codes go, because no email is sent." last onPress={openInbox} />
      <Outcome tone="good">{mail}</Outcome>
    </Card>
  );
}

function Storage() {
  const [keys, setKeys] = useState<StoredKey[] | null>(null);
  const look = useCallback(() => void measureStorage().then(setKeys, () => setKeys([])), []);
  useEffect(look, [look]);
  const total = (keys ?? []).reduce((sum, { characters }) => sum + characters, 0);
  return (
    <Card title="Kept on this device">
      <Text style={scrapText.body}>Names and sizes only. On a phone the session is in secure storage, not listed here.</Text>
      <View style={styles.keys}>
        {(keys ?? []).map(({ key, characters }) => (
          <View key={key} style={styles.key} accessible>
            <Text style={[styles.code, styles.keyName]}>{key}</Text>
            <Text style={styles.code}>{sizeOf(characters)}</Text>
          </View>
        ))}
        {keys ? (
          <View style={[styles.key, styles.total]} accessible>
            <Text style={[styles.code, styles.keyName]}>{keys.length} keys</Text>
            <Text style={styles.code}>{sizeOf(total)}</Text>
          </View>
        ) : null}
      </View>
      <TextButton label="Measure again" onPress={look} />
    </Card>
  );
}

const styles = StyleSheet.create({
  need: { marginTop: space.md },
  code: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 20, color: colors.ink },
  keys: { marginTop: space.md },
  key: { flexDirection: 'row', gap: space.md, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.rule },
  keyName: { flex: 1 },
  total: { borderBottomWidth: 0, borderTopWidth: 1.5, borderTopColor: colors.ink },
});

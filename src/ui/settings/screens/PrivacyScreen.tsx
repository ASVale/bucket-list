import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import type { ProfileUpdate } from '@/services/backend/types';
import { useLookupSetting } from '@/services/lookup';
import { useSession } from '@/state/session';

import { AccountPrompt } from '../../onboarding/AccountPrompt';
import { space } from '../../tokens';
import { SettingsPage } from '../SettingsPage';
import { Card, Choice, Fact, Job, Outcome, scrapText, Toggle } from '../pieces';
import { problemOf } from '../problem';

const WHO = [
  { id: 'private', label: 'Only me', line: 'Your bio and interests are for you alone, and people find you only by your exact username.' },
  { id: 'friends', label: 'Friends', line: 'Friends can see them. Other people can come across your name in a search, and nothing more.' },
  { id: 'public', label: 'Anyone', line: 'Anybody with an account can see them, and come across your name in a search.' },
] as const;

export function PrivacyScreen() {
  const router = useRouter();
  const go = (path: string) => router.push(path as Href);
  const guest = useSession((state) => state.status === 'guest');
  return (
    <SettingsPage
      title="Privacy and your data"
      left={
        <>
          {guest ? <GuestPrivacy /> : <PageChoices />}
          {flags.realArtwork ? <LookingUp /> : null}
        </>
      }
      right={
        <>
          <Kept guest={guest} />
          <Card title="Your data">
            <Job
              label="Export my data"
              line="See what is kept about you, and take a copy away as a file."
              onPress={() => go('/settings/export')}
            />
            <Job
              label="Read the privacy policy"
              line="A draft for now, with its gaps showing."
              onPress={() => go('/settings/privacy-policy')}
            />
            <Job
              label={guest ? 'Erase everything on this device' : 'Delete account'}
              line="You will see what goes and what stays, and be asked, first."
              destructive
              last
              onPress={() => go('/settings/delete-account')}
            />
          </Card>
          {guest ? null : (
            <Card title="People you’ve blocked" tilt={-0.4}>
              <Job
                label="See who, or unblock someone"
                line="Neither of you sees the other’s page, lists or comments."
                last
                onPress={() => go('/friends/blocked')}
              />
            </Card>
          )}
        </>
      }
    />
  );
}

/** What the app keeps, and where, in the order somebody would worry about it. */
function Kept({ guest }: { guest: boolean }) {
  const router = useRouter();
  return (
    <Card title="What is kept, and where">
      <Fact label="Lists">
        <Text style={[scrapText.body, styles.said]}>What is on them, what you ticked and when, ratings and notes.</Text>
      </Fact>
      {guest ? null : (
        <Fact label="You">
          <Text style={[scrapText.body, styles.said]}>
            Your email address, name and username, friends, groups, comments, and anything you reported or published.
          </Text>
        </Fact>
      )}
      <Fact label="Pictures">
        <Text style={[scrapText.body, styles.said]}>
          The ones you take or choose for things on your lists. They stay on this device: they are never published, shared
          or shown to a group. Where and when they were taken is removed before they are kept.
        </Text>
      </Fact>
      <Job label="Your pictures" line="How many, how much room they take, and a way to remove them all." onPress={() => router.push('/settings/pictures' as Href)} />
      <Fact label="Other names">
        <Text style={[scrapText.body, styles.said]}>
          The ones typed for “Choose together”, for each list, until you sign out or erase.
        </Text>
      </Fact>
      <Fact label="The rest">
        <Text style={[scrapText.body, styles.said]}>
          Points and badges, reminder choices, your membership, how your lists are arranged, and which memories it has shown you lately.
        </Text>
      </Fact>
      <Fact label="Where" last>
        <Text style={[scrapText.body, styles.said]}>
          {flags.demoBackend
            ? 'On this device. This preview has no server. An iPhone’s own backup may include your pictures; the lists and notes are left out. On Android nothing here is backed up.'
            : guest
              ? 'On this device, and nowhere else. An iPhone’s own backup may include your pictures; the lists and notes are left out. On Android nothing here is backed up.'
              : 'On this device and in your account, which Supabase holds for us in London. Pictures, and names typed for “Choose together”, are only on this device. An iPhone’s own backup may include your pictures; the lists and notes are left out. On Android nothing here is backed up.'}
        </Text>
      </Fact>
    </Card>
  );
}

function GuestPrivacy() {
  return (
    <>
      <Card title="Who can see what">
        <Text style={scrapText.body}>
          Nobody but whoever is holding this device. You have no page and no username, so there is nothing for other
          people to find.
        </Text>
      </Card>
      <AccountPrompt reason="With an account you choose who sees what, list by list." />
    </>
  );
}

function LookingUp() {
  const on = useLookupSetting((state) => state.on);
  return (
    <Card title="Films, books and pictures" tilt={-0.4}>
      <Toggle
        label="Look things up online"
        line="Only titles are sent (what you type while adding to a films, TV or books list, and the name of a thing there with no picture when you open it) to TVmaze, Open Library, Wikipedia and Wikidata, or TMDB; pictures load straight from those services, TheSportsDB and Wikimedia."
        on={on}
        onChange={(next) => useLookupSetting.getState().setOn(next)}
      />
    </Card>
  );
}

function PageChoices() {
  const visibility = useSession((state) => state.profile?.profileVisibility ?? 'private');
  const sharing = useSession((state) => state.profile?.shareActivity ?? false);
  const [saving, setSaving] = useState<ProfileUpdate | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async (change: ProfileUpdate) => {
    setSaving(change);
    setProblem(null);
    const result = await useSession.getState().updateProfile(change);
    setSaving(null);
    if (!result.ok) setProblem(problemOf(result.error, 'Nothing was changed.'));
  };

  const shown = saving?.profileVisibility ?? visibility;
  return (
    <>
      <Card title="Who can see your page">
        <View accessibilityRole="radiogroup" accessibilityLabel="Who can see your page">
          {WHO.map(({ id, label, line }) => (
            <Choice
              key={id}
              label={label}
              line={line}
              on={shown === id}
              busy={saving?.profileVisibility === id}
              disabled={saving !== null}
              onPress={() => {
                if (id !== visibility) void save({ profileVisibility: id });
              }}
            />
          ))}
        </View>
        <Text style={[scrapText.quiet, styles.after]}>
          Whichever you choose, your name, username, avatar and title show beside your comments and anything you
          publish.
        </Text>
      </Card>
      <Card title="Your news" tilt={0.4}>
        <Toggle
          label="Share what I do"
          line={
            visibility === 'private'
              ? 'Nobody sees any of it while your page is set to “Only me”.'
              : `${visibility === 'public' ? 'Anybody with an account' : 'Friends'} can see what you tick off, finish and rate, on lists they can already see, plus badges you earn and lists you publish. Never your notes.`
          }
          on={saving?.shareActivity ?? sharing}
          disabled={saving !== null}
          onChange={(shareActivity) => void save({ shareActivity })}
        />
        <Text style={[scrapText.quiet, styles.after]}>
          Each list has its own “Who can see it”, in that list’s settings. A new list starts as “Everyone”: anybody using the app can see what is on it, what you have ticked and when, and your ratings. “Private” shows it to nobody.
        </Text>
      </Card>
      <Outcome tone="problem">{problem}</Outcome>
    </>
  );
}

const styles = StyleSheet.create({
  after: { marginTop: space.md },
  said: { flexGrow: 1, flexShrink: 1, flexBasis: 170 },
});

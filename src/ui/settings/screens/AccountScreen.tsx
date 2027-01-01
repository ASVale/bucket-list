import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { countOf, maskEmail } from '@/core';
import { dayMonthYear } from '@/forms/shared/dates';
import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../../avatars/Avatar';
import { AccountPrompt } from '../../onboarding/AccountPrompt';
import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { PencilButton, TextButton } from '../../sketch/buttons';
import { colors, space } from '../../tokens';
import { signOut } from '../data/erase';
import { SettingsPage, useScroller } from '../SettingsPage';
import { Card, Choice, Fact, Job, Outcome, scrapText } from '../pieces';
import { problemOf } from '../problem';

/** Who you are to the app, and the way out. */
export function AccountScreen() {
  const guest = useSession((state) => state.status === 'guest');
  return guest ? (
    <SettingsPage
      title="Account"
      left={<AccountPrompt reason="You are using the app without an account." />}
      right={
        <>
          <WhoseLists guest />
          <GuestErase />
        </>
      }
    />
  ) : (
    <SettingsPage
      title="Account"
      left={
        <>
          <MemberCard />
          <WhoseLists />
        </>
      }
      right={<SignOut />}
    />
  );
}

function MemberCard() {
  const router = useRouter();
  const profile = useSession((state) => state.profile);
  const email = useSession((state) => state.session?.email);
  const avatarId = useMyAvatar();
  if (!profile) return null;
  return (
    <Card colour="#F6E8C6" tilt={-0.5}>
      <View style={styles.who}>
        <Avatar id={avatarId} size={68} ring />
        <View style={styles.names}>
          <Text style={styles.print}>Keeper’s card</Text>
          <Text style={styles.name} numberOfLines={2} maxFontSizeMultiplier={PLAIN}>
            {profile.displayName || 'You'}
          </Text>
        </View>
      </View>
      <View style={styles.red} />
      <Fact label="Username">{`@${profile.username ?? ''}`}</Fact>
      <Fact label="Email">
        <View style={styles.email}>
          <Text style={scrapText.strong}>{email ? maskEmail(email) : 'None'}</Text>
          <Text style={scrapText.quiet}>For signing in, and nothing else. Never shown in full here.</Text>
        </View>
      </Fact>
      <Fact label="Joined" last>
        {dayMonthYear(profile.createdAt)}
      </Fact>
      <PencilButton
        label="Change my name"
        accessibilityLabel="Change my name or username"
        onPress={() => router.push('/me/edit' as Href)}
        style={styles.edit}
      />
    </Card>
  );
}

function GuestErase() {
  const router = useRouter();
  return (
    <Card title="Nothing to sign out of">
      <Text style={scrapText.body}>
        There is no email address or username for you here, only what is on this device.
      </Text>
      <Job
        label="Erase everything on this device"
        line="You will see what goes, and be asked, first."
        destructive
        last
        onPress={() => router.push('/settings/delete-account' as Href)}
      />
    </Card>
  );
}

/** In the preview, lists live on the device whoever is signed in; with a server, in the account. Said plainly. */
function WhoseLists({ guest = false }: { guest?: boolean }) {
  if (!flags.demoBackend) {
    return (
      <Card title="Whose lists are these?" colour="#FFF1A8" tilt={0.6}>
        <Text style={scrapText.body}>
          {guest
            ? 'This device’s, and nowhere else. If it is lost, so are they. With an account they are saved, and the same on every device you use.'
            : 'Yours. They are saved in your account, and are the same on every device you sign in on. Pictures you have added stay on the device you added them on.'}
        </Text>
      </Card>
    );
  }
  return (
    <Card title="Whose lists are these?" colour="#FFF1A8" tilt={0.6}>
      <Text style={scrapText.body}>
        {guest
          ? 'This device’s. This preview sends them nowhere, and your phone’s own backup leaves them out. Anyone who picks the device up can open them.'
          : 'This device’s, not your account’s. This preview sends them nowhere, and your phone’s own backup leaves them out. Anyone else who signs in here sees the same lists and notes, and could export them.'}
      </Text>
    </Card>
  );
}

function SignOut() {
  const [asking, setAsking] = useState(false);
  const [lists, setLists] = useState<'keep' | 'remove'>('keep');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { toEnd } = useScroller();
  const count = useStore((state) => state.order.length);

  const leave = async () => {
    setBusy(true);
    setProblem(null);
    // When it works, the entry guard takes this page away.
    const result = await signOut(lists);
    setBusy(false);
    setAsking(false);
    if (result.ok) return;
    setProblem(
      !flags.demoBackend && result.error.kind === 'offline'
        ? 'Your last changes haven’t reached your account, so nothing has been taken off this device. Try again when you have a connection, or sign out and keep the lists here.'
        : problemOf(result.error, 'You are still signed in and your lists are still here.'),
    );
  };

  return (
    <View style={styles.leaving}>
      <Card title="Sign out">
        <Text style={scrapText.body}>
          {flags.demoBackend
            ? 'Your account stays: your name, friends, groups, comments and anything you published. Sign in with the same email address to come back to it.'
            : 'Your account stays, with your lists, friends and groups. Sign in with the same Google account to come back to it. Your other devices stay signed in.'}
        </Text>
        <Text style={[scrapText.strong, styles.question]} accessibilityRole="header">
          And the {countOf(count, 'list')} on this device?
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="What happens to the lists on this device">
          <Choice
            label="Keep my lists on this device"
            line={flags.demoBackend
              ? 'Lists, ticks, notes, badges and settings stay. Whoever uses the app here next can see them.'
              : 'Whoever uses the app here next can see them. They never go into anyone else’s account.'}
            on={lists === 'keep'}
            onPress={() => setLists('keep')}
          />
          <Choice
            label="Remove them from this device"
            line={flags.demoBackend
              ? 'Lists, ticks, notes, badges and settings are erased, and the example lists come back. Your account holds no copy, so export them first if you want one.'
              : 'For a device that isn’t only yours. Your account keeps them, and they come back when you sign in. Pictures you added here are only here, and go for good: export them first if you want them.'}
            on={lists === 'remove'}
            onPress={() => setLists('remove')}
          />
        </View>
        <Text style={[scrapText.quiet, styles.after]}>
          Either way reminders are switched off, so nothing from your lists turns up on the lock screen, and the names
          typed for “Choose together” are forgotten.
        </Text>
        {asking ? null : (
          <TextButton label="Sign out" destructive={lists === 'remove'} onPress={() => setAsking(true)} />
        )}
        <Outcome tone="problem">{problem}</Outcome>
      </Card>
      {asking ? (
        <ConfirmSlip
          question={lists === 'keep' ? 'Sign out, and leave the lists here?' : 'Sign out, and erase the lists here?'}
          consequence={
            lists === 'keep'
              ? 'Your lists and notes stay on this device for anyone who uses it.'
              : flags.demoBackend
                ? `This erases ${countOf(count, 'list')} and everything on them. It cannot be undone.`
                : `This takes ${countOf(count, 'list')} off this device. They stay in your account. Pictures you added here are erased, which cannot be undone.`
          }
          confirmLabel={busy ? 'Signing out…' : lists === 'keep' ? 'Sign out now' : 'Erase and sign out'}
          cancelLabel="Stay signed in"
          tone={lists === 'keep' ? 'offer' : 'loss'}
          onShown={toEnd}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            if (!busy) void leave();
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  names: { flex: 1 },
  print: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 16, color: '#5E4522' },
  name: { fontFamily: font.caveat.bold, fontSize: 32, lineHeight: 38, color: '#3F2F12' },
  red: { height: 2, backgroundColor: colors.margin, marginTop: space.md, marginHorizontal: -space.lg },
  email: { flex: 1, minWidth: 150 },
  edit: { marginTop: space.md },
  leaving: { gap: space.lg },
  question: { marginTop: space.lg },
  after: { marginTop: space.md },
});

import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { getBackend } from '@/services/backend';
import { codeIn, invitationLink } from '@/services/backend/supabase/address';
import { untouchedExamples } from '@/state/examples';
import { useSession } from '@/state/session';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';

import { LiveText } from '../a11y/Live';
import { BucketLine } from '../brand/BucketLoad';
import { InkButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { HOME } from './flow';
import { GoogleButton } from './GoogleButton';
import { inAnotherApp } from './inAnotherApp';
import { LineField } from './LineField';
import { PageLink, Small } from './PlainWords';
import { Problem, StepPage } from './StepPage';
import { useInvitation, type Invitation } from './useInvitation';
import { generalProblem } from './words';

/**
 * Signing in, and the start of an account. `code` is from the address of an invitation:
 * undefined where there is none, null when what is there is not one.
 */
export function SignInStep({ code }: { code?: string | null }) {
  const [pasted, setPasted] = useState<string>();
  const { invitation, again } = useInvitation(pasted ?? code);
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Back from Google with the browser's own button: the page is as it was left.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const back = (event: PageTransitionEvent) => event.persisted && setLeaving(false);
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  const go = async () => {
    setLeaving(true);
    setProblem(null);
    const result = await useSession.getState().goToGoogle();
    if (result.ok) {
      // On a phone the browser is over the app now, and may be closed again without a word.
      if (Platform.OS !== 'web') setLeaving(false);
      return;
    }
    setLeaving(false);
    setProblem(generalProblem(result.error));
  };

  const { heading, lead } = wordsFor(invitation);
  return (
    <StepPage
      heading={heading}
      lead={lead}
      footer={
        <View style={styles.foot}>
          {problem ? <Problem>{problem}</Problem> : null}
          <GoogleButton onPress={() => void go()} leaving={leaving} />
          <LookRound onProblem={setProblem} />
        </View>
      }>
      <View style={styles.words}>
        {invitation.is === 'looking' ? <BucketLine label="Reading your invitation" /> : null}
        {invitation.is === 'unknown' ? (
          <View>
            <Problem>{generalProblem(invitation.error)}</Problem>
            <TextButton label="Try again" onPress={again} />
          </View>
        ) : null}
        <OtherApp code={'code' in invitation ? invitation.code : (pasted ?? code)} />
        <OnThisDevice />
        <Small>
          Google tells us your name, your email address and which Google account is yours, and sends the address of your
          Google picture, which we don’t use. We see nothing else of yours there, and nobody on Bucket List sees your
          email address. More on <PageLink to="privacy-policy">the privacy page</PageLink>.
        </Small>
        {invitation.is === 'none' || invitation.is === 'bad' ? <PasteLink onFound={setPasted} /> : null}
      </View>
    </StepPage>
  );
}

function wordsFor(invitation: Invitation): { heading: string; lead: string } {
  switch (invitation.is) {
    case 'good': {
      const { invitedBy, toGroup } = invitation.seen;
      if (!invitedBy) return { heading: 'You’re invited', lead: 'Sign in with Google to make your account. The lists you have now come with you.' };
      return {
        heading: `${invitedBy} has invited you`,
        lead: `Sign in with Google to make your account. You and ${invitedBy} will be friends on Bucket List${
          toGroup ? ', and there’s a group they would like you in: you can say yes or no to that afterwards.' : '. Nobody sees a list of yours unless you show it to them.'
        }`,
      };
    }
    case 'bad':
      return {
        heading: 'That invitation doesn’t work any more',
        lead: 'Each one is for one person, and lasts 14 days. Ask whoever sent it for another. If you have an account already, just sign in.',
      };
    case 'looking':
    case 'unknown':
      return { heading: 'You have an invitation', lead: 'Sign in with Google to make your account, or to come back to the one you have.' };
    default:
      return {
        heading: 'Sign in with Google',
        lead: 'If you have an account, this is all it takes. To make one you need an invitation from somebody who’s here already.',
      };
  }
}

/** What signing in does to what is here already, said before it does it. */
function OnThisDevice() {
  const [before, setBefore] = useState<{ demo: boolean; others: boolean } | null>(null);
  // The examples nobody has touched are the app's, and are asked about at the end of signing up.
  const [some] = useState(() => useStore.getState().order.length > untouchedExamples().length);
  useEffect(() => {
    let live = true;
    void getBackend().auth.google?.before().then((is) => live && setBefore(is));
    return () => {
      live = false;
    };
  }, []);
  if (!before || (!some && !before.demo)) return null;
  const says = before.others
    ? 'There are lists on this device from somebody who was signed in here before. They won’t go into your account.'
    : before.demo
      ? 'The friends and groups here until now were made up. They go when you sign in; every list of your own stays, and is saved to your account.'
      : 'The lists on this device stay, and are saved to your account.';
  return (
    <View style={styles.note}>
      <LiveText style={styles.noteText}>{says}</LiveText>
    </View>
  );
}

/** Google refuses to be opened inside another app, and says so in words that help nobody. */
function OtherApp({ code }: { code?: string | null }) {
  const [inside] = useState(() => inAnotherApp());
  const [copied, setCopied] = useState(false);
  if (!inside) return null;
  return (
    <View style={styles.note}>
      <Text style={styles.noteText}>
        This page is open inside another app, and Google won’t sign you in from there. Open it in your browser: look for
        that in this app’s menu, or copy the address and paste it there.
      </Text>
      <TextButton
        label={copied ? 'Copied' : 'Copy the address'}
        onPress={() => void navigator.clipboard?.writeText(code ? invitationLink(code) : window.location.href).then(() => setCopied(true), () => {})}
      />
    </View>
  );
}

/** For a link that was opened somewhere else, or arrived in pieces. */
function PasteLink({ onFound }: { onFound: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);
  if (!open) return <TextButton label="I have an invitation link" onPress={() => setOpen(true)} />;
  const use = () => {
    const code = codeIn(text);
    setWrong(code === null);
    if (code) onFound(code);
  };
  return (
    <View style={styles.paste}>
      <LineField
        label="Your invitation link"
        value={text}
        onChangeText={(next) => {
          setText(next);
          setWrong(false);
        }}
        onSubmitEditing={use}
        wrong={wrong}
        autoFocus
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        inputMode="url"
        returnKeyType="done"
        under={
          wrong ? <Problem>That isn’t a whole invitation link. Copy all of it, from “https” to the very end.</Problem>
            : <Small>Paste all of it. It ends in a long run of letters and numbers.</Small>
        }
      />
      <InkButton label="Use this invitation" onPress={use} />
    </View>
  );
}

/** Into the app without an account. */
export function LookRound({ label = 'Have a look round first', onProblem }: { label?: string; onProblem: (words: string) => void }) {
  const router = useRouter();
  const look = async () => {
    const result = await useSession.getState().continueAsGuest();
    if (result.ok) router.replace(HOME);
    else onProblem(generalProblem(result.error));
  };
  return <TextButton label={label} accessibilityLabel={`${label}, without an account`} onPress={() => void look()} style={styles.look} />;
}

const styles = StyleSheet.create({
  foot: { gap: space.xs },
  look: { alignSelf: 'center' },
  words: { gap: space.lg },
  note: { paddingLeft: space.md, borderLeftWidth: 3, borderLeftColor: colors.highlighter },
  noteText: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: colors.ink, maxWidth: 480 },
  paste: { gap: space.md },
});

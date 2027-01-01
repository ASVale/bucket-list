import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';

import { getBackend, type CameBack, type Result } from '@/services/backend';
import { cleanAddress } from '@/services/backend/supabase/address';
import { countOf } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useSession } from '@/state/session';

import { BucketLoad } from '../brand/BucketLoad';
import { capitalise } from '../sheets/words';
import { InkButton, TextButton } from '../sketch/buttons';
import { space } from '../tokens';
import { ANSWER, HOME, pathTo, useFlow } from './flow';
import { GoogleButton } from './GoogleButton';
import { Small } from './PlainWords';
import { Problem, StepPage } from './StepPage';
import { LookRound } from './SignInStep';
import { generalProblem } from './words';

/** What they came back with is good for one try, and that is made before this page is opened afresh without it. */
let trying: Promise<Result<CameBack>> | null = null;

/** Where Google sends people back to. Mostly it is only passed through. */
export function SignedInStep() {
  const router = useRouter();
  const [came, setCame] = useState<Result<CameBack> | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const params = useLocalSearchParams();
  const begun = useRef(false);

  const take = useCallback(async (result: Result<CameBack>) => {
    if (!result.ok || result.value.how !== 'signed-in') {
      if (!result.ok || result.value.how !== 'gave-up') haptic.warned();
      setCame(result);
      return;
    }
    haptic.ticked();
    if (result.value.signedIn.isNew) {
      useFlow.setState({ running: true });
      router.replace(pathTo('age'));
      return;
    }
    // Somebody with an account who opened a friend's link on the way here.
    router.replace((await getBackend().auth.invitations?.held()) ? ANSWER : HOME);
  }, [router]);

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    void (async () => {
      const address = Platform.OS === 'web' ? window.location.href : `?${new URLSearchParams(params as Record<string, string>)}`;
      if (/[?#]./.test(address)) {
        trying = useSession.getState().backFromGoogle(address);
        cleanAddress();
        // The router remembers the whole address and would write it again, so it has to go there anew.
        router.replace(pathTo('signed-in'));
        return;
      }
      await take(await (trying ?? useSession.getState().backFromGoogle(address)));
    })();
  }, [take, params, router]);

  const again = async () => {
    setBusy(true);
    setProblem(null);
    const result = await useSession.getState().goToGoogle();
    if (!result.ok || Platform.OS !== 'web') setBusy(false);
    if (!result.ok) setProblem(generalProblem(result.error));
  };
  const carryOn = async () => {
    setBusy(true);
    setProblem(null);
    await take(await useSession.getState().backFromGoogle(null));
    setBusy(false);
  };

  if (!came) return <BucketLoad label="Signing you in" size={112} style={{ flex: 1 }} />;
  const foot = (first: React.ReactNode, look = 'Have a look round first') => (
    <View style={{ gap: space.xs }}>
      {problem ? <Problem>{problem}</Problem> : null}
      {first}
      <LookRound label={look} onProblem={setProblem} />
    </View>
  );
  const google = <GoogleButton onPress={() => void again()} leaving={busy} />;

  if (!came.ok) {
    return (
      <StepPage heading="That didn’t go through" lead={generalProblem(came.error)} footer={foot(<InkButton label={busy ? 'Trying…' : 'Try again'} onPress={() => void carryOn()} />)}>
        <Small>Google has said who you are; it was asking for your account that failed. Your lists are safe.</Small>
      </StepPage>
    );
  }
  switch (came.value.how) {
    case 'gave-up':
      return (
        <StepPage heading="No harm done" lead="You came back from Google without signing in, so nothing has changed and we were told nothing." footer={foot(google)}>
          <Small>If you didn’t mean to, press the button and choose your account.</Small>
        </StepPage>
      );
    case 'not-invited':
      return (
        <StepPage
          heading="It takes an invitation"
          lead="There’s no account under that Google address, and for now a new one needs a link from somebody who’s here already. Any friend with an account can send you one."
          footer={foot(<InkButton label="I have a link" onPress={() => router.replace(pathTo('sign-in'))} />, 'Keep lists without an account')}>
          <Small>
            Everything but friends, groups and comments works without an account, and your lists stay on this device. We
            haven’t kept what Google told us about you.
          </Small>
        </StepPage>
      );
    case 'others-lists':
      return <OthersLists {...came.value} onDone={carryOn} />;
    default:
      return (
        <StepPage heading="Let’s start that again" lead="Signing in has to finish in the browser it began in, and not long after. This one can’t be finished, but a new one can." footer={foot(google)}>
          <Small>If you opened Bucket List from a message, open it in your ordinary browser and sign in there.</Small>
        </StepPage>
      );
  }
}

/** They must not go into this account, and nobody else decides what becomes of them. */
function OthersLists({ lists, saved, onDone }: { lists: number; saved: boolean; onDone: () => Promise<void> }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const takeOff = async () => {
    if (busy) return;
    setBusy(true);
    const result = await getBackend().auth.google!.takeOffOthersLists();
    if (result.ok) await onDone();
    else setProblem(generalProblem(result.error));
    setBusy(false);
  };
  const stop = async () => {
    const result = await useSession.getState().signOut();
    if (result.ok) router.replace(pathTo('welcome'));
    else setProblem(generalProblem(result.error));
  };
  return (
    <StepPage
      heading="Somebody else’s lists are here"
      lead={`${capitalise(countOf(lists, 'list'))} on this device ${lists === 1 ? 'belongs' : 'belong'} to whoever was signed in before you. They can’t go into your account, so they have to come off this device first.`}
      footer={
        <View style={{ gap: space.xs }}>
          {problem ? <Problem>{problem}</Problem> : null}
          <InkButton label={busy ? 'Taking them off…' : 'Take them off and go on'} onPress={() => void takeOff()} />
          <TextButton label="Stop, and leave them here" onPress={() => void stop()} style={{ alignSelf: 'center' }} />
        </View>
      }>
      <Small>
        {saved
          ? 'They are saved in that person’s account and come back when they sign in. Any pictures they added are only on this device, and go for good.'
          : 'The last changes to them never reached that person’s account, and would be lost, with any pictures they added. If you can, let them sign in here once before you go on.'}
      </Small>
    </StepPage>
  );
}

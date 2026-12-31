import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, type TextInputInstance, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { demoInboxOf, getBackend } from '@/services/backend';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { TextButton } from '../sketch/buttons';
import { colors, minTouch, space } from '../tokens';
import { CODE_LENGTH, CodeBoxes } from './CodeBoxes';
import { DemoInbox } from './DemoInbox';
import { HOME, pageToResume, pathTo, useFlow } from './flow';
import { Problem, StepPage } from './StepPage';
import { useCountdown } from './useCountdown';
import { useFocusLater } from './useFocusLater';
import { codeProblem, deliveryWords, generalProblem, waitWords } from './words';
import { LiveView } from '../a11y/Live';

/** Long enough to see the boxes turn green. */
const LOOK_MS = 700;

export function CodeStep() {
  const router = useRouter();
  const asked = useFlow((state) => state.asked);
  const field = useRef<TextInputInstance>(null);
  const [code, setCode] = useState('');
  const [wrongs, setWrongs] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  /** This code can no longer be used: only a new one will do. */
  const [dead, setDead] = useState(false);
  const [state, setState] = useState<'open' | 'checking' | 'accepted'>('open');
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);
  const [greeting, setGreeting] = useState('');
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wait = useCountdown(blockedUntil ?? (asked ? Date.parse(asked.request.resendAt) : null));

  useFocusLater(field);
  useEffect(() => () => clearTimeout(leaving.current), []);

  if (!asked) return <View style={styles.empty} />;
  const { email, request } = asked;
  const words = deliveryWords(request.delivery, email);
  const inbox = demoInboxOf(getBackend())?.() ?? null;

  const check = async (typed: string) => {
    if (state !== 'open' || dead) return;
    setState('checking');
    setProblem(null);
    setResent(false);
    const result = await useSession.getState().verifyCode(email, typed);
    if (!result.ok) {
      const { error } = result;
      const reason = error.kind === 'invalid' ? error.fields.code : undefined;
      setState('open');
      setProblem(codeProblem(error));
      setDead(reason === 'too-many-tries' || reason === 'expired-code');
      if (error.kind === 'invalid') {
        setWrongs((n) => n + 1);
        setCode('');
      }
      haptic.warned();
      field.current?.focus();
      return;
    }
    haptic.ticked();
    setState('accepted');
    const finished = useSession.getState().status === 'signed-in';
    const { displayName } = result.value.profile;
    setGreeting(finished ? `Welcome back${displayName ? `, ${displayName}` : ''}.` : 'That’s the one.');
    useFlow.setState({ running: !finished });
    leaving.current = setTimeout(() => {
      router.replace(finished ? HOME : pathTo(pageToResume()));
      useFlow.setState({ asked: null });
    }, LOOK_MS);
  };

  const change = (next: string) => {
    if (state !== 'open' || dead) return;
    setCode(next);
    if (next.length > 0) setProblem(null);
    if (next.length === CODE_LENGTH) void check(next);
  };

  const resend = async () => {
    const result = await useSession.getState().requestCode(email);
    if (result.ok) {
      useFlow.setState({ asked: { email, request: result.value } });
      setBlockedUntil(null);
      setDead(false);
      setCode('');
      setProblem(null);
      setResent(true);
      field.current?.focus();
    } else if (result.error.kind === 'rate-limited') {
      setBlockedUntil(Date.now() + result.error.retryAfterMs);
    } else setProblem(generalProblem(result.error));
  };

  return (
    <StepPage heading="Six digits, please" lead={dead ? undefined : words.lead}>
      <CodeBoxes
        ref={field}
        code={code}
        onChange={change}
        wrongs={wrongs}
        disabled={dead}
        accepted={state === 'accepted'}
      />
      <LiveView says={problem ? '' : (greeting ?? (resent ? words.resent : 'It works once, for ten minutes.'))} arrives={false} style={styles.under}>
        {problem ? (
          <Problem>{problem}</Problem>
        ) : greeting ? (
          <Text style={styles.greeting}>{greeting}</Text>
        ) : (
          <Text style={styles.note}>{resent ? words.resent : 'It works once, for ten minutes.'}</Text>
        )}
      </LiveView>
      {inbox && !dead && state !== 'accepted' ? (
        <DemoInbox code={inbox.code} onUse={() => change(inbox.code)} />
      ) : null}
      {state === 'accepted' ? null : (
        <View style={styles.resend}>
          {wait > 0 ? (
            <Text style={styles.note}>You can ask for a new code in {waitWords(wait)}.</Text>
          ) : (
            <TextButton label="Send a new code" onPress={() => void resend()} />
          )}
        </View>
      )}
    </StepPage>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, backgroundColor: colors.card },
  under: { minHeight: 44, justifyContent: 'center', marginTop: space.sm, marginBottom: space.md },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 21, color: '#5E594F' },
  greeting: { fontFamily: font.caveat.bold, fontSize: 26, lineHeight: 31, color: colors.tickGreen },
  resend: { minHeight: minTouch, justifyContent: 'center', marginTop: space.lg },
});

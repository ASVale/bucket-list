import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import { validateEmail } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { demoInboxOf, getBackend } from '@/services/backend';
import { useSession } from '@/state/session';

import { useLayout } from '../layout';
import { InkButton } from '../sketch/buttons';
import { space } from '../tokens';
import { pathTo, useFlow } from './flow';
import { LineField } from './LineField';
import { PageLink, Small } from './PlainWords';
import { Problem, StepPage } from './StepPage';
import { useCountdown } from './useCountdown';
import { useFocusLater } from './useFocusLater';
import { emailProblem, generalProblem, waitWords } from './words';

export function EmailStep() {
  const router = useRouter();
  // On the smallest phones a keyboard would hide what the address is for.
  const tall = useLayout().height > 600;
  const field = useRef<TextInputInstance>(null);
  // Coming back to correct a slip: what was typed is still there.
  const [email, setEmail] = useState(() => useFlow.getState().asked?.email ?? '');
  const [problem, setProblem] = useState<string | null>(null);
  const [until, setUntil] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const wait = useCountdown(until);
  useFocusLater(field, tall);
  const preview = demoInboxOf(getBackend()) !== null;

  const send = async () => {
    if (asking || wait > 0) return;
    const checked = validateEmail(email);
    if (!checked.ok) {
      setProblem(emailProblem(checked.reason));
      haptic.warned();
      field.current?.focus();
      return;
    }
    setAsking(true);
    setProblem(null);
    const result = await useSession.getState().requestCode(checked.value);
    setAsking(false);
    if (result.ok) {
      useFlow.setState({ asked: { email: checked.value, request: result.value } });
      router.push(pathTo('code'));
      return;
    }
    const { error } = result;
    if (error.kind === 'rate-limited') {
      // Asked again too soon for an address whose code is still good.
      const { asked } = useFlow.getState();
      if (asked?.email === checked.value && Date.parse(asked.request.expiresAt) > Date.now()) {
        router.push(pathTo('code'));
        return;
      }
      setUntil(Date.now() + error.retryAfterMs);
    } else {
      setProblem(error.kind === 'invalid' ? emailProblem(error.fields.email) : generalProblem(error));
    }
    haptic.warned();
  };

  return (
    <StepPage
      heading="What’s your email?"
      lead="We use it to sign you in, and for nothing else. No password to invent, no newsletter, and nobody else on Bucket List ever sees it."
      footer={
        <InkButton
          label={asking ? 'One moment…' : wait > 0 ? `Ready in ${waitWords(wait)}` : 'Get my code'}
          onPress={() => void send()}
        />
      }>
      <LineField
        ref={field}
        label="Email address"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          setProblem(null);
          setUntil(null);
        }}
        onSubmitEditing={() => void send()}
        wrong={problem !== null}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        inputMode="email"
        returnKeyType="send"
        submitBehavior="submit"
        placeholder="jo@example.com"
        maxLength={254}
        under={
          problem ? (
            <Problem>{problem}</Problem>
          ) : wait > 0 ? (
            <Problem>
              {`Too many codes have been asked for just now. The next one can go out in ${waitWords(wait)}.`}
            </Problem>
          ) : null
        }
      />
      <View style={styles.notes}>
        <Small>
          Been here before? Use the address you joined with and your account opens. Here is{' '}
          <PageLink to="privacy-policy">what we keep and why</PageLink>.
        </Small>
        {preview ? (
          <Small>
            This is a preview, so no email is actually sent. The code is shown on the next page instead, and
            everything stays on this device.
          </Small>
        ) : null}
      </View>
    </StepPage>
  );
}

const styles = StyleSheet.create({ notes: { gap: space.md, marginTop: space.sm } });

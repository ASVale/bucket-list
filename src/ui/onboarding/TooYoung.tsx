import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { InkButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { HOME, pathTo, resetFlow } from './flow';
import { Problem, StepPage } from './StepPage';
import { generalProblem } from './words';
import { LiveText } from '../a11y/Live';

/**
 * For someone who says they are under 16. The answer is not recorded, and
 * whatever sign-up had got to goes as this opens: the unfinished account, its
 * email address, and what was typed. The app without an account has no other
 * people in it, so it is still theirs to use.
 */
export function TooYoung({ onMistake }: { onMistake: () => void }) {
  const router = useRouter();
  const [started] = useState(() => useSession.getState().session?.kind === 'account');
  const [cleared, setCleared] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const begun = useRef(false);

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    resetFlow();
    void useSession
      .getState()
      .abandonSignUp()
      .then((result) => (result.ok ? setCleared(true) : setProblem(generalProblem(result.error))));
  }, []);

  /** Nobody leaves this page with an account still behind them. */
  const clear = async () => {
    if (cleared) return true;
    const result = await useSession.getState().abandonSignUp();
    if (result.ok) setCleared(true);
    else setProblem(generalProblem(result.error));
    return result.ok;
  };

  const goOn = async () => {
    setProblem(null);
    if (!(await clear())) return;
    const result = await useSession.getState().continueAsGuest();
    if (result.ok) router.replace(HOME);
    else setProblem(generalProblem(result.error));
  };

  const mistake = async () => {
    setProblem(null);
    if (!(await clear())) return;
    onMistake();
    // The question is asked again, and a yes there leads on to the email page.
    router.replace(pathTo('age'));
  };

  return (
    <StepPage
      heading="Not an account, not yet"
      lead="Accounts come with friends, groups and comments, so they are for people of 16 and over. Come back when you are."
      footer={
        <View style={styles.foot}>
          {problem ? <Problem>{problem}</Problem> : null}
          <InkButton label="Keep lists without an account" onPress={() => void goOn()} />
          <TextButton label="I pressed that by mistake" onPress={() => void mistake()} style={styles.mistake} />
        </View>
      }>
      <View style={styles.words}>
        <Text style={styles.body}>
          The lists themselves are not going anywhere. Tear the tickets, stick in the stickers, make your own: all
          of it works without an account, and it stays on this device.
        </Text>
        {started && cleared ? (
          <LiveText style={styles.body}>
            The account you had started is gone, and your email address with it.
          </LiveText>
        ) : null}
      </View>
    </StepPage>
  );
}

const styles = StyleSheet.create({
  foot: { gap: space.xs },
  mistake: { alignSelf: 'center' },
  words: { gap: space.lg },
  body: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: colors.ink, maxWidth: 480 },
});

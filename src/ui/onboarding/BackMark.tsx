import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { colors, minTouch } from '../tokens';
import { pathTo, useFlow, type Page } from './flow';

const BEFORE: Record<Page, Page> = {
  welcome: 'welcome',
  age: 'welcome',
  email: 'age',
  code: 'email',
  username: 'email',
  avatar: 'username',
  interests: 'avatar',
  starter: 'interests',
};

const LABEL: Partial<Record<Page, string>> = {
  code: 'Back, to change the email address',
  username: 'Back, and use a different email address',
};

/** A pencilled arrow back to the page before. */
export function BackMark({ page, words }: { page: Page; words?: string }) {
  const router = useRouter();
  const go = async () => {
    haptic.tap();
    if (page === 'username') {
      // The code has been used. A different address means the unfinished
      // account under this one goes; a finished one is only signed out of.
      const { profile, abandonSignUp, signOut } = useSession.getState();
      const out = await (profile?.ageConfirmedAt ? signOut() : abandonSignUp());
      if (!out.ok) return;
      useFlow.setState({ asked: null, running: false, name: null, username: null });
      router.replace(pathTo('email'));
    } else if (router.canGoBack()) router.back();
    else router.replace(pathTo(BEFORE[page]));
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={LABEL[page] ?? 'Back'}
      onPress={() => void go()}
      style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}>
      <Svg width={30} height={24} viewBox="0 0 30 24">
        <Path
          d="M27 12.6Q15 10.8 4 12M11.5 4.5Q8 9 3.4 12.1Q8.4 14.6 12 19.6"
          fill="none"
          stroke={colors.ink}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
      {words ? <Text style={styles.words}>{words}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: { minWidth: 48, minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: 10 },
  words: { fontFamily: font.inter.medium, fontSize: 14, color: colors.ink },
});

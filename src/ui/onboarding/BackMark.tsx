import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { getBackend } from '@/services/backend';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { colors, minTouch } from '../tokens';
import { hasServer, pathTo, useFlow, type Page } from './flow';

const BEFORE: Record<Page, Page> = {
  welcome: 'welcome',
  'sign-in': 'welcome',
  'signed-in': 'sign-in',
  join: 'welcome',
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

const SERVER_LABEL: Partial<Record<Page, string>> = {
  age: 'Back, and use a different Google account',
};

/** A pencilled arrow back to the page before. */
export function BackMark({ page, words }: { page: Page; words?: string }) {
  const router = useRouter();
  const go = async () => {
    haptic.tap();
    const server = hasServer();
    if (page === 'username' && server && useFlow.getState().ofAge) {
      // The question before this one: nothing has been made yet that would have to go.
      useFlow.setState({ ofAge: false });
      router.replace(pathTo('age'));
    } else if (page === 'username' || (server && page === 'age')) {
      // The code has been used, or Google has said who they are. A different address
      // means the unfinished account under this one goes; a finished one is only signed out of.
      const { profile, abandonSignUp, signOut } = useSession.getState();
      const { invitations } = getBackend().auth;
      const held = await invitations?.held();
      const out = await (profile?.ageConfirmedAt ? signOut() : abandonSignUp());
      if (!out.ok) return;
      // It is the account they are giving up, not the invitation.
      if (held) await invitations?.hold(held);
      useFlow.setState({ asked: null, running: false, name: null, username: null });
      router.replace(pathTo(server ? 'sign-in' : 'email'));
    } else if (router.canGoBack()) router.back();
    else router.replace(pathTo(BEFORE[page]));
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={(hasServer() ? SERVER_LABEL : LABEL)[page] ?? 'Back'}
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

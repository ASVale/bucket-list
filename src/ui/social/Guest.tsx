import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { AccountPrompt } from '../onboarding/AccountPrompt';
import { pathTo } from '../onboarding/flow';
import { InkButton } from '../sketch/buttons';
import { colors, space, type as size } from '../tokens';
import { page } from './look';
import { PaperDoll } from './PaperDoll';

/** Friends need a finished account: a username, and the age check done. */
export function useCanMeet(): boolean {
  return useSession((state) => state.status === 'signed-in' || (state.status === 'onboarding' && state.onboarding.username && state.onboarding.age));
}

const GAINS = [
  'See what friends have been up to, and what you’ve both done.',
  'Keep a list together. Anyone can tick; each tick says who.',
  'You choose who can see each of your lists, and can keep any of them private.',
];

/** Why this needs an account, and the way to get one. */
export function GuestCard() {
  const router = useRouter();
  const avatarId = useMyAvatar();
  const half = useSession((state) => state.status === 'onboarding');
  return (
    <View>
      <View style={styles.dolls}>
        <PaperDoll id="you" avatarId={avatarId} width={92} right />
        <PaperDoll id="friend" avatarId="heron-with-binoculars" width={92} left right outline />
        <PaperDoll id="other" avatarId="otter-in-bobble-hat" width={92} left outline />
      </View>
      <Text style={styles.title} accessibilityRole="header">{half ? 'Nearly there' : 'Lists are better held by two'}</Text>
      {GAINS.map((line) => (
        <View key={line} style={styles.gain}>
          <Text style={styles.dash} aria-hidden>–</Text>
          <Text style={styles.text}>{line}</Text>
        </View>
      ))}
      <View style={{ height: space.md }} />
      {half ? (
        <>
          <Text style={styles.text}>Choose a username so that friends can find you.</Text>
          <InkButton label="Finish my account" onPress={() => router.push(pathTo('username'))} style={{ marginTop: space.lg }} />
        </>
      ) : <AccountPrompt reason="Make an account and start the chain." />}
    </View>
  );
}

const styles = StyleSheet.create({
  dolls: { flexDirection: 'row', justifyContent: 'center', marginBottom: space.xl },
  title: { fontFamily: font.inter.bold, fontSize: size.title, lineHeight: 34, letterSpacing: -0.8, color: colors.ink, marginBottom: space.md },
  gain: { flexDirection: 'row', gap: space.sm, marginBottom: space.sm },
  dash: { fontFamily: font.inter.bold, fontSize: 16, lineHeight: 23, color: '#B3282D' },
  text: { flex: 1, fontFamily: font.inter.regular, fontSize: 15.5, lineHeight: 23, color: page.pencil },
});

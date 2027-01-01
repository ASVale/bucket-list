import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { InkButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';
import { firstPage, hasServer, pathTo } from './flow';

/**
 * For anyone using the app without an account: a blank card to fill in, and
 * what it is good for. Renders nothing for people who have one, so it can be
 * dropped in anywhere. Never put it in someone's way.
 */
export function AccountPrompt({ reason }: { reason?: string }) {
  const router = useRouter();
  const guest = useSession((state) => state.status === 'guest');
  if (!guest) return null;
  return (
    <View style={styles.card}>
      <View style={styles.keyline} />
      <View style={styles.row}>
        <View style={styles.writing}>
          <Text style={styles.print}>Keeper’s card</Text>
          <Text style={styles.name}>could be yours</Text>
        </View>
        <View style={styles.frame} aria-hidden>
          <Sketch mark="box" dashed color="#A98F5F" strokeWidth={1.2} seed={9} />
        </View>
      </View>
      <Text style={styles.reason}>{reason ?? 'Make an account to add friends and share lists.'}</Text>
      <Text style={styles.kept}>
        {hasServer()
          ? 'The lists you have now come with you. All it takes is an invitation, and a Google account to sign in with.'
          : 'The lists you have now come with you. All it takes is an email address.'}
      </Text>
      <InkButton label={hasServer() ? 'Sign in, or make an account' : 'Make an account'} onPress={() => router.push(pathTo(firstPage()))} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#F6E8C6',
    borderRadius: 9,
    padding: 20,
    maxWidth: 440,
    width: '100%',
    boxShadow: '3px 8px 16px rgba(50,40,20,0.24)',
  },
  keyline: {
    position: 'absolute',
    left: 7,
    right: 7,
    top: 7,
    bottom: 7,
    borderWidth: 1,
    borderColor: '#C0392F',
    borderRadius: 5,
    opacity: 0.55,
  },
  row: { flexDirection: 'row', gap: space.lg },
  writing: { flex: 1 },
  print: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 16, color: '#5E4522' },
  name: {
    fontFamily: font.caveat.semibold,
    fontSize: 28,
    lineHeight: 36,
    color: '#7C6331',
    borderBottomWidth: 1,
    borderBottomColor: '#CDB685',
  },
  frame: { width: 54, height: 54 },
  reason: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink, marginTop: space.lg },
  kept: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5E4522', marginTop: 2 },
  button: { marginTop: space.md },
});

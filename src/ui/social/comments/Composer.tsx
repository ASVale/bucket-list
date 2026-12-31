import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { validateComment } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { BackendError, Comment, Result } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { AccountPrompt } from '../../onboarding/AccountPrompt';
import { pathTo } from '../../onboarding/flow';
import { InkButton, PencilButton, TextButton } from '../../sketch/buttons';
import { PencilField } from '../../sketch/PencilField';
import { Sketch } from '../../sketch/Sketch';
import { colors, space } from '../../tokens';
import { useCanMeet } from '../Guest';
import { counter, NAME_SHOWN, whyNot } from './words';
import { Lined } from '../../Lined';
import { LiveView } from '../../a11y/Live';

/** Somewhere to write, and what became of it if it did not go in. */
export function Composer({ label, onSend }: { label: string; onSend: (body: string) => Promise<Result<Comment>> }) {
  const router = useRouter();
  const can = useCanMeet();
  const half = useSession((state) => state.status === 'onboarding');
  const [text, setText] = useState('');
  const [asked, setAsked] = useState(false);
  const [unsent, setUnsent] = useState<{ body: string; error: BackendError } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  if (!can) {
    if (!asked) return <PencilButton label="Write something" onPress={() => setAsked(true)} />;
    return half ? (
      <View>
        <Text style={styles.quiet}>Choose a username first, so people know who is talking.</Text>
        <InkButton label="Finish my account" onPress={() => router.push(pathTo('username'))} style={{ marginTop: space.sm }} />
      </View>
    ) : <AccountPrompt reason="Make an account to write something here." />;
  }

  const send = async (body: string) => {
    const checked = validateComment(body);
    if (!checked.ok) {
      haptic.warned();
      setProblem(whyNot({ kind: 'invalid', fields: { body: checked.reason } }));
      return;
    }
    // It is shown at once, so the field is ready for the next one.
    setText('');
    setProblem(null);
    setUnsent(null);
    const result = await onSend(body);
    if (result.ok) haptic.thud();
    else {
      haptic.warned();
      setUnsent({ body, error: result.error });
    }
  };

  const { text: said, over } = counter(Array.from(text.trim()).length);
  return (
    <View>
      {unsent ? (
        <LiveView says={`This didn’t go in. ${whyNot(unsent.error)}`} style={styles.unsent}>
          <Sketch mark="box" dashed color="#B3282D" seed={5} />
          <Text style={styles.unsentTitle}>This didn’t go in</Text>
          <Lined style={styles.unsentBody} numberOfLines={3}>{unsent.body}</Lined>
          <Text style={styles.quiet}>{whyNot(unsent.error)}</Text>
          <View style={styles.row}>
            <TextButton label="Try again" onPress={() => void send(unsent.body)} />
            <TextButton label="Change it" onPress={() => { setText(unsent.body); setUnsent(null); }} />
            <TextButton label="Throw it away" destructive onPress={() => setUnsent(null)} />
          </View>
        </LiveView>
      ) : null}
      <PencilField
        multiline
        value={text}
        onChangeText={(next) => {
          setText(next);
          setProblem(null);
        }}
        placeholder={label}
        placeholderTextColor={colors.pencil}
        accessibilityLabel={label}
        // A browser's field does not grow with what is in it by itself.
        style={[styles.input, { minHeight: 62 + 23 * Math.min(7, Math.floor(text.length / 32)) }]}
      />
      <View style={styles.foot}>
        <Text style={styles.quietGrow}>{NAME_SHOWN}</Text>
        {text ? <Text style={[styles.counter, over && styles.over]}>{said}</Text> : null}
      </View>
      {problem ? <Text style={styles.problem} accessibilityRole="alert">{problem}</Text> : null}
      {text.trim() ? <InkButton label="Add comment" onPress={() => void send(text)} style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 62, paddingVertical: space.sm, paddingHorizontal: 6, marginHorizontal: -6, fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: colors.ink, borderBottomWidth: 2, borderBottomColor: colors.ink, textAlignVertical: 'top' },
  foot: { flexDirection: 'row', gap: space.md, marginTop: space.sm },
  quiet: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 19, color: colors.pencil },
  quietGrow: { flex: 1, fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
  counter: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 18, color: colors.pencil },
  over: { fontFamily: font.mono.bold, color: '#B3282D' },
  problem: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#B3282D', marginTop: space.xs },
  unsent: { padding: space.md, marginBottom: space.md },
  unsentTitle: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  unsentBody: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
});

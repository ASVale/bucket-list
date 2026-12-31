import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { validateComment } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import type { CommentTarget } from '@/services/backend/types';
import { useComments } from '@/state/social';
import { font } from '@/theme/fonts';

import { LiveText } from '../../a11y/Live';
import { PLAIN } from '../../a11y/textScale';
import { UNEVEN } from '../../home/look';
import { PencilField } from '../../sketch/PencilField';
import { colors, minTouch, space } from '../../tokens';
import { counter, whyNot } from '../comments/words';

/** From this near the most a comment can be, how much there is of it is said. */
const NEARLY = 400;

/** Where a comment is written: always in sight, at the foot of the page. */
export function SayBox({ target, label, onSent }: { target: CommentTarget; label: string; onSent: () => void }) {
  const { add } = useComments(target);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const ready = text.trim() !== '';

  const send = async () => {
    const body = text;
    const checked = validateComment(body);
    if (!checked.ok) {
      haptic.warned();
      setProblem(whyNot({ kind: 'invalid', fields: { body: checked.reason } }));
      return;
    }
    // It is shown at once, so the box is ready for the next one.
    setText('');
    setProblem(null);
    onSent();
    const result = await add(body);
    if (result.ok) {
      haptic.thud();
      return;
    }
    haptic.warned();
    // Not lost: back in the box, before anything written meanwhile.
    setText((now) => (now ? `${body}\n${now}` : body));
    setProblem(whyNot(result.error));
  };

  const length = Array.from(text.trim()).length;
  const { text: said, over } = counter(length);
  return (
    <View style={styles.box}>
      {problem ? <LiveText style={styles.problem}>{problem}</LiveText> : null}
      <View style={styles.row}>
        <View style={styles.field}>
          {/* As deep as what is written, which the same words out of sight measure the same way everywhere. */}
          <Text maxFontSizeMultiplier={PLAIN} aria-hidden style={[styles.text, styles.measure]}>{`${text || label}${text.endsWith('\n') ? ' ' : ''}`}</Text>
          <PencilField
            multiline value={text} placeholder={label} placeholderTextColor={colors.pencil} accessibilityLabel={label} maxFontSizeMultiplier={PLAIN}
            onChangeText={(next) => {
              setText(next);
              setProblem(null);
            }}
            style={[styles.text, styles.over]} focusStyle={styles.writing}
          />
        </View>
        <Pressable
          accessibilityRole="button" accessibilityLabel="Send" aria-disabled={!ready} disabled={!ready} onPress={() => void send()}
          style={({ pressed }) => [styles.send, !ready && styles.waiting, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Text maxFontSizeMultiplier={1.5} style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
      {length >= NEARLY ? <Text maxFontSizeMultiplier={PLAIN} style={[styles.count, over && styles.tooMuch]}>{said}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingTop: 10, paddingBottom: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  field: { flex: 1, minWidth: 0, minHeight: 46, maxHeight: 136, overflow: 'visible' },
  text: { paddingHorizontal: 13, paddingTop: 10.5, paddingBottom: 10.5, borderWidth: 1.6, borderColor: '#8C877D', borderRadius: 9, fontFamily: font.inter.regular, fontSize: 16, lineHeight: 22, color: colors.ink },
  measure: { opacity: 0, maxHeight: 136 },
  over: { ...StyleSheet.absoluteFill, backgroundColor: '#FFFFFF', textAlignVertical: 'top' },
  writing: { borderColor: colors.ink, boxShadow: `0px 0px 0px 2px ${colors.highlighter}` },
  send: { minHeight: 46, minWidth: Math.max(minTouch, 72), paddingHorizontal: space.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink, ...UNEVEN },
  waiting: { opacity: 0.4 },
  sendText: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.card },
  problem: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#B3282D' },
  count: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, color: colors.pencil },
  tooMuch: { fontFamily: font.mono.bold, color: '#B3282D' },
});

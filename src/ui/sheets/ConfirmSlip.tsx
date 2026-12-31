import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { useLive } from '@/ui/a11y/Live';

import { InkButton, PencilButton } from '../sketch/buttons';
import { colors, space } from '../tokens';

export interface ConfirmSlipProps {
  question: string;
  /** What will be lost, said plainly. */
  consequence: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** 'offer' when nothing is at stake: a yellow edge instead of a red one. */
  tone?: 'loss' | 'offer';
  /** Called once the slip has its size, so a scroller can bring it into view. */
  onShown?: () => void;
}

/** A slip of paper laid over the card that asks before anything is lost. */
export function ConfirmSlip(props: ConfirmSlipProps) {
  const { question, consequence, confirmLabel, cancelLabel, onConfirm, onCancel, onShown } = props;
  const offer = props.tone === 'offer';
  const reduced = useReducedMotion();
  const live = useLive(`${question} ${consequence}`);
  const shown = useRef(onShown);
  useEffect(() => {
    // A moment for the scroller to learn its new height.
    const timer = setTimeout(() => shown.current?.(), 60);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(200)}
      {...live}
      style={styles.slip}>
      <View style={[styles.edge, offer && { backgroundColor: colors.highlighter }]} />
      <Text maxFontSizeMultiplier={PLAIN} style={styles.question}>{question}</Text>
      <Text maxFontSizeMultiplier={PLAIN} style={styles.consequence}>{consequence}</Text>
      <View style={styles.row}>
        <PencilButton label={cancelLabel} onPress={onCancel} style={styles.button} />
        <InkButton label={confirmLabel} onPress={onConfirm} style={styles.button} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  slip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.rule,
    borderRadius: 3,
    paddingHorizontal: space.lg,
    paddingTop: space.lg + 4,
    paddingBottom: space.lg,
    boxShadow: '2px 6px 14px rgba(60,48,24,0.16)',
    overflow: 'hidden',
  },
  edge: { position: 'absolute', left: 0, right: 0, top: 0, height: 4, backgroundColor: colors.margin },
  question: { fontFamily: font.inter.semibold, fontSize: 17, lineHeight: 23, color: colors.ink },
  consequence: {
    fontFamily: font.inter.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.pencil,
    marginTop: space.xs,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  button: { flexGrow: 1 },
});

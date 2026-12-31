import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { LIMITS, validateReportDetails } from '@/core';
import type { ReportReason, Result } from '@/services/backend/types';
import { font } from '@/theme/fonts';

import { Chip } from '../sheets/Chip';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, space } from '../tokens';
import { ProblemLine, Stuck, useAct } from './bits';
import { page } from './look';
import { REPORT_REASONS } from './words';
import { LiveText } from '../a11y/Live';

/*
 * FOR REVIEW BEFORE LAUNCH: every sentence here is a promise about moderation.
 * With a real service it must be true that a person reads reports, and that the
 * one reported is not told who did it.
 */
export interface ReportWords { question: string; what: string; notBlocked: string; done: string }

export function reportWords(name: string, username?: string): ReportWords {
  return {
    question: `Report ${name}${username ? ` (@${username})` : ''}?`,
    what: flags.demoBackend
      ? 'This will go to the people who look after Bucket List, but this is a preview: for now the report stays on this device and nobody reads it.'
      : `This goes to the people who look after Bucket List, with a link to ${name}’s page. ${name} isn’t told who reported them.`,
    notBlocked: `Reporting doesn’t hide ${name} from you. To do that, block them as well.`,
    done: flags.demoBackend
      ? 'Noted on this device. In this preview nobody reads reports.'
      : `Thank you. Your report about ${name} has been sent.`,
  };
}

/** Report someone or something: why, anything else to say, and what happens next. */
export function ReportSlip({ name, username, words: given, onSend, onSent, onClose }: {
  name: string;
  /** Said beside the name, which anyone can copy. */
  username?: string;
  /** What to say when it is not a person being reported. */
  words?: ReportWords;
  onSend: (reason: ReportReason, details: string) => Promise<Result<null>>;
  /** The slip has just become a short one: bring it back into view. */
  onSent?: () => void;
  onClose: () => void;
}) {
  const words = given ?? reportWords(name, username);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, problem, run } = useAct();
  if (sent) {
    return (
      <Stuck>
        <LiveText style={styles.question}>{words.done}</LiveText>
        <Text style={styles.text}>{words.notBlocked}</Text>
        <TextButton label="Close" onPress={onClose} />
      </Stuck>
    );
  }
  const send = async () => {
    const checked = validateReportDetails(details);
    if (!reason || !checked.ok) return;
    const result = await run(() => onSend(reason, checked.value));
    if (!result?.ok) return;
    setSent(true);
    onSent?.();
  };
  return (
    <Stuck>
      <Text style={styles.question} accessibilityRole="header">{words.question}</Text>
      <Text style={styles.text}>{words.what}</Text>
      <Text style={styles.label}>What’s wrong?</Text>
      <View style={styles.reasons}>
        {REPORT_REASONS.map(({ id, label }) => (
          <Chip key={id} label={label} on={reason === id} onPress={() => setReason(id)} />
        ))}
      </View>
      <Text style={styles.label}>Anything else we should know? (optional)</Text>
      <PencilField
        accessibilityLabel="More about the problem, optional"
        multiline
        value={details}
        maxLength={LIMITS.reportDetails}
        onChangeText={setDetails}
        placeholder="Please don’t include private details"
        placeholderTextColor={colors.pencil}
        style={styles.input}
      />
      <ProblemLine error={problem} />
      <View style={styles.row}>
        <PencilButton label="Never mind" onPress={onClose} style={styles.button} />
        {reason ? (
          <InkButton label={busy ? 'Sending…' : 'Send report'} onPress={() => void send()} style={styles.button} />
        ) : (
          <PencilButton label="Choose a reason" onPress={() => {}} disabled style={styles.button} />
        )}
      </View>
    </Stuck>
  );
}

const styles = StyleSheet.create({
  question: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: page.pencil, marginTop: 4 },
  label: { fontFamily: font.inter.semibold, fontSize: 14.5, lineHeight: 20, color: colors.ink, marginTop: space.lg },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  input: { minHeight: 84, marginTop: space.sm, borderWidth: 1, borderColor: colors.faint, borderRadius: 3, padding: space.md, fontFamily: font.inter.regular, fontSize: 16, lineHeight: 22, color: colors.ink, textAlignVertical: 'top' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  button: { flexGrow: 1 },
});

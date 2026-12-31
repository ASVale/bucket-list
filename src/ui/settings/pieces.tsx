import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PencilTick } from '@/forms/plain/PencilTick';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';

import { scrapText } from '../listsettings/scraps';
import { useLarger } from '../shell/larger';
import { TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { BucketMark } from '../brand/BucketLoad';

export { Scrap as Card, scrapText } from '../listsettings/scraps';

/** Something on or off, ticked in pencil, with one line about what it means. */
export function Toggle({ label, line, on, disabled = false, onChange }: {
  label: string;
  line?: string;
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      aria-disabled={disabled}
      aria-checked={on}
      accessibilityLabel={line ? `${label}. ${line}` : label}
      disabled={disabled}
      onPress={() => {
        haptic.step();
        onChange(!on);
      }}
      style={({ pressed }) => [styles.toggle, { opacity: disabled ? 0.5 : pressed ? 0.6 : 1 }]}>
      <PencilTick seed={label.length} ticked={on} />
      <View style={[styles.words, styles.beside]}>
        <Text style={scrapText.strong}>{label}</Text>
        {line ? <Text style={scrapText.quiet}>{line}</Text> : null}
      </View>
    </Pressable>
  );
}

/** One of several, ringed in pencil, with the highlighter run over the choice. */
export function Choice({ label, line, on, busy = false, disabled = false, onPress }: {
  label: string;
  line: string;
  on: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-disabled={disabled}
      aria-checked={on}
      accessibilityLabel={`${label}. ${line}`}
      disabled={disabled}
      onPress={() => {
        haptic.step();
        onPress();
      }}
      style={({ pressed }) => [styles.choice, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={styles.ring}>
        <Sketch mark="ring" color={on ? colors.ink : colors.faint} strokeWidth={1.5} seed={label.length + 1} />
        {busy ? <BucketMark size={24} /> : on ? <View style={styles.dot} /> : null}
      </View>
      <View style={styles.words}>
        <View style={styles.name}>
          {on ? <Sketch mark="swipe" color={colors.highlighter} seed={label.length} style={styles.swipe} /> : null}
          <Text style={scrapText.strong}>{label}</Text>
        </View>
        <Text style={scrapText.quiet}>{line}</Text>
      </View>
    </Pressable>
  );
}

/** An underlined thing to do or place to go, and what it is for. */
export function Job({ label, line, destructive, last = false, onPress }: {
  label: string;
  line: string;
  destructive?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <View style={[styles.job, last && styles.last]}>
      <TextButton label={label} destructive={destructive} onPress={onPress} style={styles.jobLabel} />
      <Text style={[scrapText.quiet, styles.jobLine]}>{line}</Text>
    </View>
  );
}

/** A printed heading and what is written against it. */
export function Fact({ label, children, last = false }: { label: string; children: ReactNode; last?: boolean }) {
  const { k } = useLarger();
  return (
    <View style={[styles.fact, last && styles.last]} accessible>
      <Text style={[styles.factLabel, { width: 104 * k }]}>{label}</Text>
      {typeof children === 'string' ? <Text style={[scrapText.strong, styles.factText]}>{children}</Text> : children}
    </View>
  );
}

/** What came of the last thing done, read out when it appears. */
export function Outcome({ tone, children }: { tone: 'good' | 'problem'; children: string | null }) {
  return (
    <LiveView says={children}>
      {children ? <Text style={[scrapText[tone], styles.outcome]}>{children}</Text> : null}
    </LiveView>
  );
}

/** Something only the owner of the app can supply, left visibly empty. */
export function Blank({ children }: { children: string }) {
  return (
    <View style={styles.blank}>
      <Text style={styles.blankText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    gap: space.md,
    minHeight: minTouch,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  words: { flex: 1, minWidth: 0 },
  // A label on its own sits level with its tick.
  beside: { justifyContent: 'center', minHeight: 28 },
  choice: {
    flexDirection: 'row',
    gap: space.md,
    minHeight: minTouch,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  ring: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink },
  name: { alignSelf: 'flex-start' },
  swipe: { left: -5, right: -6 },
  job: { paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  jobLabel: { minWidth: minTouch },
  jobLine: { marginTop: -6 },
  last: { borderBottomWidth: 0, paddingBottom: 0 },
  fact: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  factLabel: { fontFamily: font.mono.medium, fontSize: 12.5, lineHeight: 20, color: '#5F5A50' },
  factText: { flexShrink: 1 },
  outcome: { marginTop: space.md },
  blank: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#A98200',
    backgroundColor: '#FFF6C2',
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
  blankText: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 19, color: '#574400' },
});

import type { ReactNode, Ref } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, type ScrollViewInstance, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInRight, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font } from '@/theme/fonts';

import { useLayout, type Layout } from '../layout';
import { colors, space, type } from '../tokens';
import { LiveView } from '../a11y/Live';
import { grown, PLAIN } from '../a11y/textScale';

/** The unused lines at the foot of the card. */
const BLANK = Array.from({ length: 24 }, (_, index) => index);

/** How wide the page is when the lists are beside it. */
export const pageWidth = ({ width }: Pick<Layout, 'width'>) => Math.min(580, Math.round(width * 0.54));

/** Space either side of the writing. */
export function usePagePad(): number {
  const { size, width, gutter } = useLayout();
  if (size === 'regular') return width >= 1000 ? 56 : 36;
  return size === 'medium' ? (width - 520) / 2 : gutter;
}

/**
 * One question, on an index card: the asking on the top line, a red rule, the
 * answer underneath, and what to do next at the foot.
 */
export function StepPage({
  heading,
  lead,
  children,
  footer,
  scroller,
}: {
  heading: string;
  lead?: string;
  children: ReactNode;
  footer?: ReactNode;
  scroller?: Ref<ScrollViewInstance>;
}) {
  const insets = useSafeAreaInsets();
  const { size, height } = useLayout();
  const pad = usePagePad();
  const wide = size === 'regular';
  // With very large words on a phone there is no room to keep the foot in view and still
  // see the question, so it follows the answer and is scrolled to.
  const large = grown(useWindowDimensions().fontScale, PLAIN) > 1.6;
  const inline = wide || (large && height < 700);
  // Beside the lists the foot follows the answer, so a tall screen is not a
  // question at the top and a button half a metre below it.
  const foot = footer ? (
    <View
      style={
        inline
          ? { paddingHorizontal: pad, paddingTop: space.xl }
          : [styles.foot, { paddingHorizontal: pad, paddingBottom: Math.max(insets.bottom, space.md) }]
      }>
      {footer}
    </View>
  ) : null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <ScrollView
        ref={scroller}
        style={styles.page}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: wide ? insets.top + Math.max(56, height * 0.11) : space.xl,
          paddingBottom: wide ? insets.bottom : 0,
        }}>
        <Animated.View
          // On a phone the page itself slides in; the web has no such thing.
          entering={Platform.OS === 'web' ? FadeInRight.duration(260).reduceMotion(ReduceMotion.System) : undefined}>
          <Text
            style={[styles.heading, wide && styles.wideHeading, { marginHorizontal: pad }]}
            accessibilityRole="header">
            {heading}
          </Text>
          <View style={styles.rule} />
          {lead ? <Text style={[styles.lead, { marginHorizontal: pad }]}>{lead}</Text> : null}
          <View style={{ paddingHorizontal: pad, paddingTop: space.lg }}>{children}</View>
          {inline ? foot : null}
        </Animated.View>
        <View style={styles.blank} aria-hidden>
          {BLANK.map((line) => (
            <View key={line} style={styles.blankLine} />
          ))}
        </View>
      </ScrollView>
      {inline ? null : foot}
    </KeyboardAvoidingView>
  );
}

/** A line about something that went wrong, with a mark in the margin. */
export function Problem({ children }: { children: ReactNode }) {
  return (
    <LiveView how="assertive" style={styles.problem} role="alert">
      <Text aria-hidden style={styles.bang}>
        !
      </Text>
      <Text style={styles.problemText}>{children}</Text>
    </LiveView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.card },
  heading: { fontFamily: font.inter.bold, fontSize: type.title, lineHeight: 33, letterSpacing: -0.9, color: colors.ink },
  wideHeading: { fontSize: 38, lineHeight: 43, letterSpacing: -1.5 },
  rule: { height: 1.5, backgroundColor: colors.margin, marginTop: space.md },
  lead: {
    fontFamily: font.inter.regular,
    fontSize: type.body,
    lineHeight: 23,
    color: '#5E594F',
    marginTop: space.md,
    maxWidth: 480,
  },
  blank: { flexGrow: 1, flexBasis: 0, minHeight: space.xxl, marginTop: space.xl, overflow: 'hidden' },
  blankLine: { height: 32, borderBottomWidth: 1, borderBottomColor: '#EDE8DB' },
  foot: { paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.rule, backgroundColor: colors.card },
  problem: { flexDirection: 'row', gap: 10, paddingVertical: space.xs },
  bang: { fontFamily: font.caveat.bold, fontSize: 28, lineHeight: 26, color: colors.margin },
  problemText: { flex: 1, fontFamily: font.inter.medium, fontSize: 14.5, lineHeight: 21, color: '#A61F26' },
});

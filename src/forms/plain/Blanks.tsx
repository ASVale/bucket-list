import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { TextButton } from '@/ui/sketch/buttons';
import { Sketch } from '@/ui/sketch/Sketch';
import { colors, space, type } from '@/ui/tokens';

import { MAX_FONT_SCALE, type PageMetrics } from './metrics';
import { PencilTick } from './PencilTick';

/** Empty ruled lines, so a short list still looks like a page. */
export function RuledLines({ count, height }: { count: number; height: number }) {
  return (
    <View aria-hidden pointerEvents="none">
      {Array.from({ length: Math.max(0, count) }, (_, index) => (
        <View key={index} style={[styles.rule, { height }]} />
      ))}
    </View>
  );
}

/** The very first line of an empty list: tap it and start typing. */
export function FirstLine({
  metrics,
  noun,
  onPress,
}: {
  metrics: PageMetrics;
  noun: string;
  onPress: () => void;
}) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Write the first ${noun}`}
        onPress={() => {
          haptic.tap();
          onPress();
        }}
        style={[styles.rule, styles.line, { minHeight: metrics.rowHeight }]}>
        <View style={[styles.box, { width: metrics.margin }]}>
          <PencilTick seed={3} ticked={false} fading />
        </View>
        <View style={styles.firstWords}>
          <Sketch mark="swipe" color={colors.highlighter} seed={5} style={styles.swipe} />
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.first}>
            Write the first one…
          </Text>
        </View>
      </Pressable>
      <PageNote metrics={metrics} text={`One ${noun} to a line. Return starts the next.`} />
    </>
  );
}

/** A line of the page that says something about the list, not on it. */
export function PageNote({
  metrics,
  title,
  text,
  action,
  onAction,
  onLayout,
}: {
  metrics: PageMetrics;
  title?: string;
  text?: string;
  action?: string;
  onAction?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  return (
    <View
      onLayout={onLayout}
      style={[
        styles.rule,
        styles.note,
        { minHeight: metrics.rowHeight, paddingLeft: metrics.margin + space.md },
      ]}>
      {title ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.noteTitle}>
          {title}
        </Text>
      ) : null}
      {text ? (
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.noteText}>
          {text}
        </Text>
      ) : null}
      {action && onAction ? <TextButton label={action} onPress={onAction} /> : null}
    </View>
  );
}

/** A ruled heading over one part of the list. */
export function PartHeading({
  metrics,
  title,
  count,
  action,
  onAction,
  onLayout,
}: {
  metrics: PageMetrics;
  title: string;
  count: number;
  action?: string;
  onAction?: () => void;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  return (
    <View
      onLayout={onLayout}
      style={[
        styles.doneHeading,
        { minHeight: PART_HEADING, paddingLeft: metrics.margin + space.md },
        metrics.large && styles.doneLarge,
      ]}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        numberOfLines={metrics.large ? undefined : 1}
        style={styles.doneTitle}>
        {title}
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={styles.doneCount}>
        {count}
      </Text>
      {action && onAction ? (
        <TextButton label={action} onPress={onAction} style={styles.doneAction} />
      ) : null}
    </View>
  );
}

/** How tall a heading is, unless bigger words make it taller. */
export const PART_HEADING = 60;

const styles = StyleSheet.create({
  rule: { borderBottomWidth: 1, borderBottomColor: colors.rule },
  line: { flexDirection: 'row', alignItems: 'center' },
  box: { alignItems: 'center' },
  firstWords: { flexShrink: 1, marginLeft: space.md, marginRight: space.md },
  first: { fontFamily: font.inter.semibold, fontSize: type.heading, color: colors.ink },
  swipe: { left: -8, right: -10, top: -1, bottom: -1 },
  note: { justifyContent: 'center', paddingRight: space.lg, paddingVertical: space.sm },
  noteTitle: { fontFamily: font.inter.semibold, fontSize: type.body, lineHeight: 21, color: colors.ink },
  noteText: { fontFamily: font.inter.regular, fontSize: type.label, lineHeight: 18, color: colors.pencil },
  doneHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingBottom: space.sm,
    borderBottomWidth: 2,
    borderBottomColor: colors.pencil,
  },
  doneLarge: { flexWrap: 'wrap', paddingTop: space.md, paddingRight: space.lg },
  doneAction: { marginLeft: 'auto', marginRight: space.lg, marginBottom: -space.sm },
  doneTitle: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: type.heading, color: colors.ink },
  doneCount: { fontFamily: font.mono.medium, fontSize: type.label, lineHeight: 22, color: colors.pencil },
});

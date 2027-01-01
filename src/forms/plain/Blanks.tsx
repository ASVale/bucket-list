import { useEffect, useState, type ComponentRef, type RefObject } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type TextInput } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { InkButton, TextButton } from '@/ui/sketch/buttons';
import { PencilField } from '@/ui/sketch/PencilField';
import { Sketch } from '@/ui/sketch/Sketch';
import { colors, minTouch, space, type } from '@/ui/tokens';

import { MAX_FONT_SCALE, type PageMetrics } from './metrics';
import { PencilTick } from './PencilTick';

const FIRST = 'Write the first one…';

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

/**
 * The line of the page you write on: the first of an empty list, and then the one
 * under whatever was just written, for as long as somebody is writing. It must keep
 * its place in the tree as the list grows, or the cursor would be lost.
 */
export function FirstLine({
  field,
  metrics,
  noun,
  empty,
  onAdd,
  onWriting,
}: {
  field: RefObject<ComponentRef<typeof TextInput> | null>;
  metrics: PageMetrics;
  noun: string;
  /** Nothing is on the list yet. */
  empty: boolean;
  onAdd: (title: string) => void;
  /** Whether the cursor is in it, or words are. */
  onWriting: (writing: boolean) => void;
}) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const writing = focused || text.length > 0;
  useEffect(() => onWriting(writing), [writing, onWriting]);

  const add = () => {
    const title = text.trim();
    if (!title) return;
    haptic.tap();
    onAdd(title);
    setText('');
    field.current?.focus();
  };

  return (
    <>
      <View style={[styles.rule, styles.line, { height: metrics.rowHeight }]}>
        <View style={[styles.box, { width: metrics.margin }]}>
          <PencilTick seed={3} ticked={false} fading />
        </View>
        <View style={styles.firstWords}>
          {empty && !writing ? (
            // As wide as the words in the field, which lie over it.
            <View aria-hidden pointerEvents="none" style={styles.under}>
              <View>
                <Sketch mark="swipe" color={colors.highlighter} seed={5} style={styles.swipe} />
                <Text maxFontSizeMultiplier={MAX_FONT_SCALE} numberOfLines={1} style={[styles.first, styles.unseen]}>
                  {FIRST}
                </Text>
              </View>
            </View>
          ) : null}
          <PencilField
            ref={field}
            value={text}
            onChangeText={setText}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onSubmitEditing={add}
            // The keyboard stays up, so the next line can follow straight on.
            submitBehavior="submit"
            // The web knows only the older name for it.
            blurOnSubmit={false}
            returnKeyType="next"
            placeholder={empty ? FIRST : 'The next one…'}
            placeholderTextColor={empty && !focused ? colors.ink : colors.pencil}
            accessibilityLabel={empty ? `Write the first ${noun}` : `Write another ${noun}`}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[styles.field, styles.first]}
          />
        </View>
        {text.trim() ? (
          <View
            // Taking the press here keeps the field focused on web, where a
            // press elsewhere would blur it before the tap is counted.
            onStartShouldSetResponder={() => true}>
            <InkButton label="Add" accessibilityLabel="Add this line" onPress={add} style={styles.add} />
          </View>
        ) : null}
      </View>
      {empty ? <PageNote metrics={metrics} text={`One ${noun} to a line. Return starts the next.`} /> : null}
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
  firstWords: { flex: 1, minWidth: 0, justifyContent: 'center', marginLeft: space.md, marginRight: space.md },
  under: { ...StyleSheet.absoluteFill, flexDirection: 'row', alignItems: 'center' },
  unseen: { opacity: 0 },
  field: { minHeight: 48, padding: 0 },
  add: { minHeight: minTouch, paddingVertical: space.sm, paddingHorizontal: space.md, marginRight: space.md },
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

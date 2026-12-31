import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { FormId } from '@/core';
import { font } from '@/theme/fonts';
import { DeskPaper } from '@/ui/launcher/DeskPaper';
import { useLayout } from '@/ui/layout';

import { PencilButton } from '../sketch/buttons';
import { colors, space, type } from '../tokens';
import { orderStyles } from './info';
import type { ListLook } from './previewData';
import { StyleCatalogue, type SuggestedStyle } from './StyleCatalogue';
import { StylePreview } from './StylePreview';
import { useStyleGate } from './useStyleGate';
import { useModal } from '../a11y/useModal';

export interface StylePickerProps {
  look: ListLook;
  sampleId?: string;
  current: FormId;
  suggested?: SuggestedStyle | null;
  onUse: (formId: FormId) => void;
  onClose: () => void;
}

/**
 * Choose how a list looks: a whole screen. On a phone the catalogue comes
 * first and a preview covers it; with room for both, they sit side by side.
 */
export function StylePicker({ look, sampleId, current, suggested, onUse, onClose }: StylePickerProps) {
  const insets = useSafeAreaInsets();
  const { size, width, gutter } = useLayout();
  const beside = size === 'regular';
  const [open, setOpen] = useState<FormId | null>(null);
  const gate = useStyleGate(onUse);
  const ids = orderStyles(suggested?.formId ?? null, null);
  const leftWidth = beside ? Math.min(440, Math.round(width * 0.42)) : Math.min(width, 560);
  // Out of one style and back to the drawer of them, before out altogether.
  const modal = useModal(() => (!beside && open ? setOpen(null) : onClose()));
  const showing = open ?? (beside ? current : null);

  const preview = showing ? (
    <StylePreview
      look={look}
      sampleId={sampleId}
      formId={showing}
      current={current}
      ids={ids}
      onLeaf={setOpen}
      onUse={gate.use}
      onBack={beside ? undefined : () => setOpen(null)}
    />
  ) : null;

  return (
    <View {...modal} aria-label="Choose a style" style={styles.screen}>
      <DeskPaper />
      {gate.slip}
      <View style={[styles.spread, { paddingTop: insets.top }]}>
        <View style={{ width: leftWidth }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + space.xxxl }}>
            <View style={styles.head}>
              <Text style={styles.title} accessibilityRole="header">
                Choose a style
              </Text>
              <PencilButton label="Close" accessibilityLabel="Close without changing the style" onPress={onClose} style={styles.close} />
            </View>
            <Text style={styles.under}>
              Tap one to see {look.items.length > 0 ? 'your own list' : 'a list'} in it. You can change your mind
              whenever you like.
            </Text>
            <StyleCatalogue
              look={look}
              sampleId={sampleId}
              current={current}
              suggested={suggested}
              open={beside ? showing : null}
              onOpen={setOpen}
              width={leftWidth - gutter * 2}
            />
          </ScrollView>
        </View>
        {beside ? (
          <View style={[styles.beside, { padding: gutter, paddingBottom: insets.bottom + gutter }]}>{preview}</View>
        ) : null}
      </View>
      {!beside && preview ? (
        <View
          style={[
            styles.cover,
            { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg, paddingHorizontal: gutter },
          ]}>
          <DeskPaper />
          {preview}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper },
  spread: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  beside: { flex: 1, borderLeftWidth: 1, borderLeftColor: colors.rule },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.lg },
  title: {
    flexShrink: 1,
    fontFamily: font.inter.bold,
    fontSize: type.title,
    letterSpacing: -0.8,
    color: colors.ink,
  },
  close: { minHeight: 44, paddingVertical: space.sm },
  under: {
    fontFamily: font.inter.regular,
    fontSize: 15,
    lineHeight: 21,
    color: colors.pencil,
    marginTop: space.sm,
  },
});

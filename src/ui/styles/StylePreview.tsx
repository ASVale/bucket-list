import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle, useWindowDimensions } from 'react-native';

import type { FormId } from '@/core';
import { catalogue } from '@/forms/catalogue';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { InkButton, PencilButton } from '../sketch/buttons';
import { colors, minTouch, space } from '../tokens';
import { styleInfo } from './info';
import { LiveForm } from './LiveForm';
import { lookIn, type ListLook } from './previewData';
import { LiveText } from '../a11y/Live';
import { grown, PLAIN } from '../a11y/textScale';

/** The live form, sized to whatever room it is given. */
export function FittedForm({
  look,
  formId,
  sampleId,
  style,
}: {
  look: ListLook;
  formId: FormId;
  sampleId?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const [room, setRoom] = useState<{ width: number; height: number } | null>(null);
  const worn = useMemo(() => lookIn(look, formId, sampleId), [look, formId, sampleId]);
  return (
    <View
      style={[styles.room, style]}
      onLayout={({ nativeEvent: { layout } }) =>
        setRoom((old) =>
          old && Math.abs(old.width - layout.width) < 1 && Math.abs(old.height - layout.height) < 1
            ? old
            : { width: layout.width, height: layout.height },
        )
      }>
      {room ? <LiveForm look={worn} formId={formId} maxWidth={room.width} maxHeight={room.height} /> : null}
    </View>
  );
}

export interface StylePreviewProps {
  look: ListLook;
  sampleId?: string;
  formId: FormId;
  current: FormId;
  /** The order to leaf through with the arrows. */
  ids: readonly FormId[];
  onLeaf: (formId: FormId) => void;
  onUse: (formId: FormId) => void;
  useLabel?: string;
  /** Shown on phones, where the preview covers the catalogue. */
  onBack?: () => void;
}

/** Your list, wearing a style, before you choose it. */
export function StylePreview(props: StylePreviewProps) {
  const { look, sampleId, formId, current, ids, onLeaf, onUse, useLabel = 'Use this style', onBack } = props;
  const { name } = catalogue[formId];
  const at = ids.indexOf(formId);
  const leaf = (by: number) => onLeaf(ids[(at + by + ids.length) % ids.length]);
  const inUse = current === formId;
  // A long name takes a second line once the words are larger.
  const lines = Math.ceil(grown(useWindowDimensions().fontScale, PLAIN));

  return (
    <View style={styles.preview}>
      <FittedForm look={look} formId={formId} sampleId={sampleId} />
      <View style={styles.caption}>
        <View style={styles.nameRow}>
          <Arrow label="Style before" onPress={() => leaf(-1)} side="left" />
          <LiveText arrives={false} style={styles.name} accessibilityRole="header" numberOfLines={lines}>
            {name}
          </LiveText>
          <Arrow label="Style after" onPress={() => leaf(1)} side="right" />
        </View>
        <Text style={styles.becomes}>{styleInfo(formId).becomes}</Text>
        {look.items.length === 0 ? (
          <Text style={styles.examples}>Shown with examples until you add your own.</Text>
        ) : null}
        <View style={styles.actions}>
          {onBack ? <PencilButton label="All styles" onPress={onBack} style={styles.back} /> : null}
          {inUse ? (
            <PencilButton label="In use now" disabled onPress={() => {}} style={styles.use} />
          ) : (
            <InkButton
              label={useLabel}
              accessibilityLabel={`${useLabel}: ${name}`}
              onPress={() => {
                haptic.thud();
                onUse(formId);
              }}
              style={styles.use}
            />
          )}
        </View>
      </View>
    </View>
  );
}

function Arrow({ label, side, onPress }: { label: string; side: 'left' | 'right'; onPress: () => void }) {
  const Icon = side === 'left' ? IconChevronLeft : IconChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.step();
        onPress();
      }}
      style={({ pressed }) => [styles.arrow, { opacity: pressed ? 0.4 : 1 }]}>
      <Icon size={26} strokeWidth={1.8} color={colors.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  preview: { flex: 1, gap: space.md },
  caption: { alignItems: 'center', width: '100%', maxWidth: 460, alignSelf: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  name: {
    flex: 1,
    textAlign: 'center',
    fontFamily: font.inter.bold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: colors.ink,
  },
  arrow: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  becomes: {
    fontFamily: font.inter.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.pencil,
    textAlign: 'center',
    paddingHorizontal: space.md,
  },
  examples: { fontFamily: font.caveat.bold, fontSize: 18, lineHeight: 24, color: colors.tickGreen },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md, alignSelf: 'stretch' },
  back: { flexGrow: 1 },
  use: { flexGrow: 2 },
});

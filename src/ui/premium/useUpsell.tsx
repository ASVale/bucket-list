import { useRouter, type Href } from 'expo-router';
import { useState, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { can, type Capability } from '@/core/entitlements';
import { useEntitlements } from '@/state/entitlements';
import { font } from '@/theme/fonts';

import { InkButton, PencilButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { MEMBERSHIP, UPSELL } from './copy';
import { Trends, YearBook } from './drawings';
import { PaperSlip, SlipText } from './PaperSlip';
import { Specimen, type SpecimenId } from './specimens';

export interface UpsellDetail {
  /** Say exactly what was reached for: "Brown-paper parcels". */
  title?: string;
  line?: string;
  /** Show this style on the slip. */
  specimen?: SpecimenId;
}

/**
 * Ask before using something in the set. `check` returns true when the person
 * already has it (or it is free); otherwise it returns false and shows a slip
 * about that one thing. Render `slip` anywhere in the same screen.
 */
export function useUpsell(): {
  check: (capability: Capability, detail?: UpsellDetail) => boolean;
  slip: ReactElement | null;
} {
  const router = useRouter();
  const [asked, setAsked] = useState<{ capability: Capability; detail: UpsellDetail } | null>(null);
  const words = asked && UPSELL[asked.capability];
  const close = () => setAsked(null);

  const check = (capability: Capability, detail: UpsellDetail = {}) => {
    if (can(useEntitlements.getState().entitlements, capability)) return true;
    setAsked({ capability, detail });
    return false;
  };

  const slip =
    asked && words ? (
      <PaperSlip
        visible
        onClose={close}
        title={asked.detail.title ?? words.title}
        picture={pictureFor(asked.capability, asked.detail.specimen)}>
        <SlipText>{asked.detail.line ?? words.line}</SlipText>
        <Text style={styles.part}>Part of {MEMBERSHIP}, our membership.</Text>
        <View style={styles.row}>
          <PencilButton label="Not now" onPress={close} style={styles.button} />
          <InkButton
            label="See membership"
            onPress={() => {
              close();
              router.push('/premium' as Href);
            }}
            style={styles.button}
          />
        </View>
      </PaperSlip>
    ) : null;

  return { check, slip };
}

function pictureFor(capability: Capability, specimen?: SpecimenId) {
  if (specimen) return <Specimen id={specimen} width={150} />;
  if (capability === 'styles.all') return <Specimen id="video-tapes" width={150} />;
  if (capability === 'year.book' || capability === 'export.pdf') return <YearBook width={230} />;
  if (capability === 'stats.trends') return <Trends width={240} />;
  return undefined;
}

const styles = StyleSheet.create({
  part: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 22, color: colors.ink, marginTop: space.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xl },
  button: { flexGrow: 1 },
});

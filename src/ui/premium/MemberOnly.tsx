import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Capability } from '@/core/entitlements';
import { haptic } from '@/forms/shared/haptics';
import { useCan } from '@/state/entitlements';
import { font } from '@/theme/fonts';

import { colors, minTouch } from '../tokens';
import { MEMBERSHIP } from './copy';
import { useUpsell, type UpsellDetail } from './useUpsell';

export interface MemberOnlyProps {
  capability: Capability;
  /** What is behind it, for the slip and for screen readers. */
  name: string;
  detail?: Omit<UpsellDetail, 'title'>;
  /** True when someone else's membership already covers this (a shared list). */
  covered?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Shows its children to everyone. For someone without the capability they are
 * a picture with a paper tab on the corner, and tapping opens the slip. A free
 * capability is never locked, whoever is looking.
 */
export function MemberOnly({ capability, name, detail, covered = false, children, style }: MemberOnlyProps) {
  const allowed = useCan(capability);
  const upsell = useUpsell();
  if (allowed || covered) return <View style={style}>{children}</View>;
  return (
    <View style={[styles.locked, style]}>
      <View
        style={styles.still}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden>
        {children}
      </View>
      <Pressable
        style={StyleSheet.absoluteFill}
        accessibilityRole="button"
        accessibilityLabel={`${name}. Part of ${MEMBERSHIP} membership. Find out more`}
        onPress={() => {
          haptic.tap();
          upsell.check(capability, { ...detail, title: name });
        }}>
        <View style={styles.tab}>
          <Text style={styles.tabText}>In {MEMBERSHIP}</Text>
        </View>
      </Pressable>
      {upsell.slip}
    </View>
  );
}

const styles = StyleSheet.create({
  locked: { minHeight: minTouch },
  still: { pointerEvents: 'none' },
  tab: {
    position: 'absolute',
    right: -3,
    top: 8,
    backgroundColor: colors.highlighter,
    paddingHorizontal: 9,
    paddingVertical: 4,
    transform: [{ rotate: '1.5deg' }],
    boxShadow: '1px 2px 3px rgba(60,48,24,0.28)',
  },
  tabText: { fontFamily: font.inter.semibold, fontSize: 12, color: colors.ink },
});

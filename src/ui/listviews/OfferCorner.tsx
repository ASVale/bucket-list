import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfferSlip } from '../sheets/OfferSlip';
import type { OfferPlace } from '../sheets/reminderOffer';
import { useWordSize } from '../sketch/useWordSize';

/** The reminder offer laid over the foot of a screen, clear of what is there. */
export function OfferCorner({ place, above = 76 }: { place: OfferPlace; above?: number }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { large } = useWordSize();
  const slip = <OfferSlip place={place} />;
  return (
    <View style={[styles.foot, { bottom: insets.bottom + above }]} pointerEvents="box-none">
      <View style={styles.slip}>
        {large ? (
          <ScrollView style={[styles.long, { maxHeight: height - insets.top - insets.bottom - above - 24 }]} bounces={false}>
            {slip}
          </ScrollView>
        ) : (
          slip
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 20 },
  long: { flexGrow: 0 },
  slip: { width: '100%', maxWidth: 460 },
});

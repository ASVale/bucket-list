import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { TextButton } from '@/ui/sketch/buttons';
import { colors, space } from '@/ui/tokens';

import type { Ad } from './types';

interface Props {
  ad: Ad;
  onHide: () => void;
  onReport?: () => void;
}

/** A small ad clipped from the back page of a paper: boxed, black and white, still. */
export function ClassifiedAd({ ad, onHide, onReport }: Props) {
  const router = useRouter();
  const [explained, setExplained] = useState(false);
  return (
    <View style={styles.clipping}>
      <View style={styles.box}>
        <View style={styles.head}>
          <Text style={styles.ad}>Ad</Text>
          <Text style={styles.from}>from {ad.from}</Text>
        </View>
        <Text style={styles.headline}>{ad.headline}</Text>
        <Text style={styles.body}>{ad.body}</Text>
        <View style={styles.row}>
          <TextButton label={ad.action} onPress={() => router.push(ad.href as Href)} />
          <TextButton
            label={explained ? 'Fold away' : 'Why this ad?'}
            onPress={() => setExplained(!explained)}
          />
        </View>
        {explained ? (
          <View style={styles.why}>
            <Text style={styles.whyText}>{ad.why}</Text>
            <View style={styles.row}>
              <TextButton label="Hide it" accessibilityLabel="Hide this ad" onPress={onHide} />
              {onReport ? (
                <TextButton label="Report it" accessibilityLabel="Report this ad" onPress={onReport} />
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clipping: {
    backgroundColor: '#ECEAE4',
    padding: 7,
    marginVertical: space.xl,
    transform: [{ rotate: '-0.6deg' }],
    boxShadow: '1px 3px 6px rgba(60,48,24,0.18)',
  },
  box: { borderWidth: 1.5, borderColor: colors.ink, padding: space.md, paddingBottom: space.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  ad: {
    fontFamily: font.inter.bold,
    fontSize: 12,
    color: colors.card,
    backgroundColor: colors.ink,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  from: { fontFamily: font.inter.medium, fontSize: 13, color: '#5C584F' },
  headline: {
    fontFamily: font.barlow.bold,
    fontSize: 25,
    lineHeight: 28,
    color: colors.ink,
    marginTop: space.sm,
  },
  body: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.ink, marginTop: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  why: { borderTopWidth: 1, borderTopColor: colors.ink, paddingTop: space.sm },
  whyText: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 19, color: colors.ink },
});

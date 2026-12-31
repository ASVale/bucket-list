import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pluralOf, type Collection, type ItemId, type ItemView, type Tally } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { InkButton } from '../sketch/buttons';
import { colors } from '../tokens';
import { ItemObject } from './objects/ItemObject';
import { type Chosen } from './chosen';
import { numberWord } from './words';
import { Lined } from '../Lined';

const TOSSED = [
  { left: 8, top: 34, transform: [{ rotate: '-21deg' }] },
  { left: 186, top: 22, transform: [{ rotate: '17deg' }] },
  { left: 92, top: 0, transform: [{ rotate: '6deg' }] },
  { left: 40, top: 104, transform: [{ rotate: '11deg' }] },
  { left: 152, top: 112, transform: [{ rotate: '-13deg' }] },
];

/** Nothing in common: what came nearest, and another go. */
export function NoMatch({ collection, hand, misses, choosers, onChoose, onDealAgain, width }: {
  collection: Collection;
  hand: ItemView[];
  misses: Tally[];
  choosers: number;
  onChoose: (chosen: Chosen, seen: ItemId[]) => void;
  onDealAgain: () => void;
  width: number;
}) {
  const big = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { size } = useLayout();
  const regular = size === 'regular';
  const { noun } = collection.wording;
  const across = Math.min(width - 48, 480);
  const thumb = { width: 128, height: 128 };
  const yes = misses[0]?.yes ?? 0;
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[styles.scroll, (regular || misses.length === 0) && styles.centred, { paddingBottom: insets.bottom + 80 }]}>
      <View style={styles.headWords}>
        <Text style={[styles.title, regular && styles.titleLarge]} accessibilityRole="header" maxFontSizeMultiplier={PLAIN}>
          Not a thing in common
        </Text>
        <Text style={styles.lead} maxFontSizeMultiplier={PLAIN}>
          {misses.length === 0
            ? `Nobody fancied any of those ${numberWord(hand.length)}. Fair enough: it was a poor hand.`
            : `${misses.length === 1 ? 'This came' : 'These came'} closest, with a yes from ${numberWord(yes)} of you${choosers > 2 ? ` out of ${numberWord(choosers)}` : ''}.`}
        </Text>
      </View>
      {misses.length === 0 ? (
        // The hand as it was left: pushed away.
        <View style={styles.tossed} aria-hidden>
          {hand.slice(0, 5).map((item, index) => (
            <View key={item.id} style={[styles.toss, TOSSED[index]]}>
              <ItemObject collection={collection} item={item} room={thumb} />
            </View>
          ))}
        </View>
      ) : null}
      {misses.map(({ itemId, loves }, index) => {
        const item = hand.find(({ id }) => id === itemId)!;
        return (
          <Animated.View key={itemId} entering={reduced ? undefined : FadeInDown.delay(150 + index * 110).duration(240)}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${item.title}. Go with this one anyway`}
              onPress={() => {
                haptic.thud();
                onChoose({ item, yes, loves }, []);
              }}
              style={({ pressed }) => [
                styles.miss,
                big && styles.missTall,
                { width: across, transform: [{ rotate: `${[-0.6, 0.5, -0.3][index]}deg` }, { translateY: pressed ? 2 : 0 }] },
              ]}>
              <ItemObject collection={collection} item={item} room={thumb} />
              <View style={big ? styles.missUnder : styles.missWords}>
                <Lined style={styles.missTitle} numberOfLines={3} maxFontSizeMultiplier={PLAIN}>
                  {item.title}
                </Lined>
                <Text style={styles.missText} maxFontSizeMultiplier={PLAIN}>
                  {loves > 0 ? 'Somebody gave it their star' : `Talk ${choosers > 2 ? 'the rest' : 'the other one'} round?`}
                </Text>
              </View>
            </Pressable>
          </Animated.View>
        );
      })}
      <Animated.View entering={reduced ? undefined : FadeIn.delay(300)} style={styles.again}>
        <InkButton label="Deal again" accessibilityLabel={`Deal another hand of ${pluralOf(noun)}`} onPress={onDealAgain} style={styles.wide} />
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tossed: { width: 320, height: 236 },
  toss: { position: 'absolute' },
  headWords: { alignItems: 'center', gap: 4, paddingHorizontal: 24 },
  title: { fontFamily: font.inter.bold, fontSize: 30, lineHeight: 37, letterSpacing: -1, color: colors.ink, textAlign: 'center' },
  titleLarge: { fontSize: 44, lineHeight: 52, letterSpacing: -1.8 },
  lead: { maxWidth: 420, fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: '#3D3A33', textAlign: 'center' },
  scroll: { alignItems: 'center', paddingTop: 4, gap: 22 },
  centred: { flexGrow: 1, justifyContent: 'center' },
  wide: { alignSelf: 'stretch', minWidth: 260 },
  miss: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    padding: 14,
    paddingBottom: 18,
    backgroundColor: '#FFFDF8',
    borderRadius: 3,
    boxShadow: '2px 6px 12px rgba(50,38,16,0.22)',
  },
  missWords: { flex: 1, gap: 3 },
  // For much bigger words the thing goes above its name, which then has the whole slip.
  missTall: { flexDirection: 'column' },
  missUnder: { alignSelf: 'stretch', gap: 3 },
  missTitle: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.3, color: colors.ink },
  missText: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 19, color: '#57524A' },
  again: { marginTop: 4 },
});

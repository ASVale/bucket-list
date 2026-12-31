import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { countOf, hasRecipe, isHeading, type CollectionId, type ItemView } from '@/core';
import { Grain } from '@/forms/shared/Grain';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Entry } from '../sheets/Sheet';
import { duration } from '../sheets/words';
import { kitchen } from './paint';
import { paths } from './Room';

/** On a dish's card: its recipe, clipped to it, or a blank one asking to be written. */
export function RecipeEntry({ listId, item }: { listId: CollectionId; item: ItemView }) {
  const router = useRouter();
  const recipe = item.details?.kind === 'recipe' ? item.details : undefined;
  const written = hasRecipe(item);
  const minutes = (recipe?.prepMinutes ?? 0) + (recipe?.cookMinutes ?? 0);
  const things = recipe?.ingredients.filter((one) => !isHeading(one)).length ?? 0;
  const about = written && recipe
    ? [things && countOf(things, 'ingredient'), recipe.method.length && countOf(recipe.method.length, 'step'), minutes && duration(minutes)].filter(Boolean).join(', ')
    : 'What goes in, and how it’s made';
  return (
    <Entry>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${written ? 'See the recipe' : 'Write the recipe down'}. ${about}`}
        onPress={() => {
          haptic.tap();
          // Back to the recipe if the card was opened from it; otherwise in the card's place.
          router.dismissTo(paths(listId, item.id).recipe as never);
        }}
        style={({ pressed }) => [styles.card, pressed && { transform: [{ rotate: '0deg' }] }]}>
        <Grain opacity={0.13} frequency={0.85} seed={11} blendMode="srcOver" />
        <View style={styles.head}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.title}>{written ? 'See the recipe' : 'Write the recipe down'}</Text>
          <IconChevronRight size={22} color={kitchen.ink} />
        </View>
        <Text style={styles.about}>{about}</Text>
        <View style={styles.rule} />
        <View style={styles.rule} />
      </Pressable>
    </Entry>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: kitchen.card, paddingBottom: 9, borderRadius: 3, overflow: 'hidden', transform: [{ rotate: '-0.8deg' }], marginVertical: 4,
    boxShadow: '1px 4px 10px rgba(60,48,24,0.24), 0px 0px 1px rgba(60,48,24,0.5)',
  },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingLeft: 13, paddingRight: 10, borderBottomWidth: 1.6, borderBottomColor: kitchen.redLine },
  title: { flex: 1, fontFamily: font.caveat.bold, fontSize: 28, lineHeight: 34, color: kitchen.ink, paddingHorizontal: 3 },
  about: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: kitchen.soft, paddingHorizontal: 16, paddingTop: 7, paddingBottom: 6 },
  rule: { height: 1, marginBottom: 9, backgroundColor: kitchen.ruling },
});

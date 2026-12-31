import { Pressable, StyleSheet, Text, View } from 'react-native';

import { catalogue } from '@/forms/catalogue';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { useLarger } from '../shell/larger';
import { openOnList } from '../shell/openOnList';
import { colors, space } from '../tokens';
import type { ItemHit } from './search';

/** Things found on your lists, written out on a ruled card. */
export function SearchHits({ hits, more }: { hits: readonly ItemHit[]; more: number }) {
  const { lines } = useLarger();
  if (hits.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text style={styles.head} accessibilityRole="header">
        On your lists
      </Text>
      <View style={styles.red} />
      {hits.map(({ collection, item, done }) => {
        const state = done ? collection.wording.done : collection.wording.todo;
        return (
          <Pressable
            key={`${collection.id}/${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, on ${collection.title}, ${state}`}
            onPress={() => {
              haptic.tap();
              openOnList(collection.id, item.id);
            }}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.paper }]}>
            <View style={[styles.pip, { backgroundColor: catalogue[collection.formId]?.backdrop }]} />
            <Text style={[styles.title, done && styles.done]} numberOfLines={lines(2)}>
              {item.title}
            </Text>
            <Text style={styles.from} numberOfLines={lines(1)}>
              {collection.title}, {state}
            </Text>
          </Pressable>
        );
      })}
      {more > 0 ? <Text style={styles.more}>and {more} more. Type a little more to narrow it down.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 4,
    padding: space.lg,
    paddingTop: space.md,
    marginTop: space.lg,
    maxWidth: 640,
    boxShadow: '2px 6px 12px rgba(50,40,20,0.2)',
  },
  head: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 23, color: colors.ink },
  red: { height: 1.5, backgroundColor: colors.margin, marginHorizontal: -space.lg, marginTop: 6 },
  row: {
    minHeight: 52,
    justifyContent: 'center',
    paddingLeft: 16,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
  },
  pip: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 6,
    borderRadius: 2,
    borderWidth: 0.5,
    borderColor: colors.faint,
  },
  title: { fontFamily: font.inter.semibold, fontSize: 15.5, lineHeight: 20, color: colors.ink },
  done: { textDecorationLine: 'line-through', textDecorationColor: colors.tickGreen },
  from: { fontFamily: font.inter.medium, fontSize: 12.5, lineHeight: 17, color: colors.pencil },
  more: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 19, color: colors.pencil, marginTop: space.md },
});

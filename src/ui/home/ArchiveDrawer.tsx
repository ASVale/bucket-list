import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { useArchivedCollections } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, minTouch, space } from '../tokens';
import { Spine } from './Spine';

/**
 * The drawer under the desk, where lists go when they are put away. Nothing is
 * lost in there: each keeps its progress and can be taken out again.
 */
export function ArchiveDrawer({ width, onOpened }: { width: number; onOpened: () => void }) {
  const archived = useArchivedCollections();
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  if (archived.length === 0) return null;
  const inner = width - 28;
  const spine = width >= 620 ? (inner - 14) / 2 : inner;
  return (
    <View style={styles.all}>
      {open ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(180)} style={styles.inside}>
          {archived.map((collection) => (
            <PutAway key={collection.id} collection={collection} width={spine} />
          ))}
        </Animated.View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Lists you have put away, ${archived.length}`}
        aria-expanded={open}
        onPress={() => {
          haptic.thud();
          setOpen(!open);
          if (!open) setTimeout(onOpened, 60);
        }}
        style={({ pressed }) => [styles.front, { transform: [{ translateY: pressed ? 2 : 0 }] }]}>
        <View style={styles.holder}>
          <Text style={styles.label} maxFontSizeMultiplier={PLAIN}>
            Put away: {archived.length}
          </Text>
        </View>
        <View style={styles.pull}>
          <View style={styles.pullShade} />
        </View>
      </Pressable>
    </View>
  );
}

function PutAway({ collection, width }: { collection: Collection; width: number }) {
  return (
    <View style={[styles.row, { width }]}>
      <Spine collection={collection} width={width - 92} height={52} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Take ${collection.title} out of the drawer`}
        onPress={() => {
          haptic.thud();
          useStore.getState().unarchiveList(collection.id);
        }}
        style={({ pressed }) => [styles.out, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={styles.outText} maxFontSizeMultiplier={PLAIN}>
          Take out
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { marginTop: space.xxl },
  inside: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
    columnGap: 14,
    marginHorizontal: 5,
    paddingHorizontal: 9,
    paddingTop: 16,
    paddingBottom: 18,
    backgroundColor: '#6B5638',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    boxShadow: 'inset 0px 8px 14px rgba(20,12,2,0.55)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  out: { width: 84, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  outText: { fontFamily: font.inter.semibold, fontSize: 14, color: '#FFF6E2', textAlign: 'center', textDecorationLine: 'underline' },
  front: {
    minHeight: 82,
    borderRadius: 6,
    backgroundColor: '#B98E58',
    borderTopWidth: 2,
    borderTopColor: '#D3AC78',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    gap: 8,
    boxShadow: '1px 6px 12px rgba(50,34,10,0.34), inset 0px 0px 0px 6px rgba(80,50,16,0.13)',
  },
  // A brass label holder with a card in it.
  holder: {
    backgroundColor: colors.card,
    borderWidth: 3,
    borderColor: '#D9B45C',
    borderRadius: 3,
    paddingHorizontal: 14,
    paddingVertical: 3,
    boxShadow: '0px 1px 3px rgba(40,24,0,0.5)',
  },
  label: { fontFamily: font.inter.semibold, fontSize: 14, lineHeight: 19, color: colors.ink },
  pull: {
    width: 62,
    height: 17,
    backgroundColor: '#D9B45C',
    borderBottomLeftRadius: 17,
    borderBottomRightRadius: 17,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    boxShadow: '0px 4px 5px rgba(50,30,0,0.4)',
  },
  pullShade: { height: 5, marginHorizontal: 6, marginTop: 2, borderRadius: 3, backgroundColor: '#F3DA99' },
});

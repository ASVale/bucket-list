import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CollectionId } from '@/core';
import { useFeedIsOn, useLetterboxd, type News } from '@/state/letterboxd';
import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import { newsText } from './words';
import { useLive } from '../a11y/Live';

const SHOWN_MS = 7000;

/** A quiet line over the foot of a films list when its diary has just brought something in. It goes by itself. */
export function FilmsNews({ listId }: { listId: CollectionId }) {
  const on = useFeedIsOn();
  const news = useLetterboxd((state) => (Object.hasOwn(state.following, listId) ? state.following[listId].news : undefined));
  // What was there when the page opened has been said before.
  const [before] = useState(news?.at);
  if (!on || !news || news.at === before) return null;
  return <Line key={news.at} news={news} />;
}

function Line({ news }: { news: News }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [gone, setGone] = useState(false);
  const [text] = useState(() => newsText(news, new Date()));
  useEffect(() => {
    const timer = setTimeout(() => setGone(true), SHOWN_MS);
    return () => clearTimeout(timer);
  }, []);
  const live = useLive(text);
  if (gone) return null;
  return (
    <View pointerEvents="none" style={[styles.foot, { bottom: insets.bottom + 140 }]}>
      <Animated.View
        entering={reduced ? undefined : FadeInDown.duration(260)}
        exiting={reduced ? undefined : FadeOut.duration(200)}
        {...live}
        style={styles.slip}>
        <Text style={styles.text}>{text}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 21 },
  slip: { backgroundColor: colors.card, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: 2, transform: [{ rotate: '-0.6deg' }], boxShadow: '1px 4px 12px rgba(30,20,6,0.4)' },
  text: { fontFamily: font.caveat.bold, fontSize: 20, lineHeight: 26, color: '#1D2B53', paddingRight: 6 },
});

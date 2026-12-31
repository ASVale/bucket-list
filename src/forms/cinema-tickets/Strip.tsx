import { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { haptic } from '../shared/haptics';
import { DOWN_GAP, type FoyerLayout } from './layout';
import { colour, STOCKS } from './palette';
import { stripSheet } from './paper';
import { Paper, Print } from './PaperImage';
import { fitTitle, fitTitleIn, stockFor } from './print';

const SHADOW = 6;

function StripTicket({
  item,
  previous,
  layout,
  onOpen,
}: {
  item: ItemView;
  previous: ItemView | undefined;
  layout: FoyerLayout;
  onOpen: (item: ItemView) => void;
}) {
  const { itemW, h, down } = layout.strip;
  // Neighbours on the roll never share a colour.
  let stock = stockFor(item);
  if (previous && stockFor(previous) === stock) {
    stock = STOCKS[(STOCKS.indexOf(stock) + 1) % STOCKS.length];
  }
  const small = h < 60;
  const { text } = layout;
  const pad = text > 1 ? 7 : down ? 9 : small ? 8 : 11;
  const number = small ? styles.numberSmall : styles.number;
  const usual = fitTitle(item.title, itemW / (down ? 1 : text) - 24, 2, small ? 17 : down ? 21 : Math.max(22, (h / text) * 0.29), 11.5);
  const size =
    text > 1
      ? Math.min(usual * text, fitTitleIn(item.title, { width: itemW - 24, height: h - pad * 2 - number.lineHeight * text, lines: 2, leading: 0.98 }, usual * text, 11.5))
      : usual;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Number ${item.rank ?? ''} in the queue: ${item.title}`}
      accessibilityHint="Opens its details"
      onPress={() => {
        haptic.tap();
        onOpen(item);
      }}
      style={({ pressed }) => ({
        width: itemW,
        height: h + SHADOW,
        marginBottom: down ? DOWN_GAP - SHADOW : 0,
        transform: [{ translateY: pressed ? 2 : 0 }],
      })}>
      <View style={[styles.shadow, { top: SHADOW, width: itemW, height: h }]} />
      <Paper sheet={stripSheet(itemW, h, stock)} />
      <View style={[styles.words, { height: h, paddingVertical: pad }]}>
        <Print style={[number, { fontSize: number.fontSize * text, lineHeight: number.lineHeight * text }]}>No. {item.rank}</Print>
        <Print numberOfLines={2} style={[styles.title, { fontSize: size, lineHeight: size * 0.98 }]}>
          {item.title}
        </Print>
      </View>
    </Pressable>
  );
}

/** The roll of tickets waiting behind tonight's. Pull it along to see more. */
export function Strip({
  upcoming,
  layout,
  onOpen,
  onFlip,
}: {
  upcoming: ItemView[];
  layout: FoyerLayout;
  onOpen: (item: ItemView) => void;
  onFlip: () => void;
}) {
  const { strip, width, ticket, tonight, hemY, text } = layout;
  const still = useReducedMotion();
  const along = useSharedValue(0);
  const before = useRef(upcoming.length);

  // One fewer waiting: the roll is pulled along by one ticket.
  useEffect(() => {
    if (upcoming.length === before.current - 1 && !still) {
      along.value = strip.down ? strip.h + DOWN_GAP : strip.itemW * 0.9;
      along.value = withSpring(0, { damping: 17, stiffness: 130 });
    }
    before.current = upcoming.length;
  }, [upcoming.length, along, still, strip]);
  const style = useAnimatedStyle(() => ({
    transform: strip.down ? [{ translateY: along.value }] : [{ rotate: '-2deg' }, { translateX: along.value }],
  }));

  const end = strip.down ? strip.itemW : strip.itemW * 2;
  if (upcoming.length === 0) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="End of the roll. Turn over to add more"
        onPress={onFlip}
        style={{
          position: 'absolute',
          left: strip.x,
          top: strip.y,
          width: end,
          height: strip.h,
          transform: [{ rotate: '-2deg' }],
        }}>
        <View style={[styles.shadow, { top: SHADOW, width: end, height: strip.h }]} />
        <Paper sheet={stripSheet(end, strip.h, STOCKS[3])} />
        <View style={[styles.words, { height: strip.h, justifyContent: 'center' }]}>
          <Print style={[styles.title, { fontSize: 19 * text, lineHeight: 21 * text }]}>End of the roll</Print>
          <Print style={[styles.numberSmall, { fontSize: 9.5 * text, lineHeight: 11 * text }]}>Turn over to add more</Print>
        </View>
      </Pressable>
    );
  }

  if (strip.down) {
    // Out of its slot at the top, and down behind the hem of the curtain.
    const mouth = tonight.slotY + 6;
    const pitch = strip.h + DOWN_GAP;
    return (
      <View style={{ position: 'absolute', left: strip.x - 6, top: mouth, width: strip.itemW + 12, height: hemY - 5 - mouth, overflow: 'hidden' }}>
        <Animated.View style={[StyleSheet.absoluteFill, style]}>
          <FlatList
            data={upcoming}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <StripTicket item={item} previous={upcoming[index - 1]} layout={layout} onOpen={onOpen} />
            )}
            getItemLayout={(_, index) => ({ length: pitch, offset: pitch * index, index })}
            initialNumToRender={5}
            windowSize={3}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: strip.y - mouth, paddingLeft: 6, paddingBottom: 16 }}
          />
        </Animated.View>
      </View>
    );
  }

  return (
    <Animated.View
      style={[{ position: 'absolute', left: -20, top: strip.y - 4, width: width + 40 }, style]}>
      <FlatList
        horizontal
        data={upcoming}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <StripTicket item={item} previous={upcoming[index - 1]} layout={layout} onOpen={onOpen} />
        )}
        getItemLayout={(_, index) => ({ length: strip.itemW, offset: strip.itemW * index, index })}
        initialNumToRender={5}
        windowSize={3}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingLeft: ticket.x + 20, paddingRight: 40, paddingVertical: 4 }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', left: 2, backgroundColor: 'rgba(10,1,3,0.42)', borderRadius: 2 },
  words: { paddingHorizontal: 12, justifyContent: 'space-between' },
  number: { color: colour.ink, fontFamily: font.mono.medium, fontSize: 10.5, lineHeight: 13 },
  numberSmall: { color: colour.ink, fontFamily: font.mono.medium, fontSize: 9.5, lineHeight: 11 },
  title: { color: colour.ink, fontFamily: font.barlow.bold, textTransform: 'uppercase' },
});

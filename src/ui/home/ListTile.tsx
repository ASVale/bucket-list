import { memo } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import type { Collection } from '@/core';
import { useList } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { ListObject } from '../launcher/ListObject';
import { colors, space } from '../tokens';
import { DueTag } from './DueTag';
import { listDue } from './errandPicks';
import { Faces, useCompany } from './Faces';
import { menuOn, type OpenMenu } from './menu';
import { useToday } from './useToday';

const NONE: never[] = [];

/** One bucket list: the thing it looks like, with who keeps it with you and what is due on it. */
export const ListTile = memo(function ListTile({ collection, width, height, beside = 0, arrived = false, onMenu, onStep }: {
  collection: Collection;
  width: number;
  height: number;
  /** For very large text: this much room to the right of it, for its name at its full size. */
  beside?: number;
  /** Only just added: it is seen to arrive. */
  arrived?: boolean;
  onMenu: OpenMenu;
  /** Where it can be picked up and moved: a place earlier or later. Holding it is then seen to by whatever it is held by. */
  onStep?: (by: -1 | 1) => void;
}) {
  const reduced = useReducedMotion();
  const press = useSharedValue(0);
  const list = useList(collection.id);
  const company = useCompany(collection.id);
  const due = listDue(list?.dated ?? NONE, useToday());
  const held = useAnimatedStyle(() => ({ transform: [{ scale: 1 - press.get() * 0.035 }] }));
  return (
    <Animated.View
      entering={arrived && !reduced ? FadeInDown.duration(320) : undefined}
      {...menuOn((event) => onMenu(collection, event))}
      style={beside ? styles.withWords : undefined}>
      <Animated.View style={[{ width, height }, held]}>
        <ListObject
          collection={collection}
          width={width}
          height={height}
          reach={beside}
          also={[company?.words, due?.spoken].filter(Boolean).join(', ') || null}
          press={press}
          onMenu={(event?: GestureResponderEvent) => onMenu(collection, event?.nativeEvent)}
          onStep={onStep}
        />
        {company ? <Faces company={company} style={styles.faces} /> : null}
        {due ? <DueTag mark={due} /> : null}
      </Animated.View>
      {beside ? (
        <View pointerEvents="none" aria-hidden style={{ width: beside - space.lg }}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.name}>{collection.title}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  withWords: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  name: { fontFamily: font.inter.bold, fontSize: 17, lineHeight: 22, letterSpacing: -0.3, color: colors.ink },
  faces: { position: 'absolute', right: -10, top: -15 },
});

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import type { Collection, ItemView } from '@/core';

import type { FoyerLayout } from './layout';
import { PlainTicket } from './Ticket';

function Feed({ layout, ms, children }: { layout: FoyerLayout; ms: number; children: React.ReactNode }) {
  const y = useSharedValue(-layout.ticket.h - 14);
  useEffect(() => {
    y.value = withTiming(0, { duration: ms, easing: Easing.out(Easing.quad) });
  }, [ms, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** Tickets pouring out of the machine, each covering the last. */
export function Riffle({
  sequence,
  index,
  before,
  collection,
  layout,
}: {
  sequence: ItemView[];
  index: number;
  /** What was in the slot when the riffle began. */
  before: ItemView | null;
  collection: Collection;
  layout: FoyerLayout;
}) {
  const { ticket, tonight } = layout;
  const mouth = tonight.slotY + 6;
  const under = index > 0 ? sequence[index - 1] : before;
  return (
    <Animated.View
      exiting={FadeOut.duration(90)}
      accessibilityLabel="Picking"
      style={{
        position: 'absolute',
        left: ticket.x - 8,
        top: mouth,
        width: ticket.w + 16,
        height: ticket.h + 20,
        overflow: 'hidden',
      }}>
      <View style={{ position: 'absolute', left: 8, top: ticket.y - mouth, width: ticket.w, height: ticket.h }}>
        {under ? <PlainTicket item={under} collection={collection} layout={layout} /> : null}
        <Feed key={index} layout={layout} ms={60 + index * 11}>
          <PlainTicket item={sequence[index]} collection={collection} layout={layout} />
        </Feed>
      </View>
    </Animated.View>
  );
}

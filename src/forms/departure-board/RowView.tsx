import { memo, useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { FlapStrip } from './flaps/FlapStrip';
import type { BoardMetrics } from './metrics';
import { colour } from './palette';
import type { RowText } from './scene';

/** The slow blink of a flight that is about to go. */
function Blink({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const light = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    const step = { duration: 140, easing: Easing.out(Easing.quad) };
    light.set(
      withRepeat(
        withSequence(withDelay(1300, withTiming(0.42, step)), withDelay(520, withTiming(1, step))),
        -1,
      ),
    );
    return () => cancelAnimation(light);
  }, [light, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: light.get() }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export interface RowViewProps {
  text: RowText;
  metrics: BoardMetrics;
  /** Wraps the name strip, so a dress of the row can slide it. */
  renderName?: (strip: ReactNode) => ReactNode;
}

/** One resting line of the board: the recess, the name and the status. */
export const RowView = memo(function RowView({ text, metrics, renderName }: RowViewProps) {
  const { pad, width, rowHeight, name, status, statusX, regionX, regionCells } = metrics;
  const strip = <FlapStrip text={text.name} tone="white" size={name} raw={text.raw} />;
  const state = <FlapStrip text={text.status} tone={text.tone} size={status} />;
  const top = (rowHeight - name.height) / 2;
  return (
    <View style={{ height: rowHeight, width }}>
      <View
        style={[
          styles.slot,
          { left: pad - 4, width: width - pad * 2 + 8, top: top - 2.5, height: name.height + 5 },
        ]}
      />
      <View style={{ position: 'absolute', left: pad, top }}>
        {renderName ? renderName(strip) : strip}
      </View>
      {regionCells ? (
        <View style={{ position: 'absolute', left: regionX, top: (rowHeight - status.height) / 2 }}>
          <FlapStrip text={text.region} tone="white" size={status} />
        </View>
      ) : null}
      <View style={{ position: 'absolute', left: statusX, top: (rowHeight - status.height) / 2 }}>
        {text.tone === 'next' ? <Blink>{state}</Blink> : state}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  slot: {
    position: 'absolute',
    borderRadius: 4,
    backgroundColor: colour.slot,
    borderBottomWidth: 1,
    borderBottomColor: '#232327',
  },
});

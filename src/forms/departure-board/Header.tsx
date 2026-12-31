import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { ChromeButton } from '../shared/ChromeButton';
import { LiveStrip } from './flaps/LiveStrip';
import type { BoardMetrics } from './metrics';
import { colour } from './palette';

const CLOCK_CELLS = 5;

const clockText = (date: Date) =>
  `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

/** The time on the device, changing on the minute. */
function useClock(): string {
  const [time, setTime] = useState(() => clockText(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(
        () => {
          setTime(clockText(new Date()));
          wait();
        },
        60_000 - (Date.now() % 60_000) + 30,
      );
    };
    wait();
    return () => clearTimeout(timer);
  }, []);
  return time;
}

/** Back, the hall clock, and the way round to the plain list. */
export function Header({
  metrics,
  onBack,
  onAdd,
  onFlip,
}: {
  metrics: BoardMetrics;
  onBack: () => void;
  onAdd: () => void;
  onFlip: () => void;
}) {
  const { width, status, headerTop, headerHeight, grown } = metrics;
  const time = useClock();
  const strip = status.pitch * CLOCK_CELLS;
  const label = Math.round(52 * grown);
  const left = Math.round((width - strip - label) / 2);
  const top = headerTop + (headerHeight - status.height) / 2;
  return (
    <>
      <View style={[styles.bar, { top: headerTop, height: headerHeight }]}>
        <ChromeButton kind="back" onPress={onBack} color={colour.yellow} />
        <View style={{ flexDirection: 'row' }}>
          <ChromeButton kind="add" onPress={onAdd} color={colour.yellow} />
          <ChromeButton kind="flip" onPress={onFlip} color={colour.yellow} />
        </View>
      </View>
      <View
        accessible
        accessibilityLabel={`Local time ${time}`}
        style={[styles.clock, { left, top, height: status.height }]}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.local, { width: label }]}>
          LOCAL
        </Text>
        <LiveStrip text={time} tone="white" size={status} scale="small" x={left + label} y={top} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clock: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  local: { fontFamily: font.mono.medium, fontSize: 11.5, letterSpacing: 1, color: colour.grey },
});

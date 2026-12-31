/**
 * The marks along the top of the lap of honour: a brass stud to a card, set in
 * the wall. The ones gone by are polished, the ones to come are empty sockets,
 * and a ring fills round the one on show as its time runs.
 *
 * Nothing here is redrawn when the card turns. The sockets and the polished
 * studs are each drawn once, whole; how many of the studs show, and where the
 * ring sits, are transforms that follow the stage's own number (`front`), so
 * the marks turn in the same frame as the card and cost it nothing.
 */
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { OWN_SHEET, type MarksProps } from '../Story';
import { brass } from './tokens';

const Ring = Animated.createAnimatedComponent(Circle);

const HEIGHT = 28;
/** Stud to stud, when there is room: the prototype's 9-point stud and 9-point gap. */
const PITCH = 18;

function Polish() {
  return (
    <RadialGradient id="lapStud" cx="35%" cy="30%" r="80%">
      <Stop offset="0" stopColor={brass.glint} />
      <Stop offset="0.42" stopColor={brass.mid} />
      <Stop offset="1" stopColor={brass.shade} />
    </RadialGradient>
  );
}

export function Marks({ count, index, progress, width, front }: MarksProps) {
  // A long story on a narrow phone closes the studs up rather than running under the buttons.
  const pitch = Math.min(PITCH, width / Math.max(count, 1));
  const r = Math.min(4.5, pitch * 0.25);
  const first = (width - pitch * count) / 2 + pitch / 2;
  const cy = HEIGHT / 2;
  const ringR = r * 1.75;
  const round = 2 * Math.PI * ringR;
  const box = Math.ceil((ringR + r) * 2);
  const mid = box / 2;
  const filling = useAnimatedProps(() => ({ strokeDashoffset: round * (1 - Math.min(1, Math.max(0, progress.value))) }));
  // The stud on show: the stage's own number when it gives one, a frame or more ahead of `index`.
  const now = useDerivedValue(() => (front ? front.value : index), [front, index]);
  // The polished studs show as far as the gap before the one on show: a window slid over them, and the
  // studs slid back by as much inside it, so that they stay where they are and only the window's edge moves.
  const windowed = useAnimatedStyle(() => ({ transform: [{ translateX: first + (now.value - 0.5) * pitch - width }] }));
  const kept = useAnimatedStyle(() => ({ transform: [{ translateX: width - (first + (now.value - 0.5) * pitch) }] }));
  const ringed = useAnimatedStyle(() => ({ transform: [{ translateX: first + now.value * pitch - mid }] }));

  return (
    <View style={{ width, height: HEIGHT }} pointerEvents="none">
      <Row polished={false} count={count} first={first} pitch={pitch} r={r} width={width} />
      {/* Polished studs, all of them, seen through the window. */}
      <Animated.View style={[styles.window, OWN_SHEET, { width, height: HEIGHT }, windowed]}>
        <Animated.View style={[OWN_SHEET, { width, height: HEIGHT }, kept]}>
          <Row polished count={count} first={first} pitch={pitch} r={r} width={width} />
        </Animated.View>
      </Animated.View>
      {/* The one on show: a little larger, with the ring that fills round it. */}
      <Animated.View style={[styles.ring, OWN_SHEET, { width: box, height: HEIGHT }, ringed]}>
        <Svg width={box} height={HEIGHT}>
          <Defs>
            <Polish />
          </Defs>
          <Circle cx={mid + 0.8} cy={cy + 1.4} r={r * 1.2} fill="#000000" opacity={0.4} />
          <Circle cx={mid} cy={cy} r={r * 1.2} fill="url(#lapStud)" />
          <Circle cx={mid} cy={cy} r={ringR} fill="none" stroke="#14100A" strokeOpacity={0.5} strokeWidth={r * 0.72} />
          <Ring
            cx={mid}
            cy={cy}
            r={ringR}
            fill="none"
            stroke="#F4D888"
            strokeWidth={r * 0.72}
            strokeDasharray={[round, round]}
            animatedProps={filling}
            transform={`rotate(-90 ${mid} ${cy})`}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** A stud for every card, all polished or all empty sockets. Drawn once: a turn does not come back here. */
const Row = memo(function Row({ polished, count, first, pitch, r, width }: { polished: boolean; count: number; first: number; pitch: number; r: number; width: number }) {
  const cy = HEIGHT / 2;
  const studs = Array.from({ length: count }, (_, at) => first + at * pitch);
  if (polished) {
    return (
      <Svg width={width} height={HEIGHT}>
        <Defs>
          <Polish />
        </Defs>
        {studs.map((cx) => [
          <Circle key={`d${cx}`} cx={cx + 0.8} cy={cy + 1.4} r={r} fill="#000000" opacity={0.4} />,
          <Circle key={`b${cx}`} cx={cx} cy={cy} r={r} fill="url(#lapStud)" />,
        ])}
      </Svg>
    );
  }
  // A socket is dark inside, with the light catching its lower lip.
  return (
    <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="lapSocket" cx="60%" cy="65%" r="60%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.62} />
        </RadialGradient>
      </Defs>
      {studs.map((cx) => [
        <Circle key={`l${cx}`} cx={cx} cy={cy + 0.8} r={r} fill="#FFFFFF" opacity={0.22} />,
        <Circle key={`s${cx}`} cx={cx} cy={cy} r={r} fill="#1B1710" />,
        <Circle key={`g${cx}`} cx={cx} cy={cy} r={r} fill="url(#lapSocket)" />,
      ])}
    </Svg>
  );
});

const styles = StyleSheet.create({
  window: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  ring: { position: 'absolute', left: 0, top: 0 },
});

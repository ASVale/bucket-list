/**
 * What makes the sample a sample, on the stage: a strip of kraft card hung by
 * two strings from the brass studs along the top. It is over every card for as
 * long as the story is up, also while a card is held and everything else at the
 * top is put away, so no picture of a card is without it.
 *
 * It is not read aloud: what is read of each card already begins "Sample."
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { Hung } from '../Story';
import { face, stuff } from './tokens';

const [WIDE, TALL] = [168, 27];
/** From the middle of the studs down to the card. */
const DROP = 17;
/** Where the strings would be tied if there were a stud wherever one was wanted: this far out from the middle. */
const REACH = 58;

function SampleMark({ count, width }: { count: number; width: number }) {
  // The studs are as `Marks` sets them. The strings go up to the two of them nearest to the ends of the card.
  const pitch = Math.min(18, width / Math.max(count, 1));
  const half = count % 2 ? 0 : pitch / 2;
  const reach = half + Math.floor((REACH - half) / pitch) * pitch;
  const mid = width / 2;
  const x = mid - WIDE / 2;
  const strings = [-1, 1].map((side) => `M${mid + side * reach} 5L${mid + side * (REACH + 14)} ${DROP + 5}`).join('');
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none" style={{ width, height: DROP + TALL + 6 }}>
      <Svg width={width} height={DROP + TALL + 6}>
        <Path d={strings} stroke="#3B2F18" strokeOpacity={0.45} strokeWidth={2.2} strokeLinecap="round" />
        <G transform={TILT(mid)}>
          <Rect x={x + 2.5} y={DROP + 4} width={WIDE} height={TALL} rx={2} fill="#0B1512" opacity={0.16} />
          <Rect x={x + 1.2} y={DROP + 2} width={WIDE} height={TALL} rx={2} fill="#0B1512" opacity={0.24} />
          <Rect x={x} y={DROP} width={WIDE} height={TALL} rx={1.5} fill={stuff.manila} />
          <Path d={`M${x + 1} ${DROP + 0.6}h${WIDE - 2}`} stroke="#fff" strokeOpacity={0.5} />
          <Path d={`M${x + 1} ${DROP + TALL - 0.6}h${WIDE - 2}`} stroke="#8C6A2C" strokeOpacity={0.5} />
          {[-1, 1].map((side) => (
            <G key={side}>
              <Circle cx={mid + side * (REACH + 14)} cy={DROP + 5.5} r={3.2} fill="#B4433A" />
              <Circle cx={mid + side * (REACH + 14)} cy={DROP + 5.5} r={1.3} fill="#2A2118" />
            </G>
          ))}
        </G>
        <Path d={strings} stroke={stuff.string} strokeWidth={1.2} strokeLinecap="round" />
      </Svg>
      <View style={[styles.words, { left: x, top: DROP }]}>
        <Text style={styles.sample} allowFontScaling={false}>SAMPLE</Text>
        <Text style={styles.hand} allowFontScaling={false}>a made-up year</Text>
      </View>
    </View>
  );
}

const TILT = (mid: number) => `rotate(-1.2 ${mid} ${DROP + TALL / 2})`;

/** For the stage: the mark, and how much lower the cards must begin to be clear of it. */
export const SAMPLE_MARK: Hung = { room: 26, Mark: SampleMark };

const styles = StyleSheet.create({
  words: { position: 'absolute', width: WIDE, height: TALL, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, transform: [{ rotate: '-1.2deg' }] },
  sample: { fontFamily: face.over, fontSize: 12.5, lineHeight: 16, letterSpacing: 1.8, color: stuff.claret },
  hand: { fontFamily: face.hand, fontSize: 16, lineHeight: 20, color: stuff.manilaInk },
});

import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Grain } from '@/forms/shared/Grain';

import { album } from './album';

/** A leaf of the album. Its paper only: the pictures go on top. */
export function Leaf({ children, style, holes }: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Where the cord goes through, at the left edge. */
  holes?: number;
}) {
  return (
    <View style={[styles.leaf, style]}>
      <Grain opacity={0.5} frequency={0.55} blendMode="srcOver" style={styles.fibre} />
      {holes ? (
        <View pointerEvents="none" style={[styles.binding, { width: holes }]}>
          {['22%', '78%'].map((top) => (
            <View key={top} style={[styles.hole, { top: top as `${number}%` }]}>
              <Svg width={holes} height={14} style={styles.cord}>
                <Path d={`M0 6Q${holes * 0.2} 3 ${holes * 0.5} 7`} stroke="#B3432F" strokeWidth={4} strokeLinecap="round" fill="none" />
                <Path d={`M1 5.4Q${holes * 0.2} 2.6 ${holes * 0.46} 6`} stroke="#E08A72" strokeWidth={1.1} strokeLinecap="round" fill="none" />
              </Svg>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  leaf: { backgroundColor: album.paper },
  fibre: { opacity: 0.3 },
  binding: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRightWidth: 1,
    borderRightColor: 'rgba(0,0,0,0.45)',
    boxShadow: '1px 0px 0px rgba(255,255,255,0.07)',
  },
  hole: { position: 'absolute', left: 0, marginTop: -7 },
  cord: { overflow: 'visible' },
});

import { LinearGradient } from 'expo-linear-gradient';
import { memo, use, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';

import { FootballContext } from './crest';
import { C } from './palette';

export interface PaperProps {
  width: number;
  height: number;
  /** Even and odd pages carry different background artwork. */
  number: number;
  reverse?: boolean;
}

/** One album page before anything is stuck in it: stock, dots, artwork, gutter. */
export const Paper = memo(function Paper({ width: w, height: h, number, reverse = false }: PaperProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const football = use(FootballContext);
  const u = w / 100;
  const middle = h * 0.47;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: reverse ? C.pageBack : C.page }]} pointerEvents="none">
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern id={`d${id}`} width={8} height={8} patternUnits="userSpaceOnUse">
            <Circle cx={4} cy={4} r={0.85} fill="#1B1B1B" fillOpacity={reverse ? 0.05 : 0.085} />
          </Pattern>
        </Defs>
        {/* Pitch markings, printed big and pale behind the stickers; rings or rays in an album of anything else. */}
        {football ? (
        <G fill="none" stroke={C.print} strokeWidth={u * 1.1} opacity={reverse ? 0.7 : 1}>
          {number % 2 === 1 ? (
            <>
              <Path d={`M${-u * 5} ${middle} H${w + u * 5}`} />
              <Circle cx={w / 2} cy={middle} r={u * 36} />
              <Circle cx={w / 2} cy={middle} r={u * 1.6} fill={C.print} />
            </>
          ) : (
            <>
              <Path d={`M${u * 10} ${h * 0.1} V${middle} H${u * 90} V${h * 0.1}`} />
              <Path d={`M${u * 30} ${h * 0.1} V${middle - u * 38} H${u * 70} V${h * 0.1}`} />
              <Path d={`M${u * 30} ${middle} A${u * 26} ${u * 26} 0 0 0 ${u * 70} ${middle}`} />
              <Circle cx={w / 2} cy={middle - u * 16} r={u * 1.6} fill={C.print} />
            </>
          )}
        </G>
        ) : number % 2 === 1 ? (
          <G fill="none" stroke={C.print} opacity={reverse ? 0.7 : 1}>
            {[16, 34, 54, 76, 100, 126].map((r, i) => (
              <Circle key={r} cx={w * 0.82} cy={h * 0.2} r={u * r} strokeWidth={u * (1 + i * 0.7)} />
            ))}
          </G>
        ) : (
          <G fill={C.print} opacity={reverse ? 0.45 : 0.62}>
            {Array.from({ length: 9 }, (_, i) => {
              const at = (turn: number) => `${w * 0.1 + Math.cos((turn * Math.PI) / 36) * h * 1.3} ${h - Math.sin((turn * Math.PI) / 36) * h * 1.3}`;
              return <Path key={i} d={`M${w * 0.1} ${h} L${at(i * 2)} L${at(i * 2 + 1)} Z`} />;
            })}
          </G>
        )}
        <Rect width={w} height={h} fill={`url(#d${id})`} />
      </Svg>
      {/* The page dips into the binding on the left and rounds off on the right. */}
      <LinearGradient
        colors={['rgba(70,55,20,0.30)', 'rgba(70,55,20,0.08)', 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
        locations={[0, 0.3, 0.66, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gutter}
      />
      <LinearGradient
        colors={['rgba(70,55,20,0)', 'rgba(70,55,20,0.12)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.edge}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  gutter: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 30 },
  edge: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 9 },
});

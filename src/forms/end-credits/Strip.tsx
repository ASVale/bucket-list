import { memo, useRef } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { haptic } from '../shared/haptics';
import type { Mark } from './bill';
import { STRIP } from './layout';
import { C } from './palette';
import { face } from './type';

export interface Lit { key: string; step: number }

/**
 * The quiet strip down the edge of a long roll: letters on the bill, years in
 * the credits. Touch one, or run a finger down it; press the same one again for
 * the next that answers to it.
 */
export const Strip = memo(function Strip({ marks, lit, height, by, scale, onJump }: {
  marks: readonly Mark[]; lit: Lit | null; height: number; by: 'letter' | 'year'; scale: number; onJump(key: string, step: number): void;
}) {
  const each = Math.min(by === 'year' ? 44 : 23, height / marks.length);
  /** Larger letters where the phone asks for them, as far as one has room above the next. */
  const sized = (usual: number) => ({ fontSize: Math.max(usual, Math.min(usual * scale, each * 0.8)) });
  const under = useRef<string | null>(null);
  const jump = (at: number, step: number) => {
    const mark = marks[at];
    if (!mark) return;
    under.current = mark.key;
    haptic.step();
    onJump(mark.key, step % mark.at.length);
  };
  const at = (event: GestureResponderEvent) => Math.max(0, Math.min(marks.length - 1, Math.floor(event.nativeEvent.locationY / each)));
  const now = lit ? marks.findIndex(({ key }) => key === lit.key) : -1;
  const said = now >= 0 ? `${marks[now].key}, ${lit!.step + 1} of ${marks[now].at.length}` : `${marks[0].key} to ${marks[marks.length - 1].key}`;
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={by === 'year' ? 'Jump to a year' : 'Jump to a letter'}
      accessibilityValue={{ text: said }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, { name: 'activate' }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'activate') jump(Math.max(0, now), (lit?.step ?? -1) + 1);
        else jump(Math.max(0, Math.min(marks.length - 1, now + (nativeEvent.actionName === 'increment' ? 1 : -1))), 0);
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const to = at(event);
        jump(to, lit?.key === marks[to].key ? lit.step + 1 : 0);
      }}
      onResponderMove={(event) => {
        const to = at(event);
        if (marks[to].key !== under.current) jump(to, 0);
      }}
      style={[styles.strip, { height: each * marks.length }]}>
      {marks.map(({ key }) => (
        <View key={key} pointerEvents="none" style={[styles.mark, { height: each }]}>
          <Text allowFontScaling={false} style={[styles.letter, lit?.key === key && styles.lit, sized(by === 'year' ? 12 : lit?.key === key ? 14 : 11)]}>{by === 'year' ? `’${key.slice(2)}` : key}</Text>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  strip: { width: STRIP, userSelect: 'none', cursor: 'pointer' },
  mark: { alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: face.role, color: C.dim },
  lit: { fontFamily: face.name, color: C.lit },
});

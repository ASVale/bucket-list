import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { pluralOf } from '@/core';
import { font } from '@/theme/fonts';

import { haptic } from '../shared/haptics';
import { Stains } from './Bar';
import { PlateButton } from './Brass';
import { pintSheet, towelSheet } from './draw/fittings';
import { backSheet, shadowSheet } from './draw/mats';
import { Tally } from './Tally';
import type { Metrics } from './metrics';
import { C } from './palette';
import { Printed, Words } from './Printed';
import { Wood } from './Wood';
import type { BarWords } from './wording';

export interface BareBarProps {
  metrics: Metrics;
  /** Nothing on the list; nothing flipped yet; or nothing left to flip. */
  why: 'empty' | 'none-done' | 'all-done';
  wording: BarWords;
  light: ReactNode;
  onTurnOver(): void;
  /** The other tab. */
  onOther(): void;
}

/** Nothing on the bar but one mat: waiting for a name, or with a drained glass on it. */
export function BareBar({ metrics: m, why, wording, light, onTurnOver, onOther }: BareBarProps) {
  const { noun } = wording;
  // The mat with a note on it is as much bigger as the note is; the drained glass has nothing to read.
  const size = Math.round(Math.min(m.width * 0.56, m.height * 0.3, 280) * (why === 'all-done' ? 1 : m.grown));
  const towel = 58;
  const middle = (m.ledge + m.height - towel) / 2;
  const act = why === 'empty' ? onTurnOver : onOther;
  const pint = Math.round(size * 1.12);
  const [onMat, chalked, button, says] = {
    empty: [`your first ${noun}\ngoes here`, 'not a mat on the bar', `Turn over to add ${pluralOf(noun)}`, `Your first ${noun} goes here. Turn the bar over to add some`],
    'none-done': [wording.noneDone[0], wording.noneDone[1], wording.toTodo, `${wording.noneDone[0]}. ${wording.toTodo}`],
    'all-done': ['', `${wording.finished} every ${noun} ${wording.done}`, wording.toDone, `Every ${noun} ${wording.done}. ${wording.toDone}`],
  }[why];
  const chalk = Math.max(25, Math.min(25 * m.grown, (m.width - 32) / (chalked.length * 0.4)));
  return (
    <View style={StyleSheet.absoluteFill}>
      <Wood width={m.width} height={m.height} />
      <Stains metrics={m} index={2} />
      {light}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={says}
        onPress={() => {
          haptic.tap();
          act();
        }}
        style={{ position: 'absolute', left: (m.width - size) / 2, top: middle - size * (why === 'all-done' ? 0.56 : 0.72), width: size, height: size, transform: [{ rotate: why === 'all-done' ? '0deg' : '-5deg' }] }}>
        <Printed sheet={shadowSheet('round', size)} />
        <Printed sheet={backSheet('round', size, why === 'all-done' ? 1 : 0)} />
        {why === 'all-done' ? (
          <>
            <Tally pencil times={15} size={size} id="last-orders" />
            <Printed sheet={pintSheet(pint, false)} x={(size - pint * 0.62) / 2} y={size * 0.66 - pint} />
          </>
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.mat]}>
            <Words style={[styles.pencil, { width: size * 0.8, fontSize: size * 0.135, lineHeight: size * 0.15 }]}>{onMat}</Words>
            <View style={[styles.rule, { width: size * 0.56 }]} />
            <View style={[styles.rule, { width: size * 0.42 }]} />
          </View>
        )}
      </Pressable>
      <View style={[styles.under, { top: middle + size * (why === 'all-done' ? 0.44 : 0.28) + 24 }]}>
        <Words style={[styles.chalk, { fontSize: chalk }]}>{chalked}</Words>
        <PlateButton label={button} width={Math.min(m.width - 64, 260 * m.grown)} onPress={act} />
      </View>
      <View pointerEvents="none" style={[styles.towel, { height: towel }]}>
        <Printed sheet={towelSheet(m.width, towel, null)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mat: { alignItems: 'center', justifyContent: 'center' },
  pencil: { fontFamily: font.caveat.bold, color: C.pencil, textAlign: 'center' },
  rule: { height: 1.4, marginTop: 15, backgroundColor: 'rgba(74,60,38,0.38)' },
  under: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 10 },
  chalk: { fontFamily: font.caveat.bold, color: C.chalk, textAlign: 'center' },
  towel: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});

import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '@/ui/tokens';

import { Fibre } from './Fibre';

/** Index-card stock, behind everything on the page. */
export const Paper = memo(function Paper() {
  return (
    <View style={styles.sheet} pointerEvents="none" aria-hidden>
      <Fibre />
    </View>
  );
});

/** The red margin line. Printed over the ruling, so it goes on top of it. */
export function MarginLine({ left }: { left: number }) {
  return <View style={[styles.marginLine, { left }]} pointerEvents="none" aria-hidden />;
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.paper,
  },
  marginLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: colors.margin,
    opacity: 0.6,
  },
});

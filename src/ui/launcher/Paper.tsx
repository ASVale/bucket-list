import { StyleSheet, View } from 'react-native';

import { Grain } from '@/forms/shared/Grain';

import { colors } from '../tokens';

/** The ground of the plain pages: warm paper, with a little tooth to it and nothing drawn on it. */
export function Paper() {
  return (
    <View pointerEvents="none" style={styles.paper}>
      <Grain opacity={0.16} frequency={0.8} blendMode="srcOver" style={styles.grain} />
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper },
  grain: { opacity: 0.5 },
});

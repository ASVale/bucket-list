import { memo } from 'react';
import { View } from 'react-native';

import { SheetImage } from '../shared/SheetImage';
import { paperSheet, PULP, pulpSheet } from './surfaces';

/** A sheet of the pad's paper, any size: its shade once, and one square of its pulp laid over it. */
export const Paper = memo(function Paper({ w, h, y = 0 }: { w: number; h: number; y?: number }) {
  const [across, down] = [Math.ceil(w / PULP), Math.ceil(h / PULP)];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: y, width: w, height: h, overflow: 'hidden' }}>
      <SheetImage sheet={paperSheet(w, h)} />
      {Array.from({ length: across * down }, (_, at) => (
        <SheetImage key={at} sheet={pulpSheet()} x={(at % across) * PULP} y={Math.floor(at / across) * PULP} />
      ))}
    </View>
  );
});

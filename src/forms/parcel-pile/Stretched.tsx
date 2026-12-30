import { memo } from 'react';
import { View } from 'react-native';

import { SheetImage } from '../shared/SheetImage';
import type { Sheet } from '../shared/sheets';

/** A sheet made to fit `w` by `h`: one parcel does for all of its kind, and a short board for a long one. */
export const Stretched = memo(function Stretched({ sheet, w, h, x = 0 }: { sheet: Sheet; w: number; h: number; x?: number }) {
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: x, top: 0, width: sheet.w, height: sheet.h, transformOrigin: 'left top', transform: [{ scaleX: w / sheet.w }, { scaleY: h / sheet.h }] }}>
      <SheetImage sheet={sheet} />
    </View>
  );
});

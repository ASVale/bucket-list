import { memo } from 'react';
import { View } from 'react-native';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { FormId } from '@/core';
import { useObjectFonts } from '@/theme/loading';
import { miniatureFor } from '@/ui/launcher/miniatures';

import type { ObjectLook } from './previewData';

/** The width a miniature was drawn to be seen at. */
const NATURAL_WIDTH = { wide: 331, half: 158 } as const;

/** The size an object is drawn at, and how far to scale it to fit a space. */
export function objectFit(formId: FormId, roomWidth: number, roomHeight: number, max = 1.5) {
  const { span, height } = miniatureFor(formId);
  const width = NATURAL_WIDTH[span];
  return { width, height, scale: Math.max(0.1, Math.min(max, roomWidth / width, roomHeight / height)) };
}

/** A list as its object from the home screen, scaled to fit the space given. */
export const MiniObject = memo(function MiniObject({
  look,
  formId,
  roomWidth,
  roomHeight,
  maxScale,
  press,
}: {
  look: ObjectLook;
  formId: FormId;
  roomWidth: number;
  roomHeight: number;
  maxScale?: number;
  press?: SharedValue<number>;
}) {
  const atRest = useSharedValue(0);
  const lettered = useObjectFonts(formId);
  const { Component } = miniatureFor(formId);
  const { width, height, scale } = objectFit(formId, roomWidth, roomHeight, maxScale);
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: width * scale, height: height * scale, pointerEvents: 'none' }}>
      <View style={{ width, height, transform: [{ scale }], transformOrigin: 'top left', opacity: lettered ? 1 : 0 }}>
        <Component
          collection={look.collection}
          stats={look.stats}
          next={look.next}
          latest={look.done[0] ?? null}
          todo={look.todo}
          done={look.done}
          width={width}
          height={height}
          press={press ?? atRest}
        />
      </View>
    </View>
  );
});

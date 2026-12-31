import type { ComponentType } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import type { FormId } from '@/core';
import { useObjectFonts } from '@/theme/loading';

import type { MiniatureProps } from '../types';

/**
 * An object that waits for the typefaces it is lettered in, holding its place,
 * so that nothing is ever seen in the wrong lettering. Only the lists that are
 * on the page load anything.
 */
export function lettered(formId: FormId, Miniature: ComponentType<MiniatureProps>) {
  function Lettered(props: MiniatureProps) {
    const ready = useObjectFonts(formId);
    const { width, height } = props;
    if (!ready) return <View style={{ width, height }} />;
    return (
      <Animated.View entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)} style={{ width, height }}>
        <Miniature {...props} />
      </Animated.View>
    );
  }
  Lettered.displayName = `Lettered(${formId})`;
  return Lettered;
}

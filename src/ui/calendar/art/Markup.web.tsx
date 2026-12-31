import { createElement, memo, useId } from 'react';

import type { MarkupProps } from './Markup';

export type { MarkupProps };

/**
 * A browser reads the text itself, in a fraction of the time it takes to make
 * each shape a component. Everything a person wrote is escaped before it gets
 * here: see `escaped` in `fit.ts` and `colour` in `thing.ts`.
 */
export const Markup = memo(function Markup({ inside, width, height, box }: MarkupProps) {
  const name = useId().replace(/\W/g, '');
  return createElement('svg', {
    viewBox: `0 0 ${box[0]} ${box[1]}`,
    width,
    height,
    preserveAspectRatio: 'none',
    'aria-hidden': true,
    focusable: false,
    style: { display: 'block', overflow: 'visible', flexShrink: 0, pointerEvents: 'none' },
    dangerouslySetInnerHTML: { __html: inside.replaceAll('~', `d${name}`) },
  });
});

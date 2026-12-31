import { memo, useId } from 'react';
import { SvgXml } from 'react-native-svg';

export interface MarkupProps {
  /** The inside of an `<svg>`, with `~` wherever it names something of its own. */
  inside: string;
  width: number;
  height: number;
  /** The units it is drawn in. */
  box: readonly [width: number, height: number];
}

/** A drawing kept as text. It is a picture: whatever holds it says what it is of. */
export const Markup = memo(function Markup({ inside, width, height, box }: MarkupProps) {
  const name = useId().replace(/\W/g, '');
  return (
    <SvgXml
      xml={`<svg viewBox="0 0 ${box[0]} ${box[1]}">${inside.replaceAll('~', `d${name}`)}</svg>`}
      width={width}
      height={height}
      preserveAspectRatio="none"
      style={{ overflow: 'visible' }}
    />
  );
});

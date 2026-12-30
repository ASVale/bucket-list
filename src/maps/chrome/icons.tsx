import Svg, { Path } from 'react-native-svg';

const SHAPES = {
  back: 'M14.5 5.5 8 12l6.5 6.5',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  plus: 'M12 5.5v13M5.5 12h13',
  minus: 'M5.5 12h13',
  // Four corners: show all of it.
  fit: 'M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15',
  list: 'M9 6.5h10.5M9 12h10.5M9 17.5h10.5M4.6 6.5h.1M4.6 12h.1M4.6 17.5h.1',
  globe: 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0 -17 0M3.5 12h17M12 3.5c-5 4.6-5 12.4 0 17M12 3.5c5 4.6 5 12.4 0 17',
  // A folded sheet.
  sheet: 'M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2zM9 4.5v13M15 6.5v13',
  // A compass needle: somewhere, anywhere.
  pick: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0 -17M15.6 8.4l-2 5.2-5.2 2 2-5.2z',
  flag: 'M6.5 20.5v-16M6.5 5.5h10l-2.4 3.5 2.4 3.5h-10',
  open: 'M9 5.5l6.5 6.5L9 18.5',
  tick: 'M5.5 12.5l4.2 4.2 8.8-9.4',
} as const;

export type IconName = keyof typeof SHAPES;

export function Icon({ name, color, size = 22, weight = 2 }: { name: IconName; color: string; size?: number; weight?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={SHAPES[name]} stroke={color} strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

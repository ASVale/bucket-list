import type { ReactNode } from 'react';
import Svg, { Path } from 'react-native-svg';

import { colors } from '../tokens';
import type { TabName } from './badges';

export interface TabInfo {
  name: TabName;
  href: '/' | '/discover' | '/friends' | '/me';
  label: string;
  /** How wide the label is, in ems of the bold face. */
  ems: number;
  /** Divider-card stock: a different colour for each, as in a real box file. */
  tint: string;
  /** Pencil drawing on a 24 × 24 grid. */
  icon: string;
  /** Filled in with highlighter when the tab is the one in front. */
  fill: string;
  /** What the badge counts, spoken: "2 friend requests". */
  counts: [one: string, many: string];
}

export const TABS: readonly TabInfo[] = [
  {
    name: 'index', href: '/', label: 'Lists', ems: 2.5, tint: '#EBD9A8',
    icon: 'M8 7L19 4L21 16L10 19ZM8 7L4 9L7 21L16 18.5M11.5 9.5L17 8M12 12.5L17.7 11',
    fill: 'M8 7L19 4L21 16L10 19Z', counts: ['new list', 'new lists'],
  },
  {
    name: 'discover', href: '/discover', label: 'Discover', ems: 4.6, tint: '#C9DCE3',
    icon: 'M10.5 4A6.5 6.5 0 1 0 10.6 4M15.3 15.3L21 21M8 9.5Q8.6 7.4 10.6 7.2',
    fill: 'M10.5 4A6.5 6.5 0 1 0 10.6 4', counts: ['new list', 'new lists'],
  },
  {
    // A paper-doll chain.
    name: 'friends', href: '/friends', label: 'Friends', ems: 3.9, tint: '#EFCDC4',
    icon: 'M7.5 4.2A2.3 2.3 0 1 0 7.6 4.2M16.5 4.2A2.3 2.3 0 1 0 16.6 4.2M2 11.5L7.5 9.5L12 12L16.5 9.5L22 11.5M7.5 9.5L4 20H7L7.5 16L8 20H11L7.5 9.5M16.5 9.5L13 20H16L16.5 16L17 20H20Z',
    fill: 'M7.5 9.5L4 20H11ZM16.5 9.5L13 20H20Z', counts: ['friend request', 'friend requests'],
  },
  {
    // A name badge on a clip.
    name: 'me', href: '/me', label: 'Me', ems: 1.6, tint: '#D3E0C4',
    icon: 'M4 8H20V20H4ZM10 8V4H14V8M9 11.6A1.9 1.9 0 1 0 9.1 11.6M6.3 17.6Q9 14.6 11.8 17.6M14 13H17.5M14 16H17',
    fill: 'M4 8H20V20H4Z', counts: ['new award to see', 'new awards to see'],
  },
];

export function TabIcon({ tab, size, on }: { tab: TabInfo; size: number; on: boolean }): ReactNode {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {on ? <Path d={tab.fill} fill={colors.highlighter} transform="translate(1.2 1)" /> : null}
      <Path
        d={tab.icon}
        fill="none"
        stroke={colors.ink}
        strokeWidth={on ? 1.8 : 1.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function tabLabel(tab: TabInfo, badge: number | undefined): string {
  return badge ? `${tab.label}, ${badge} ${tab.counts[badge === 1 ? 0 : 1]}` : tab.label;
}

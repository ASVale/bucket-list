// Icons are imported one at a time: importing the package root would bundle
// all 7,000 of them.
import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconListDetails from '@tabler/icons-react-native/IconListDetails';
import IconPlus from '@tabler/icons-react-native/IconPlus';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { haptic } from './haptics';

export interface ChromeButtonProps {
  /** 'back' leaves the list; 'add' opens the sheet for adding to it; 'flip' turns the form over to the plain list. */
  kind: 'back' | 'add' | 'flip';
  onPress: () => void;
  /** Icon colour. Pick one that reads on the form's header. */
  color: string;
  /** Optional disc behind the icon, for busy backgrounds. */
  background?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

const ICONS = { back: IconChevronLeft, add: IconPlus, flip: IconListDetails } as const;
const LABELS = { back: 'Back to all lists', add: 'Add to this list', flip: 'Turn over to the plain list' } as const;

/**
 * The three controls every form header carries. The form chooses where they sit
 * and what colour they are; this keeps their meaning, size (44pt target) and
 * accessibility labels identical everywhere.
 * 'add' goes straight to the left of 'flip': 40 pt between their left edges.
 * It takes the room of a 40 pt button, so that headers stay as they were drawn,
 * and can be pressed over 44.
 */
export function ChromeButton({
  kind,
  onPress,
  color,
  background,
  size = 24,
  style,
}: ChromeButtonProps) {
  const Icon = ICONS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={LABELS[kind]}
      hitSlop={4}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          width: 44,
          height: 44,
          margin: -2,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        },
        style,
      ]}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: background,
        }}>
        <Icon size={size} color={color} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font } from '@/theme/fonts';

import type { ListFormProps } from '../contract';
import { ChromeButton } from './ChromeButton';

/**
 * Stand-in used while a form is being built, so the rest of the app (ticking,
 * rating, the randomiser, flipping) can be exercised. Deliberately plain.
 */
export function Placeholder({ label, ...props }: ListFormProps & { label: string }) {
  const insets = useSafeAreaInsets();
  const { collection, todo, done, stats, actions } = props;
  return (
    <View style={{ flex: 1, backgroundColor: '#F3F1EC', paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 }}>
        <ChromeButton kind="back" onPress={actions.back} color="#1B1B1B" />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: font.inter.semibold, fontSize: 17 }}>{collection.title}</Text>
          <Text style={{ fontFamily: font.mono.regular, fontSize: 11, color: '#6B6B6B' }}>
            {label} · not built yet · {stats.done}/{stats.total}
          </Text>
        </View>
        <ChromeButton kind="flip" onPress={actions.flip} color="#1B1B1B" />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 80 }}>
        {[...todo, ...done].slice(0, 60).map((item) => (
          <Pressable
            key={item.id}
            onPress={() => actions.openItem(item.id)}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 }}>
            <Pressable
              accessibilityLabel={item.status === 'done' ? `Undo ${item.title}` : `Tick ${item.title}`}
              onPress={() =>
                item.status === 'done' ? actions.untick(item.id) : actions.tick(item.id)
              }
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                borderWidth: 2,
                borderColor: '#1B1B1B',
                backgroundColor: item.status === 'done' ? '#1B1B1B' : 'transparent',
              }}
            />
            <Text style={{ fontFamily: font.inter.medium, fontSize: 15, flex: 1 }}>
              {item.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <Pressable
        onPress={() => {
          const picked = actions.pick();
          if (picked) actions.openItem(picked.id);
        }}
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: insets.bottom + 16,
          height: 50,
          borderRadius: 12,
          backgroundColor: '#1B1B1B',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={{ fontFamily: font.inter.semibold, fontSize: 15, color: '#fff' }}>
          Pick for me
        </Text>
      </Pressable>
    </View>
  );
}

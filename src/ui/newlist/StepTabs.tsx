import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { colors, minTouch } from '../tokens';
import { STEPS, type Step } from './draft';

const LABELS: Record<Step, string> = { name: 'Name', sort: 'Sort', style: 'Style', items: 'Items' };

/** The four parts of making a list, as the divider tabs on a stack of cards. */
export function StepTabs({ step, onGo }: { step: Step; onGo: (step: Step) => void }) {
  return <DividerTabs steps={STEPS} labels={LABELS} step={step} onGo={onGo} />;
}

interface DividerTabsProps<S extends string> {
  steps: readonly S[];
  labels: Record<S, string>;
  step: S;
  onGo: (step: S) => void;
}

export function DividerTabs<S extends string>({ steps, labels, step, onGo }: DividerTabsProps<S>) {
  const at = steps.indexOf(step);
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {steps.map((one, index) => {
        const on = one === step;
        return (
          <Pressable
            key={one}
            accessibilityRole="tab"
            aria-selected={on}
            accessibilityLabel={`${labels[one]}, step ${index + 1} of ${steps.length}`}
            onPress={() => {
              haptic.step();
              onGo(one);
            }}
            style={[
              styles.tab,
              on ? styles.on : { backgroundColor: index < at ? '#EFEAD9' : '#E4DECD' },
              { zIndex: on ? 9 : steps.length - Math.abs(index - at) },
            ]}>
            <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={[styles.label, on && styles.labelOn]}>
              {labels[one]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', paddingHorizontal: 10, marginBottom: -1, zIndex: 2 },
  tab: {
    flex: 1,
    minHeight: minTouch,
    marginHorizontal: -3,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(90,72,40,0.2)',
    boxShadow: '1px -2px 5px rgba(40,28,10,0.12)',
  },
  on: { backgroundColor: colors.card, minHeight: minTouch + 5, marginTop: -5 },
  label: { fontFamily: font.inter.medium, fontSize: 14, color: '#5B564C' },
  labelOn: { fontFamily: font.inter.bold, color: colors.ink },
});

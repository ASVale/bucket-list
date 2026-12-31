import { useDeferredValue, useEffect, useState, type ComponentType } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import type { FormInfo } from '@/forms/catalogue';
import type { ListFormProps } from '@/forms/contract';
import { baked } from '@/forms/shared/baked';
import { moment } from '@/forms/shared/moments';
import { font, formFonts } from '@/theme/fonts';
import { loadFonts, useFormFonts } from '@/theme/loading';
import { LiveView } from '@/ui/a11y/Live';

import { progressLine } from '../launcher/format';
import { InkButton, TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';
import { Opening } from './Opening';
import { useStageDimensions } from './stage';

/** How long a form takes to come in, once fetched. */
const FADE_MS = 180;

export interface LazyForm {
  Component: ComponentType<ListFormProps>;
  /** Start fetching the code and the fonts, for when a list is about to open. */
  preload(): void;
}

/**
 * A form whose code and fonts are fetched the first time it is shown. Until
 * both are in, the screen is the form's own backdrop colour with the list's name
 * on it, so a list never opens on nothing; after the first time it is there at once.
 */
export function lazyForm(
  info: FormInfo,
  load: () => Promise<{ default: ComponentType<ListFormProps> }>,
): LazyForm {
  let Loaded: ComponentType<ListFormProps> | null = null;
  let pending: Promise<void> | null = null;
  const fetchForm = () => {
    baked?.fetchFor(info.id);
    pending ??= load().then(
      (module) => {
        Loaded = module.default;
      },
      (error: unknown) => {
        // Forget the failure, so that asking again really tries again.
        pending = null;
        throw error;
      },
    );
    return pending;
  };

  function Form(props: ListFormProps) {
    const fontsIn = useFormFonts(info.id);
    const reduced = useReducedMotion();
    const [code, setCode] = useState<'waiting' | 'in' | 'failed'>(Loaded ? 'in' : 'waiting');
    // Fade in only when there was something to wait for.
    const [waited] = useState(!Loaded || !fontsIn);
    const ready = code === 'in' && fontsIn;
    // Put together a little at a time where it had to be waited for, so that the page still answers. Not yet tried on a phone.
    const eased = useDeferredValue(ready);
    const there = Platform.OS === 'web' ? eased : ready;
    const [settled, setSettled] = useState(false);
    const { width } = useStageDimensions();
    useEffect(() => {
      if (!waited || !there) return;
      const timer = setTimeout(() => setSettled(true), FADE_MS + 80);
      return () => clearTimeout(timer);
    }, [waited, there]);

    useEffect(() => {
      if (code !== 'waiting') return;
      let live = true;
      fetchForm().then(
        () => live && setCode('in'),
        () => live && setCode('failed'),
      );
      return () => {
        live = false;
      };
    }, [code]);

    useEffect(() => {
      if (there) moment('form-in');
    }, [there]);

    const backdrop = { flex: 1, backgroundColor: info.backdrop };
    if (code === 'failed') {
      return (
        <ScrollView style={backdrop} contentContainerStyle={styles.centre}>
          <LiveView style={styles.slip}>
            <Text style={styles.title}>{info.name} would not open</Text>
            <Text style={styles.text}>
              It has to be fetched the first time, and that did not work. Your list is safe: look at it
              as a plain list, or try again.
            </Text>
            <InkButton label="Try again" onPress={() => setCode('waiting')} />
            <View style={styles.row}>
              <TextButton label="Plain list" onPress={props.actions.flip} />
              <TextButton label="Back to your lists" onPress={props.actions.back} />
            </View>
          </LiveView>
        </ScrollView>
      );
    }
    const opening = (
      <Opening
        title={props.collection.title}
        line={progressLine(props.stats, props.collection.wording)}
        backdrop={info.backdrop}
        light={info.statusBar === 'light'}
        width={width}
        onBack={props.actions.back}
      />
    );
    if (!there || !Loaded) return opening;
    return waited && !reduced ? (
      <View style={backdrop}>
        {/* The form comes in over what held its place. */}
        {settled ? null : <View style={StyleSheet.absoluteFill} aria-hidden>{opening}</View>}
        <Animated.View entering={FadeIn.duration(FADE_MS)} style={styles.fill}>
          <Loaded {...props} />
        </Animated.View>
      </View>
    ) : (
      <Loaded {...props} />
    );
  }
  Form.displayName = `LazyForm(${info.id})`;

  return {
    Component: Form,
    preload: () => {
      fetchForm().catch(() => {});
      const letter = () => void loadFonts(formFonts[info.id]);
      // In a turn of their own: a press is being answered in this one.
      if (Platform.OS === 'web') setTimeout(letter);
      else letter();
    },
  };
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centre: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  slip: {
    maxWidth: 380,
    backgroundColor: colors.card,
    borderRadius: 3,
    padding: space.xl,
    gap: space.md,
    boxShadow: '3px 10px 22px rgba(20,14,4,0.4)',
    transform: [{ rotate: '-0.8deg' }],
  },
  title: { fontFamily: font.inter.bold, fontSize: 20, lineHeight: 26, color: colors.ink },
  text: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 22, color: colors.pencil },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.lg },
});

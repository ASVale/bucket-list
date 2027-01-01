import { Component, memo, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import type { FormId } from '@/core';
import type { ListFormActions, PlainListProps } from '@/forms/contract';
import PlainList from '@/forms/plain';
import { getForm, preloadForm } from '@/forms/registry';
import { baked } from '@/forms/shared/baked';
import { font } from '@/theme/fonts';
import { useLayout } from '@/ui/layout';
import { StageProvider } from '@/ui/shell/stage';

import { colors, space } from '../tokens';
import type { ListLook } from './previewData';

const nothing = () => {};
const INERT: ListFormActions = {
  tick: nothing,
  untick: nothing,
  openItem: nothing,
  pick: () => null,
  makeNext: nothing,
  shortlist: nothing,
  unshortlist: nothing,
  add: nothing,
  flip: nothing,
  back: nothing,
};
const never = () => false;

const BEZEL = 7;
/** The phone drawn when the list is not being looked at on one. scripts/bake/bake.mjs paints its artwork ahead (`PICKER`). */
const PHONE = { width: 393, height: 830 };
const PHONE_INSETS = { top: 26, right: 0, bottom: 10, left: 0 };
/** Long enough for the press that asked for it to be seen first. */
const MOUNT_AFTER_MS = 60;

/**
 * The real form, wearing this list, on a small phone: this very one if it is
 * being looked at on a phone, a typical one otherwise. The form is laid out at
 * full size (through `StageProvider`) and scaled down. A picture as far as
 * touch, keyboard and screen readers are concerned.
 */
export function LiveForm({
  look,
  formId,
  maxWidth,
  maxHeight,
}: {
  look: ListLook;
  formId: FormId;
  maxWidth: number;
  maxHeight: number;
}) {
  const layout = useLayout();
  const ownInsets = useSafeAreaInsets();
  const onPhone = layout.size === 'compact' && !layout.landscape;
  const screen = onPhone ? { width: layout.width, height: layout.height } : PHONE;
  const insets = onPhone ? ownInsets : PHONE_INSETS;
  const reduced = useReducedMotion();
  const { info } = getForm(formId);
  const scale = Math.max(
    0.05,
    Math.min(1, (maxWidth - BEZEL * 2) / screen.width, (maxHeight - BEZEL * 2) / screen.height),
  );
  const width = screen.width * scale;
  const height = screen.height * scale;
  const radius = Math.min(34, 46 * scale);

  // Before anything of the form's is asked for.
  useEffect(() => (onPhone ? undefined : baked?.forPicker(PHONE.width)), [onPhone]);

  const [shown, setShown] = useState<FormId | null>(null);
  useEffect(() => {
    // Its code, lettering and artwork can be on their way in the meantime.
    preloadForm(formId);
    const timer = setTimeout(() => setShown(formId), MOUNT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [formId]);

  // Browsers would otherwise let the Tab key into the picture.
  const glass = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS === 'web') (glass.current as unknown as HTMLElement | null)?.setAttribute('inert', '');
  }, []);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${look.collection.title} shown as ${info.name}`}
      style={[styles.frame, { borderRadius: radius + BEZEL }]}>
      <View
        ref={glass}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[styles.glass, { width, height, borderRadius: radius, backgroundColor: info.backdrop }]}>
        {shown === formId ? (
          <Animated.View
            key={formId}
            entering={reduced ? undefined : FadeIn.duration(220)}
            style={styles.fill}>
            <View style={[styles.full, { width: screen.width, height: screen.height, transform: [{ scale }] }]}>
              <Guard key={formId} name={info.name}>
                <SafeAreaInsetsContext.Provider value={insets}>
                  <StageProvider width={screen.width} height={screen.height}>
                    <Worn look={look} formId={formId} />
                  </StageProvider>
                </SafeAreaInsetsContext.Provider>
              </Guard>
            </View>
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

/** Redrawn only when what it shows has changed, not when its frame has. */
const Worn = memo(function Worn({ look, formId }: { look: ListLook; formId: FormId }) {
  const { Component: Form } = getForm(formId);
  const props = useMemo<PlainListProps>(
    () => ({
      collection: { ...look.collection, formId },
      items: look.items,
      todo: look.todo,
      shortlist: look.shortlist,
      rest: look.rest,
      done: look.done,
      next: look.next,
      stats: look.stats,
      actions: INERT,
      frontName: null,
      onReorder: nothing,
      onAddItem: nothing,
      onRemoveItem: nothing,
      isCustom: never,
    }),
    [look, formId],
  );
  return Form ? <Form {...props} /> : <PlainList {...props} />;
});

/** A form that fails to draw spoils its own picture and nothing else. */
class Guard extends Component<{ name: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.failed}>
        <Text style={styles.failedText}>
          {this.props.name} could not be drawn just now. You can still choose it.
        </Text>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  frame: {
    padding: BEZEL,
    backgroundColor: '#1A1917',
    boxShadow: 'inset 0px 0px 0px 1.5px #4B4841, 3px 14px 26px rgba(30,22,10,0.36)',
  },
  glass: { overflow: 'hidden', pointerEvents: 'none' },
  fill: { flex: 1 },
  full: { transformOrigin: 'top left' },
  failed: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxxl, backgroundColor: colors.card },
  failedText: { fontFamily: font.inter.medium, fontSize: 22, lineHeight: 30, color: colors.ink, textAlign: 'center' },
});

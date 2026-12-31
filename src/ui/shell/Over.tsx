import { usePathname } from 'expo-router';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Modal, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useModal } from '../a11y/useModal';
import { Aside } from '../layout';
import { BarHeight } from './room';

interface Laid {
  id: number;
  node: ReactNode;
  close: () => void;
}

const useLaid = create<{ laid: readonly Laid[] }>(() => ({ laid: [] }));
let last = 0;

/** Whether anything is laid over the page, so that what is under it can be kept out of reach. */
export const useAnythingOver = () => useLaid(({ laid }) => laid.length > 0);

/** Puts away whatever is laid over the page: a tab was pressed. */
export function closeOver(): void {
  for (const { close } of [...useLaid.getState().laid].reverse()) close();
}

/**
 * Whether the system lays this screen over everything the app draws: a sheet, or a
 * full-screen page, on a device. The bar is under it, and so is what `Over` lays.
 */
export const BySystem = createContext(false);

/**
 * Something laid over the whole page that has to be dealt with first, from
 * wherever in the page it is asked for. Use it and not React Native's `Modal`,
 * which covers the tab bar: this stops at the bar, or beside the side rail, and
 * pressing a tab puts it away. So do Escape, Android's back, and going to another
 * page. It gives what is in it the room there is, by `flex` and by the safe area.
 *
 * What is in it is drawn elsewhere, so it has none of the page's own contexts.
 */
export function Over({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const bySystem = useContext(BySystem);
  const path = usePathname();
  const [from] = useState(path);
  const [id] = useState(() => ++last);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (path !== from) close.current();
  }, [path, from]);

  useLayoutEffect(() => {
    if (bySystem) return;
    const mine: Laid = { id, node: <Sheet label={label} onClose={() => close.current()}>{children}</Sheet>, close: () => close.current() };
    useLaid.setState(({ laid }) => ({
      laid: laid.some((one) => one.id === id) ? laid.map((one) => (one.id === id ? mine : one)) : [...laid, mine],
    }));
  }, [bySystem, id, label, children]);
  useLayoutEffect(() => () => useLaid.setState(({ laid }) => ({ laid: laid.filter((one) => one.id !== id) })), [id]);

  if (!bySystem) return null;
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Alone label={label} onClose={onClose}>{children}</Alone>
    </Modal>
  );
}

/** In the system's own `Modal` there are no tabs beside it. That deals with Android's back, and with nothing else. */
function Alone({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  return <View {...useModal(onClose)} aria-label={label} style={styles.fill}>{children}</View>;
}

function Sheet({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  // The tabs can be pressed as well, so a screen reader is not kept in here: `BarHost` hides the page instead.
  const modal = useModal(onClose, { alone: false });
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => back.remove();
  }, [onClose]);
  return (
    <View {...modal} aria-label={label} style={StyleSheet.absoluteFill}>
      {children}
    </View>
  );
}

/** Where they are drawn: over the screens, clear of the bar or the rail. */
export function OverLayer({ foot, rail }: { foot: number; rail: number }) {
  const laid = useLaid((state) => state.laid);
  const insets = useSafeAreaInsets();
  if (!laid.length) return null;
  const inside = { ...insets, ...(rail ? { left: 0 } : null), ...(foot ? { bottom: 0 } : null) };
  return (
    <View pointerEvents="box-none" style={[styles.layer, { left: rail, bottom: foot ? foot + insets.bottom : 0 }]}>
      <Aside.Provider value={rail}>
        <BarHeight.Provider value={0}>
          <SafeAreaInsetsContext.Provider value={inside}>
            {laid.map(({ id, node }) => (
              <View key={id} pointerEvents="box-none" style={StyleSheet.absoluteFill}>{node}</View>
            ))}
          </SafeAreaInsetsContext.Provider>
        </BarHeight.Provider>
      </Aside.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  layer: { position: 'absolute', top: 0, right: 0, overflow: 'hidden' },
});

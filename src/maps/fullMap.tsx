import { NavigationContext } from 'expo-router/react-navigation';
import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { frameBox, type View, type ViewLimits } from './geo/view';

/** What the button that gives the map the whole page says, and the one that brings the list back. */
export const FULL_MAP = 'Full map';
export const SHOW_LIST = 'Show the list';

/** How long the list takes to leave the page. */
const LEAVING_MS = 340;

/** Whether the map has the page to itself. `gone` is true once the list is out of sight, and need not be drawn. */
export function useFullMap() {
  const [full, setFull] = useState(false);
  const [gone, setGone] = useState(false);
  const show = useCallback((to: boolean) => {
    setFull(to);
    if (!to) setGone(false);
  }, []);
  useEffect(() => {
    if (!full) return;
    const timer = setTimeout(() => setGone(true), LEAVING_MS);
    return () => clearTimeout(timer);
  }, [full]);
  return { full, gone, show };
}

/** While `active`, Android's Back and a browser's Escape do this instead of leaving the list. */
export function useWayBack(active: boolean, onBack: () => void) {
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });
  const navigation = useContext(NavigationContext);
  useEffect(() => {
    if (!active) return;
    // Something opened on top of the list has its own way back.
    const ours = () => navigation?.isFocused() ?? true;
    if (Platform.OS !== 'web') {
      const heard = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!ours()) return false;
        back.current();
        return true;
      });
      return () => heard.remove();
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !ours()) return;
      event.preventDefault();
      back.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, navigation]);
}

/** A list that stands beside the map, and slides off its own side of the page for the full map. */
export function Aside({ away, gone, travel, reduced, style, children }: {
  away: boolean;
  gone: boolean;
  /** How far, and which way, it has to go to be out of sight. */
  travel: number;
  reduced: boolean;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const at = useSharedValue(away ? travel : 0);
  useEffect(() => {
    const to = away ? travel : 0;
    at.set(reduced ? to : withTiming(to, { duration: LEAVING_MS - 60 }));
  }, [at, away, reduced, travel]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() }] }));
  return (
    <Animated.View aria-hidden={away} pointerEvents={away ? 'none' : 'auto'} style={[style, slide, { display: gone ? 'none' : 'flex' }]}>
      {children}
    </Animated.View>
  );
}

interface Clear {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** What was in the middle of one clear part of the room, in the middle of another, at the zoom `k`. */
export function recentred(view: View, from: Clear, to: Clear, limits: ViewLimits, k: number): View {
  const x = ((from.left + limits.width - from.right) / 2 - view.tx) / view.k;
  const y = ((from.top + limits.height - from.bottom) / 2 - view.ty) / view.k;
  return frameBox({ x0: x, y0: y, x1: x, y1: y }, limits, to, k);
}

import { useEffect, useRef } from 'react';
import { Easing, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/** 0 shut, 1 open. Goes to either from wherever it is, and says when it has shut. */
export function useOpening(open: boolean, onShut: () => void, [out, back]: readonly [number, number] = [380, 280]): SharedValue<number> {
  const reduced = useReducedMotion();
  const at = useSharedValue(0);
  const shut = useRef(onShut);
  useEffect(() => {
    shut.current = onShut;
  }, [onShut]);
  useEffect(() => {
    const onRN = () => shut.current();
    if (reduced) {
      at.set(open ? 1 : 0);
      if (!open) onRN();
      return;
    }
    at.set(withTiming(open ? 1 : 0, { duration: open ? out : back, easing: open ? Easing.bezier(0.2, 0.8, 0.2, 1) : Easing.bezier(0.4, 0, 0.6, 1) }, (finished) => {
      'worklet';
      if (finished && !open) scheduleOnRN(onRN);
    }));
  }, [open, reduced, at, out, back]);
  return at;
}

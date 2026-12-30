import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';

export interface FoldProps {
  width: number;
  height: number;
  /** 0 lies flat; 1 has been folded over past its left edge and is gone. */
  progress: SharedValue<number>;
  /** Which way the crease leans: 1 lifts the bottom corner first, -1 the top. */
  lean: SharedValue<number>;
  /** Most the crease leans, in degrees. */
  maxLean: number;
  /** Width of the rounded part of the curl. */
  curl: number;
  /** Room to the right for a shadow, so lying flat does not clip it. */
  bleed?: number;
  /** Corner radius of the sheet. */
  radius?: number;
  /** The reverse of the sheet. Must fill its parent. */
  back: ReactNode;
  children: ReactNode;
}

/**
 * A sheet of paper folding over from its right edge: used for turning an album
 * page and for peeling a sticker off its backing.
 *
 * It is real fold geometry, done with nothing but view transforms so it runs
 * on the UI thread. A tall box whose right edge is the crease clips the sheet
 * to the part that has not folded yet. Inside that box the reverse of the
 * sheet is drawn reflected in the crease, which is exactly where folded paper
 * would lie. The box turns to lean the crease; its contents turn back by the
 * same amount, so they never move.
 */
export function Fold({
  width: w,
  height: h,
  progress,
  lean,
  maxLean,
  curl,
  bleed = 0,
  radius = 0,
  back,
  children,
}: FoldProps) {
  const reach = Math.ceil(Math.hypot(w, h) * 1.35);
  const span = w + bleed;

  const crease = useDerivedValue(() => {
    const p = progress.get();
    return {
      x: span * (1 - p),
      angle: maxLean * lean.get() * Math.sin(Math.PI * Math.min(1, p)),
      folded: Math.max(0, span * p - bleed),
    };
  });

  const clipStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: crease.get().x }, { rotate: `${crease.get().angle}deg` }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-crease.get().angle}deg` }, { translateX: -crease.get().x }],
  }));
  const backStyle = useAnimatedStyle(() => ({
    opacity: crease.get().folded > 0.5 ? 1 : 0,
    transform: [
      { scaleX: -1 },
      { rotate: `${-crease.get().angle}deg` },
      { translateX: -crease.get().x },
    ],
  }));
  // Drawn on the reverse, along the crease, so it can never spill off the sheet.
  const curlStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: crease.get().x },
      { rotate: `${crease.get().angle}deg` },
      { scaleX: Math.max(0.02, Math.min(1, crease.get().folded / curl)) },
    ],
  }));
  const castStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, crease.get().folded / (curl * 0.6)) * (1 - progress.get() * 0.5),
    transform: [{ translateX: crease.get().x }, { rotate: `${crease.get().angle}deg` }],
  }));

  const middle = h / 2 - reach / 2;
  const sheet = { left: reach, top: -middle, width: w, height: h } as const;

  return (
    <View style={{ width: w, height: h }} pointerEvents="box-none">
      {/* The shadow the lifted sheet casts on whatever is under it. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.contained]}>
        <Animated.View
          style={[styles.abs, { left: 0, top: middle, width: curl * 1.3, height: reach, transformOrigin: 'left center' }, castStyle]}>
          <LinearGradient
            colors={['rgba(40,30,10,0.42)', 'rgba(40,30,10,0.12)', 'rgba(40,30,10,0)']}
            locations={[0, 0.45, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.fill}
          />
        </Animated.View>
      </View>

      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.abs,
          { left: -reach, top: middle, width: reach, height: reach, overflow: 'hidden', transformOrigin: 'right center' },
          clipStyle,
        ]}>
        <Animated.View
          pointerEvents="box-none"
          style={[styles.abs, sheet, { transformOrigin: 'left center' }, frontStyle]}>
          {children}
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[styles.abs, sheet, styles.lifted, { transformOrigin: 'left center' }, backStyle]}>
          <View style={[StyleSheet.absoluteFill, styles.contained, { borderRadius: radius }]}>
            {back}
            <Animated.View
              style={[styles.abs, { left: 0, top: middle, width: curl, height: reach, transformOrigin: 'left center' }, curlStyle]}>
              <LinearGradient
                colors={['rgba(60,48,20,0.30)', 'rgba(60,48,20,0.05)', 'rgba(255,255,255,0.55)', 'rgba(60,48,20,0.10)', 'rgba(60,48,20,0)']}
                locations={[0, 0.16, 0.38, 0.7, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.fill}
              />
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  fill: { flex: 1 },
  contained: { overflow: 'hidden' },
  lifted: { boxShadow: '0px 0px 22px rgba(40,30,10,0.45)' },
});

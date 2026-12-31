import { createContext, use, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { C, type MatDesign } from './palette';
import { PHOTO } from './photo';
import { Words } from './Printed';

/** Where to find a pub's own picture, for those that have one. Nothing is kept: it is shown from its address. */
export const PhotoOf = createContext<(item: ItemView) => string | undefined>(() => undefined);

export const usePhotoOf = (item: ItemView): string | undefined => use(PhotoOf)(item);

/**
 * The pub's front over a plain foot with its name on. Not there until the
 * picture is, so the drawn mat underneath is what shows if it is slow or gone.
 */
export function LinkedPhoto({ uri, name, written, design, size: s }: { uri: string; name: { text: string; size: number }; written: string; design: MatDesign; size: number }) {
  const [state, setState] = useState<'waiting' | 'here' | 'gone'>('waiting');
  if (state === 'gone') return null;
  const round = design.shape === 'round';
  const radius = round ? s / 2 : s * 0.135;
  const at = s * 0.045;
  const pen = Math.min(s * 0.118, (s * (round ? 0.5 : 0.74)) / Math.max(1, written.length * 0.385));
  return (
    <View style={[StyleSheet.absoluteFill, styles.mat, { borderRadius: radius, backgroundColor: design.colour, opacity: state === 'here' ? 1 : 0 }]}>
      <Image
        source={{ uri }}
        accessible={false}
        alt=""
        resizeMode="cover"
        onLoad={() => setState('here')}
        onError={() => setState('gone')}
        style={{ position: 'absolute', left: 0, top: 0, width: s, height: s * PHOTO.foot }}
      />
      <View style={{ position: 'absolute', left: 0, right: 0, top: s * PHOTO.foot, height: Math.max(1.5, s * 0.014), backgroundColor: design.ink }} />
      <View style={[styles.foot, { top: s * (PHOTO.name - 0.1), height: s * 0.2 }]}>
        <Words numberOfLines={1} style={[styles.name, { fontSize: name.size, lineHeight: name.size * 1.1, letterSpacing: name.size * 0.03, color: design.ink }]}>{name.text}</Words>
      </View>
      {written ? <Words numberOfLines={1} style={[styles.pen, { top: s * PHOTO.date - pen * 0.58, fontSize: pen, lineHeight: pen * 1.16, color: design.ink === C.cream ? C.chalk : C.ink }]}>{written}</Words> : null}
      <View style={{ position: 'absolute', left: at, top: at, width: s - at * 2, height: s - at * 2, borderRadius: Math.max(2, radius - at), borderWidth: Math.max(1, s * 0.014), borderColor: design.ink }} />
    </View>
  );
}

const styles = StyleSheet.create({
  mat: { overflow: 'hidden' },
  foot: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.barlow.bold, textTransform: 'uppercase', textAlign: 'center' },
  pen: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: font.caveat.bold },
});

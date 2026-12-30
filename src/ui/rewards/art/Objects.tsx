/** The larger things: awards on their plinths, and what the collection is kept in. */
import { memo, useId } from 'react';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { awardById } from '@/core/rewards/catalogue';

import { AWARD_ART } from './awards';
import { Layers, Pressed, useMetal } from './Badge';
import { E, L, R, S } from './draw';
import { LEVEL_ART } from './levels';
import { BLIND, materialOf, METALS } from './material';

/** How far down each must come to stand on its plinth, where it is not the full height of the grid. */
const DROP: Record<string, number> = { 'the-golden-pencil': 13, 'three-full-calendars': 10, 'standard-reference': 6 };

/** An award: the thing itself on a turned plinth with a plate. Blind: an empty plinth, waiting. */
export const Award = memo(function Award({ id, size, state = 'earned' }: { id: string; size: number; state?: 'earned' | 'blind' }) {
  const material = materialOf(awardById(id)?.rarity ?? 'rare');
  const metal = useMetal(material);
  const art = AWARD_ART[id] ?? [];
  const earned = state === 'earned';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {metal.defs}
      <Path d={E(50, 94, 40, 5)} fill="#3A2A14" opacity={0.18} />
      <Path d="M20 80H80L84 88H16Z" fill={earned ? '#6B3F22' : BLIND.raised} />
      <Path d={R(13, 87, 74, 8, 2)} fill={earned ? '#4B2A15' : BLIND.shade} />
      <Path d={L(21, 81.4, 79, 81.4)} stroke={earned ? '#A06A40' : BLIND.light} strokeWidth={1.4} />
      <Path d={R(33, 87.6, 34, 6.4, 1)} fill={earned ? metal.fill : BLIND.ground} stroke={earned ? METALS[material].edge : 'none'} strokeWidth={0.6} />
      {earned ? <Path d={L(38, 90.8, 62, 90.8)} stroke={METALS[material].edge} strokeWidth={1.2} /> : null}
      <G transform={`translate(12 ${3 + (DROP[id] ?? 3.4)}) scale(1.6)`}>
        {earned ? <Layers art={art} /> : <Pressed art={art} fine={size > 60} />}
      </G>
      {earned ? <Path d={S(84, 14, 8, 1.3, 4)} fill={METALS[material].light} /> : null}
    </Svg>
  );
});

/**
 * What the collection is kept in. With `inked` from 0 to 1 it is still being
 * drawn: inked from the foot up, and pencil board above.
 */
export const LevelObject = memo(function LevelObject({ level, size, inked = 1 }: { level: number; size: number; inked?: number }) {
  const id = `lv${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const art = LEVEL_ART[Math.min(Math.max(level, 1), LEVEL_ART.length) - 1];
  // The drawings stop short of the edges, so 0 and 1 should too.
  const line = 45 - inked * 42;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {inked >= 1 ? (
        <>
          <Path d={E(24.6, 44.6, 21, 2.4)} fill="#3A2A14" opacity={0.14} />
          <Layers art={art} />
        </>
      ) : (
        <>
          <Pressed art={art} fine={size >= 60} />
          {inked > 0 ? (
            <>
              <Defs>
                <ClipPath id={id}>
                  <Rect x={0} y={line} width={48} height={48 - line} />
                </ClipPath>
              </Defs>
              <G clipPath={`url(#${id})`}>
                <Layers art={art} />
              </G>
              <Path d={`M1 ${line}q6 -1 12 0t12 0t12 0t10 0`} fill="none" stroke="#6F6A60" strokeWidth={0.6} strokeDasharray="2 1.6" />
            </>
          ) : null}
        </>
      )}
    </Svg>
  );
});

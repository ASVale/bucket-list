/**
 * What an award is made of. The four rarities are four materials, and each is
 * built differently, not just coloured differently:
 *
 *  - card    printed board, cut out: matt, a paper edge, no metal at all
 *  - bronze  a warm struck rim
 *  - silver  a double rim, beaded, with a bright edge
 *  - gold    foil: an engine-turned ground, a rope rim and a glint
 */
import type { Rarity } from '@/core/rewards/types';

export type Material = 'card' | 'bronze' | 'silver' | 'gold';

export const materialOf = (rarity: Rarity): Material =>
  rarity === 'rare' ? 'gold' : rarity === 'scarce' ? 'silver' : rarity === 'uncommon' ? 'bronze' : 'card';

/** Spoken and printed: "silver". */
export const MATERIAL_NAME: Record<Material, string> = {
  card: 'printed card',
  bronze: 'bronze',
  silver: 'silver',
  gold: 'gold foil',
};

export interface Metal {
  light: string;
  mid: string;
  dark: string;
  edge: string;
}

export const METALS: Record<Material, Metal> = {
  card: { light: '#FFFDF4', mid: '#F4EAD2', dark: '#D8C7A1', edge: '#B9A57C' },
  bronze: { light: '#F2C296', mid: '#BB7440', dark: '#7A431F', edge: '#57300F' },
  silver: { light: '#FFFFFF', mid: '#BFC6CB', dark: '#7B858C', edge: '#525B62' },
  gold: { light: '#FFF4B8', mid: '#E5B53A', dark: '#A8741A', edge: '#74500E' },
};

/** Not earned yet: the shape pressed into plain board without any ink. */
export const BLIND = { ground: '#E4DECF', raised: '#D2CAB7', light: '#F6F2E7', shade: '#B4AB95' } as const;

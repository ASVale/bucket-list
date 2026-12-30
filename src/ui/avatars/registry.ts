/**
 * Avatar id → its roundel colour (known at once) and its drawing (fetched the
 * first time it is shown). Ids are the catalogue's
 * (`src/core/rewards/catalogue/avatars.ts`); a test keeps the two in step.
 *
 * Never import a drawing from `./art` directly: that would put it back in the
 * start-up bundle. To add one: draw `art/<Name>.tsx` with a default export
 * that takes `ArtProps`, then add a line here.
 */
import { memo } from 'react';

import { DEFAULT_AVATAR } from '@/core/rewards/catalogue/avatars';

import { papers } from './inks';
import type { Art } from './parts';

interface Drawing {
  paper: string;
  load: () => Promise<{ default: Art }>;
}

/** Exported for the test only; everything else goes through the functions below. */
export const drawings: Record<string, Drawing> = {
  'fox-in-wellies': {
    paper: papers.butter,
    load: () => import('./art/FoxInWellies'),
  },
  'badger-with-pencil': {
    paper: papers.duckEgg,
    load: () => import('./art/BadgerWithPencil'),
  },
  'heron-with-binoculars': {
    paper: papers.lilac,
    load: () => import('./art/HeronWithBinoculars'),
  },
  'otter-in-bobble-hat': {
    paper: papers.ice,
    load: () => import('./art/OtterInBobbleHat'),
  },
  'hedgehog-with-rucksack': {
    paper: papers.sage,
    load: () => import('./art/HedgehogWithRucksack'),
  },
  'pigeon-with-map': {
    paper: papers.brick,
    load: () => import('./art/PigeonWithMap'),
  },
  'snail-with-suitcase': {
    paper: papers.pool,
    load: () => import('./art/SnailWithSuitcase'),
  },
  'toad-with-umbrella': {
    paper: papers.sky,
    load: () => import('./art/ToadWithUmbrella'),
  },
  'mole-with-torch': {
    paper: papers.earth,
    load: () => import('./art/MoleWithTorch'),
  },
  'hare-on-bicycle': {
    paper: papers.peach,
    load: () => import('./art/HareOnBicycle'),
  },
  'tortoise-with-bookcase': {
    paper: papers.cream,
    load: () => import('./art/TortoiseWithBookcase'),
  },
  'stag-with-ribbons': {
    paper: papers.night,
    load: () => import('./art/StagWithRibbons'),
  },
  'whale-with-library': {
    paper: papers.blush,
    load: () => import('./art/WhaleWithLibrary'),
  },
  'phoenix-in-cardigan': {
    paper: papers.dusk,
    load: () => import('./art/PhoenixInCardigan'),
  },
  'magpie-with-album': {
    paper: papers.ice,
    load: () => import('./art/MagpieWithAlbum'),
  },
  'octopus-with-pencils': {
    paper: papers.sea,
    load: () => import('./art/OctopusWithPencils'),
  },
  'peacock-with-scorecards': {
    paper: papers.butter,
    load: () => import('./art/PeacockWithScorecards'),
  },
  'raven-with-quill': {
    paper: papers.mustard,
    load: () => import('./art/RavenWithQuill'),
  },
  'mouse-with-dice': {
    paper: papers.moss,
    load: () => import('./art/MouseWithDice'),
  },
  'moth-by-lamplight': {
    paper: papers.night,
    load: () => import('./art/MothByLamplight'),
  },
  'penguins-sharing-scarf': {
    paper: papers.lilac,
    load: () => import('./art/PenguinsSharingScarf'),
  },
  'owl-with-popcorn': {
    paper: papers.dusk,
    load: () => import('./art/OwlWithPopcorn'),
  },
  'bookworm-in-spectacles': {
    paper: papers.duckEgg,
    load: () => import('./art/BookwormInSpectacles'),
  },
  'bear-in-apron': {
    paper: papers.cream,
    load: () => import('./art/BearInApron'),
  },
  'albatross-with-boarding-pass': {
    paper: papers.sea,
    load: () => import('./art/AlbatrossWithBoardingPass'),
  },
  'terrier-with-rattle': {
    paper: papers.pitch,
    load: () => import('./art/TerrierWithRattle'),
  },
  'cat-on-barstool': {
    paper: papers.claret,
    load: () => import('./art/CatOnBarstool'),
  },
  'seal-in-swimming-cap': {
    paper: papers.pool,
    load: () => import('./art/SealInSwimmingCap'),
  },
  'goat-with-walking-pole': {
    paper: papers.peach,
    load: () => import('./art/GoatWithWalkingPole'),
  },
  'beaver-with-spirit-level': {
    paper: papers.sage,
    load: () => import('./art/BeaverWithSpiritLevel'),
  },
  'lion-with-rosette': {
    paper: papers.brick,
    load: () => import('./art/LionWithRosette'),
  },
  'elephant-with-diary': {
    paper: papers.rose,
    load: () => import('./art/ElephantWithDiary'),
  },
};

export const avatarIds: readonly string[] = Object.keys(drawings);

/** The id to draw: the one asked for, or the default if there is no such avatar. */
export function resolveAvatarId(id: string | null | undefined): string {
  return id != null && Object.hasOwn(drawings, id) ? id : DEFAULT_AVATAR;
}

/** The colour of an avatar's roundel. Available without loading anything. */
export function paperOf(id: string | null | undefined): string {
  return drawings[resolveAvatarId(id)]?.paper ?? papers.cream;
}

const ready = new Map<string, Art>();
const waiting = new Map<string, Promise<Art>>();

/** The drawing, if it has already been fetched. */
export function peekArt(id: string): Art | undefined {
  return ready.get(id);
}

/** Fetch a drawing. Asking twice fetches once; a failure can be retried. */
export function loadArt(id: string): Promise<Art> {
  const known = waiting.get(id);
  if (known) return known;
  const drawing = drawings[id];
  if (!drawing) return Promise.reject(new Error(`No avatar drawing: ${id}`));
  const fetching = drawing.load().then(
    (module) => {
      const art = memo(module.default);
      ready.set(id, art);
      return art;
    },
    (error: unknown) => {
      waiting.delete(id);
      throw error;
    },
  );
  waiting.set(id, fetching);
  return fetching;
}

/**
 * Fetch drawings ahead of time, for a screen that is about to show several
 * (the avatar picker, a friends list). With no ids, fetches the whole set.
 */
export function preloadAvatars(ids: readonly (string | null | undefined)[] = avatarIds): void {
  for (const id of ids) loadArt(resolveAvatarId(id)).catch(() => {});
}

import type { ComponentType } from 'react';
import { View } from 'react-native';

import { ContactSheet } from './ContactSheet';
import { DRAWN } from './kit';
import { Parcels } from './Parcels';
import { PassportPage } from './PassportPage';
import { RecipeTin } from './RecipeTin';
import { ReviewPages } from './ReviewPages';
import { Scarf } from './Scarf';
import { SwimBadges } from './SwimBadges';
import { VideoTapes } from './VideoTapes';

export type SpecimenId =
  | 'video-tapes'
  | 'contact-sheet'
  | 'parcels'
  | 'review-pages'
  | 'passport'
  | 'recipe-tin'
  | 'scarf'
  | 'swim-badges';

interface SpecimenInfo {
  Art: ComponentType;
  /** Height when drawn at `DRAWN` wide. */
  height: number;
  name: string;
  topic: string;
  /** What the list becomes. */
  becomes: string;
  /** What ticking off would feel like. */
  ticking: string;
}

export const specimens: Record<SpecimenId, SpecimenInfo> = {
  'video-tapes': {
    Art: VideoTapes,
    height: 186,
    name: 'Video tapes',
    topic: 'Films',
    becomes: 'A pile of home-recorded tapes with handwritten labels. The next film sits on top.',
    ticking: 'Push the tape into the player and it comes back rewound, with your mark on the label.',
  },
  'contact-sheet': {
    Art: ContactSheet,
    height: 198,
    name: 'Contact sheet',
    topic: 'Films',
    becomes: 'Strips of negatives on a light box, one small frame for each film.',
    ticking: 'Ring the frame in red pencil. The ones you loved get a second ring.',
  },
  parcels: {
    Art: Parcels,
    height: 196,
    name: 'Brown-paper parcels',
    topic: 'Books',
    becomes: 'A bookshop table. Every unread book is a parcel in brown paper and string.',
    ticking: 'Pull the string. The bow slips, the paper tears, and the cloth cover is yours to keep out.',
  },
  'review-pages': {
    Art: ReviewPages,
    height: 214,
    name: 'The review pages',
    topic: 'Books',
    becomes: 'The books page of your own newspaper, with whatever you are reading as the lead.',
    ticking: 'File your review. It is set in type and a new lead story takes its place.',
  },
  passport: {
    Art: PassportPage,
    height: 212,
    name: 'Passport stamps',
    topic: 'Countries',
    becomes: 'A passport that fills up, a different stamp for each country.',
    ticking: 'Press the stamp down. It lands a little crooked, as they always do.',
  },
  'recipe-tin': {
    Art: RecipeTin,
    height: 188,
    name: 'Recipe tin',
    topic: 'Recipes',
    becomes: 'An enamel tin of index cards, filed under starters, mains and puddings.',
    ticking: 'Splash the card. A recipe without a stain has never been cooked.',
  },
  scarf: {
    Art: Scarf,
    height: 214,
    name: 'The long scarf',
    topic: 'Football grounds',
    becomes: 'One scarf, knitted ground by ground in the colours of each home side.',
    ticking: 'Knit another band. By the end of the season it reaches the floor.',
  },
  'swim-badges': {
    Art: SwimBadges,
    height: 186,
    name: 'Sewn badges',
    topic: 'Swims',
    becomes: 'A towel with a cloth badge for every water you have been in.',
    ticking: 'Sew the badge on, stitch by stitch, round the edge.',
  },
};

/** A drawing of a list style at any width. Decoration: label it where you use it. */
export function Specimen({ id, width }: { id: SpecimenId; width: number }) {
  const { Art, height } = specimens[id];
  const scale = width / DRAWN;
  return (
    <View
      style={{ width, height: height * scale, pointerEvents: 'none' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden>
      <View style={{ width: DRAWN, height, transform: [{ scale }], transformOrigin: 'left top' }}>
        <Art />
      </View>
    </View>
  );
}

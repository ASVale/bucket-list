/**
 * Titles: a few words under a username. They describe a person, so each must
 * read naturally after a name ("@rachel, Professional Dawdler").
 */
import type { Rarity, Title, UnlockRule } from '../types';

const free: UnlockRule = { by: 'free' };
const level = (n: number): UnlockRule => ({ by: 'level', level: n });
const badge = (badgeId: string, tier = 1): UnlockRule => ({ by: 'badge', badgeId, tier });
const award = (awardId: string): UnlockRule => ({ by: 'award', awardId });

type Row = [id: string, name: string, rule: UnlockRule, rarity: Rarity];

const rows: Row[] = [
  ['pencil-holder', 'Pencil Holder', free, 'common'],

  ['keen-beginner', 'Keen Beginner', level(3), 'common'],
  ['notebook-carrier', 'Notebook Carrier', level(6), 'common'],
  ['person-of-interests', 'Person of Interests', level(10), 'uncommon'],
  ['biscuit-tin-archivist', 'Biscuit-Tin Archivist', level(13), 'uncommon'],
  ['keeper-of-the-cabinet', 'Keeper of the Collection', level(20), 'scarce'],
  ['curator-in-residence', 'Curator in Residence', level(27), 'rare'],

  ['list-maker', 'Maker of Lists', badge('blank-page-cure'), 'common'],
  ['finisher', 'Finisher of Things', badge('the-last-page'), 'uncommon'],
  ['generalist', 'Shameless Generalist', badge('jack-of-all-shelves', 2), 'uncommon'],
  ['critic', 'Resident Critic', badge('the-critic', 2), 'uncommon'],
  ['hard-to-impress', 'Hard to Impress', badge('tough-crowd'), 'uncommon'],
  ['diarist', 'Compulsive Diarist', badge('dear-diary', 2), 'uncommon'],
  ['plaything-of-fate', 'Plaything of Fate', badge('let-fate-decide', 2), 'uncommon'],
  ['regular-as-clockwork', 'Regular as Clockwork', badge('creature-of-habit', 2), 'uncommon'],
  ['good-influence', 'Good Influence', badge('passed-around'), 'uncommon'],
  ['front-row-regular', 'Front Row Regular', badge('stub-collector', 2), 'uncommon'],
  ['reader-in-the-bath', 'Reader in the Bath', badge('spine-cracker', 2), 'uncommon'],
  ['licker-of-spoons', 'Licker of Spoons', badge('apron-strings', 2), 'uncommon'],
  ['window-seat', 'Window Seat, Please', badge('passport-control', 2), 'uncommon'],
  ['groundhopper', 'Groundhopper', badge('groundhopper', 2), 'uncommon'],
  ['local-in-several-places', 'Local in Several Places', badge('the-regular', 2), 'uncommon'],
  ['cold-water-person', 'Cold Water Person', badge('goosebumps'), 'uncommon'],
  ['owner-of-a-spirit-level', 'Owner of a Spirit Level', badge('measure-twice', 2), 'uncommon'],
  ['night-owl', 'Up Past Bedtime', badge('midnight-oil'), 'uncommon'],

  ['completist', 'Completist', award('the-complete-set'), 'rare'],
  ['the-long-hauler', 'Long-Hauler', award('the-long-haul'), 'rare'],
  ['one-in-a-thousand', 'One in a Thousand', award('the-thousandth-stamp'), 'rare'],
  ['polymath', 'Certified Polymath', award('the-polymath-cup'), 'rare'],
];

export const TITLES: readonly Title[] = rows.map(([id, name, rule, rarity]) => ({
  id,
  name,
  rule,
  rarity,
}));

/** The title everyone starts with. */
export const DEFAULT_TITLE = 'pencil-holder';

/**
 * Avatars: creatures with a hobby. Eight to start with, the rest earned. Every
 * one is an animal doing something a list-keeper would do; `art` says what to
 * draw. They should look like one illustrator's set of cloakroom-peg labels.
 */
import type { AvatarUnlock, Rarity, UnlockRule } from '../types';

const free: UnlockRule = { by: 'free' };
const level = (n: number): UnlockRule => ({ by: 'level', level: n });
const badge = (badgeId: string, tier = 1): UnlockRule => ({ by: 'badge', badgeId, tier });
const award = (awardId: string): UnlockRule => ({ by: 'award', awardId });

type Row = [id: string, name: string, rule: UnlockRule, rarity: Rarity, art: string];

const rows: Row[] = [
  ['fox-in-wellies', 'Fox in wellies', free, 'common',
    'Rust-red fox, green wellies slightly too big, standing in a puddle and pleased about it.'],
  ['badger-with-pencil', 'Badger with a pencil', free, 'common',
    'Stout badger, pencil behind one ear, licking a finger to turn a page.'],
  ['heron-with-binoculars', 'Heron with binoculars', free, 'common',
    'Tall grey heron, neck in an S, binoculars far too small for its beak.'],
  ['otter-in-bobble-hat', 'Otter in a bobble hat', free, 'common',
    'Sleek wet otter, mustard knitted hat completely dry.'],
  ['hedgehog-with-rucksack', 'Hedgehog with a rucksack', free, 'common',
    'Round hedgehog, leaves and a train ticket stuck on its spines, canvas rucksack.'],
  ['pigeon-with-map', 'Pigeon with a map', free, 'common',
    'City pigeon in profile, holding a map upside down with complete confidence.'],
  ['snail-with-suitcase', 'Snail with a suitcase', free, 'common',
    'Snail whose shell is a strapped leather suitcase covered in travel labels.'],
  ['toad-with-umbrella', 'Toad under an umbrella', free, 'common',
    'Dignified olive toad beneath a striped umbrella, no rain in sight.'],

  ['mole-with-torch', 'Mole with a torch', level(4), 'common',
    'Velvety mole, head torch on, squinting at a very small list.'],
  ['hare-on-bicycle', 'Hare on a bicycle', level(8), 'uncommon',
    'Long-eared hare, ears streaming back, wicker basket full of paper.'],
  ['tortoise-with-bookcase', 'Tortoise with a bookcase', level(12), 'uncommon',
    'Old tortoise whose shell opens as a tidy bookcase with a tiny lamp.'],
  ['stag-with-ribbons', 'Stag with ribbons', level(18), 'scarce',
    'Calm stag, antlers hung with rosettes and ribbon markers.'],
  ['whale-with-library', 'Whale with a library', level(24), 'scarce',
    'Deep-blue whale, a lit reading room visible through a porthole in its side.'],
  ['phoenix-in-cardigan', 'Phoenix in a cardigan', level(30), 'rare',
    'Glorious burning phoenix in a sensible buttoned cardigan, singed at one cuff.'],

  ['magpie-with-album', 'Magpie with a stamp album', badge('well-stamped', 2), 'uncommon',
    'Glossy magpie, tweezers in its beak, one shiny stamp caught in the light.'],
  ['octopus-with-pencils', 'Octopus with eight pencils', badge('jack-of-all-shelves', 2), 'uncommon',
    'Coral octopus writing eight lists at once, all of them neatly.'],
  ['peacock-with-scorecards', 'Peacock with scorecards', badge('the-critic', 2), 'uncommon',
    'Peacock whose tail feathers each end in a small blank scorecard.'],
  ['raven-with-quill', 'Raven with a quill', badge('dear-diary', 2), 'uncommon',
    'Ink-black raven writing with what is plainly one of its own feathers.'],
  ['mouse-with-dice', 'Mouse with dice', badge('let-fate-decide', 2), 'uncommon',
    'Small brown mouse pushing a die as big as itself, eyes shut, hoping.'],
  ['moth-by-lamplight', 'Moth by lamplight', badge('midnight-oil'), 'uncommon',
    'Furry moth in striped pyjamas, gazing at a desk lamp with love.'],
  ['penguins-sharing-scarf', 'Penguins sharing a scarf', badge('shared-plate'), 'uncommon',
    'Two penguins, one very long scarf, pulling it gently in different directions.'],
  ['owl-with-popcorn', 'Owl with popcorn', badge('stub-collector'), 'uncommon',
    'Wide-eyed tawny owl lit by a screen, striped popcorn box under one wing.'],
  ['bookworm-in-spectacles', 'Bookworm in spectacles', badge('spine-cracker'), 'uncommon',
    'Green worm emerging from a hole in a thick book, half-moon spectacles, mid-sentence.'],
  ['bear-in-apron', 'Bear in an apron', badge('apron-strings'), 'uncommon',
    'Large brown bear, small gingham apron, tasting from a wooden spoon.'],
  ['albatross-with-boarding-pass', 'Albatross with a boarding pass', badge('passport-control'), 'uncommon',
    'Albatross queueing politely at a gate with wings folded and a boarding pass in its beak.'],
  ['terrier-with-rattle', 'Terrier with a football rattle', badge('groundhopper'), 'uncommon',
    'Wire-haired terrier, wooden rattle, striped scarf in no particular club’s colours.'],
  ['cat-on-barstool', 'Cat on a barstool', badge('the-regular'), 'uncommon',
    'Ginger cat on a barstool with the settled look of having been there since opening.'],
  ['seal-in-swimming-cap', 'Seal in a swimming cap', badge('never-quite-dry'), 'uncommon',
    'Grey seal, rubber flower-petal swimming cap, goggles pushed up.'],
  ['goat-with-walking-pole', 'Goat with a walking pole', badge('muddy-boots'), 'uncommon',
    'Mountain goat on an absurdly small ledge, one unnecessary walking pole.'],
  ['beaver-with-spirit-level', 'Beaver with a spirit level', badge('measure-twice'), 'uncommon',
    'Beaver in a tool belt checking a dam with a spirit level. The bubble is dead centre.'],

  ['lion-with-rosette', 'Lion with a rosette', award('the-complete-set'), 'rare',
    'Heraldic lion, first-prize rosette pinned to its mane, trying not to smile.'],
  ['elephant-with-diary', 'Elephant with a diary', award('the-ten-year-diary'), 'scarce',
    'Elderly elephant writing in a thick diary with its trunk. It did not need to; it remembers.'],
];

export const AVATARS: readonly AvatarUnlock[] = rows.map(([id, name, rule, rarity, art]) => ({
  id,
  name,
  rule,
  rarity,
  art,
}));

/** The avatar shown until one is chosen. */
export const DEFAULT_AVATAR = 'badger-with-pencil';

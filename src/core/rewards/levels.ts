/**
 * The ladder. A level is not a rank held by the person but the thing their
 * collection is kept in: a blank page that becomes a notebook, a biscuit tin, a
 * gallery wall, a museum. Draw the object, not the number.
 */
import type { Level, LevelProgress } from './types';

const ladder: [name: string, line: string][] = [
  ['Blank page', 'Nothing on it yet. The best kind.'],
  ['First pencil mark', 'It has begun.'],
  ['Folded corner', 'Someone means to come back to this.'],
  ['Inky thumbprint', 'Signs of use.'],
  ['Pocket notebook', 'Small enough to take with you.'],
  ['Ticket tucked inside', 'Evidence, kept flat.'],
  ['Dog-eared notebook', 'It opens at the good bits by itself.'],
  ['Elastic band round it', 'It no longer closes unaided.'],
  ['Overstuffed notebook', 'Twice as thick as when you bought it.'],
  ['Second volume', 'Volume one is full.'],
  ['Shoebox', 'The shoes can live elsewhere.'],
  ['Biscuit tin', 'No biscuits. Better than biscuits.'],
  ['Labelled biscuit tin', 'Now nobody will be disappointed.'],
  ['Scrapbook', 'Glue was involved.'],
  ['Concertina file', 'A pocket for everything.'],
  ['Row of box files', 'Marbled spines, all facing the same way.'],
  ['Card index', 'You can find anything in eight seconds.'],
  ['Leather satchel', 'The strap has been mended twice.'],
  ['Travelling trunk', 'Covered in labels from places you have been.'],
  ['Gallery wall', 'Visitors have started to look.'],
  ['Case of curiosities', 'And some of them are very curious.'],
  ['Box room', 'There used to be a spare bed in here.'],
  ['The whole spare room', 'Guests are offered the sofa.'],
  ['Attic archive', 'Mind your head.'],
  ['Reading room', 'Green lamps. Whispering.'],
  ['Library with a rolling ladder', 'You have ridden it. Of course you have.'],
  ['Private museum', 'Open Sundays, or by arrangement.'],
  ['Museum with a gift shop', 'The tea towels sell well.'],
  ['A wing named after you', 'There was a small ceremony.'],
  ['National collection', 'Preserved for everyone. Keep going anyway.'],
];

/**
 * Points for a level: 25 × (level − 1)². The second level takes two or three
 * things; the tenth about 2,000 points; the last about 21,000, which is several
 * full years or one very well-spent life.
 */
export const LEVELS: readonly Level[] = ladder.map(([name, line], index) => ({
  level: index + 1,
  name,
  line,
  points: 25 * index * index,
}));

export function levelFor(points: number): LevelProgress {
  const safe = Number.isFinite(points) ? Math.max(0, points) : 0;
  const index = Math.min(LEVELS.length - 1, Math.floor(Math.sqrt(safe / 25)));
  const level = LEVELS[index];
  const next = LEVELS[index + 1] ?? null;
  const into = safe - level.points;
  const span = next ? next.points - level.points : 0;
  return { ...level, into, span, fraction: next ? into / span : 1, next };
}

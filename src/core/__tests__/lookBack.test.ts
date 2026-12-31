import { looksBack, mayLookBack, type Collection, type FormId } from '@/core';
import { sampleCollections } from '@/data/sample';
import { TOPICS, readTopic } from '@/ui/newlist/topics';

const base = sampleCollections[0]!;
const list = (title: string, noun = 'thing', more: Partial<Collection> = {}): Collection => ({
  ...base, kind: 'queue', formId: 'plain', title, wording: { done: 'done', todo: 'to do', noun }, ...more,
});
/** As the page for a new list makes it, with the words it suggests. */
const made = (title: string): Collection => {
  const { kind, wordings } = readTopic(title);
  return list(title, wordings[0].noun, { kind });
};

describe('which lists are bucket lists, and which are errands', () => {
  it('has shopping, presents and jobs as errands among the example lists, and the other eleven to look back on', () => {
    const errands = sampleCollections.filter((collection) => !looksBack(collection)).map(({ id }) => id);
    expect(errands.sort()).toEqual(['diy', 'gifts', 'shopping']);
    expect(sampleCollections).toHaveLength(14);
  });

  it.each([
    'Home grounds', 'House of the Dragon', 'Gift shop cafes', 'Gardens to visit', 'Christmas markets', 'Christmas films',
    'Birthday treats', 'Things to do before 40', 'Things to do in Paris', 'The Italian Job', 'My bucket list', 'Past and present champions',
    'Houses of the National Trust', 'Books to read', 'Shopping streets of Europe', 'Home of cricket', '2027', 'New',
  ])('looks back on “%s”', (title) => {
    // "Shopping" in a name makes a new list one that starts again, whatever it is about.
    if (mayLookBack(made(title))) expect(looksBack(made(title))).toBe(true);
    expect(looksBack(list(title))).toBe(true);
  });

  it.each([
    'Jobs around the house', 'DIY', 'Chores', 'Errands', 'To do', 'To-do list', 'Gift ideas', 'Gifts for Dad', 'Christmas presents',
    'Packing for Japan', 'Weekly shop', 'Food shopping', 'Shopping list', 'Housework', 'Home improvements', 'House', 'Garden stuff', 'Christmas 2026',
  ])('has “%s” as errands', (title) => {
    expect(looksBack(made(title))).toBe(false);
  });

  it('goes by what its owner calls one of them, where the name says nothing', () => {
    expect(looksBack(list('Dad', 'present'))).toBe(false);
    expect(looksBack(list('Bathroom', 'job'))).toBe(false);
    expect(looksBack(list('Bathroom', 'thing'))).toBe(true);
    // A word for something done for its own sake settles it.
    expect(looksBack(list('Weekend jobs', 'film'))).toBe(true);
  });

  it('is not moved by the style a list is shown in', () => {
    const forms: FormId[] = ['parcel-pile', 'shadow-board', 'fridge-pad', 'cinema-tickets', 'plain'];
    for (const formId of forms) {
      expect(looksBack(list('Dad', 'thing', { formId }))).toBe(true);
      expect(looksBack(list('Gifts', 'thing', { formId }))).toBe(false);
    }
  });

  it('does what the person says, both ways, except for a list that starts again', () => {
    expect(looksBack(list('Gifts'), { lookBack: true })).toBe(true);
    expect(looksBack(list('Films', 'film'), { lookBack: false })).toBe(false);
    // Damaged on the way: back to the guess.
    expect(looksBack(list('Films', 'film'), { lookBack: 'no' as unknown as boolean })).toBe(true);
    const shop = list('Films', 'film', { kind: 'checklist' });
    expect([mayLookBack(shop), looksBack(shop, { lookBack: true })]).toEqual([false, false]);
  });

  it('knows every word a new list is said to be of jobs or presents for', () => {
    const words = TOPICS.filter(({ id }) => id === 'jobs' || id === 'gifts').flatMap((topic) => topic.words);
    expect(words.filter((word) => looksBack(list(word, 'job')))).toEqual([]);
  });
});

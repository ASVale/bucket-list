import { AVATARS, DEFAULT_AVATAR } from '@/core/rewards/catalogue/avatars';

import { inked, inks, uninked } from '../inks';
import { avatarIds, drawings, loadArt, paperOf, peekArt, resolveAvatarId } from '../registry';

const catalogueIds = AVATARS.map((avatar) => avatar.id);

// Jest here cannot run a dynamic `import()`, so each loader is swapped for a
// `require` of the very file it names. The registry's own table, the real
// drawings and the real caching are still what is tested.
const files = new Map<string, string>();
beforeAll(() => {
  for (const [id, drawing] of Object.entries(drawings)) {
    const file = /\.\/art\/(\w+)/.exec(drawing.load.toString())?.[1];
    if (!file) throw new Error(`${id}: loader does not name a file in ./art`);
    files.set(id, file);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    drawing.load = () => Promise.resolve().then(() => require(`../art/${file}`));
  }
});

describe('avatar registry', () => {
  it('has a drawing for every avatar in the catalogue, and no others', () => {
    expect([...avatarIds].sort()).toEqual([...catalogueIds].sort());
  });

  it('can fetch every drawing', async () => {
    const fetched = await Promise.all(catalogueIds.map((id) => loadArt(id)));
    fetched.forEach((art) => expect(art).toBeTruthy());
    expect(new Set(fetched).size).toBe(catalogueIds.length);
    catalogueIds.forEach((id) => expect(peekArt(id)).toBeDefined());
    // One file each: no two avatars share a drawing.
    expect(new Set(files.values()).size).toBe(catalogueIds.length);
  });

  it('fetches a drawing once however often it is asked for', async () => {
    const [first, second] = await Promise.all([loadArt('fox-in-wellies'), loadArt('fox-in-wellies')]);
    expect(first).toBe(second);
  });

  it('falls back to the default avatar for an id it does not know', () => {
    expect(avatarIds).toContain(DEFAULT_AVATAR);
    expect(resolveAvatarId('no-such-animal')).toBe(DEFAULT_AVATAR);
    expect(resolveAvatarId(undefined)).toBe(DEFAULT_AVATAR);
    expect(resolveAvatarId(null)).toBe(DEFAULT_AVATAR);
    expect(resolveAvatarId('toString')).toBe(DEFAULT_AVATAR);
    expect(resolveAvatarId('heron-with-binoculars')).toBe('heron-with-binoculars');
    expect(paperOf('no-such-animal')).toBe(paperOf(DEFAULT_AVATAR));
  });

  it('refuses to fetch a drawing that does not exist', async () => {
    await expect(loadArt('no-such-animal')).rejects.toThrow();
  });

  it('knows every roundel colour without fetching anything', () => {
    catalogueIds.forEach((id) => expect(paperOf(id)).toMatch(/^#[0-9A-F]{6}$/));
  });
});

describe('inks', () => {
  it('gives a drawing every tin plus its own paper', () => {
    expect(inked('#ABCDEF')).toMatchObject({ ...inks, paper: '#ABCDEF' });
  });

  it('fills every tin with one colour for a locked avatar', () => {
    const blank = uninked('#C6BEAB');
    expect(Object.keys(blank).sort()).toEqual([...Object.keys(inks), 'paper'].sort());
    expect(new Set(Object.values(blank))).toEqual(new Set(['#C6BEAB']));
  });
});

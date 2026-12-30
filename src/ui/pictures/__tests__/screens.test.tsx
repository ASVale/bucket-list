import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { ItemPicture } from '@/core';
import { Sticker } from '@/forms/sticker-album/Sticker';
import * as pictures from '@/services/pictures';
import { useSettings } from '@/state/settings';
import { useStore } from '@/state/store';
import { useItem } from '@/state/useList';

import { ItemObject } from '../../together/objects/ItemObject';
import { PictureEntry, PictureOffer } from '../PictureEntry';
import PictureScreen from '../PictureScreen';
import ViewerScreen from '../ViewerScreen';
import { cutShape, pictureWords } from '../words';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
let mockAt: { id: string; itemId: string; visit?: string } = { id: 'pubs', itemId: 'the-harp' };
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockAt }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
jest.mock('@/forms/sticker-album/HoloFoil', () => ({ HoloFoil: () => null }));
jest.mock('@/theme/loading', () => ({ useFontsReady: () => true, useObjectFonts: () => true }));
jest.mock('../../sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('../../layout', () => ({ useLayout: () => ({ size: 'compact', width: 393, height: 852, landscape: false, gutter: 16 }) }));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}), usePinchGesture: () => ({}), useTapGesture: () => ({}), useSimultaneousGestures: () => ({}),
}));
jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: { View },
    Easing: { quad: 0, out: () => 0 },
    FadeInDown: { duration: () => undefined },
    useReducedMotion: () => true,
    useSharedValue: (first: number) => {
      const kept = useRef(first);
      return { value: kept.current, get: () => kept.current, set: (to: number) => void (kept.current = to) };
    },
    useAnimatedStyle: (style: () => object) => style(),
    withTiming: (to: number) => to,
  };
});
jest.mock('@/services/pictures', () => ({
  ...jest.requireActual('../../../services/pictures/darkroom'),
  NoRoomError: class extends Error {},
  hasCamera: () => true,
  openPhoneSettings: jest.fn(),
  takePicture: jest.fn(),
  choosePicture: jest.fn(),
  bringIn: jest.fn(),
  keepPicture: jest.fn(),
  forgetPictures: jest.fn(async () => {}),
  discardPicture: jest.fn(),
  readPicture: jest.fn(async () => null),
  findPicture: jest.fn(async (id: string, part: string) => `file:///${id}.${part}.jpg`),
}));
jest.mock('@/services/pictures/shelf', () => ({
  peek: (id: string, part: string) => (id.startsWith('0') ? null : `file:///${id}.${part}.jpg`),
  read: async () => null,
}));

const service = jest.mocked(pictures);
const made = (letter: string): ItemPicture => ({
  id: letter.repeat(32), width: 1280, height: 960, crop: { x: 0.125, y: 0, side: 1 }, addedAt: '2026-12-29T12:00:00.000Z',
});
const store = useStore.getState;
const entry = () => store().trackers[mockAt.id]!.entries[mockAt.itemId];
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const give = (letter: string) => store().setPictures(mockAt.id, mockAt.itemId, [made(letter)]);
const sources = () => JSON.stringify(screen.toJSON()).match(/file:\/\/\/[^"]+|"testUri"/g) ?? [];

beforeEach(() => {
  jest.clearAllMocks();
  mockAt = { id: 'pubs', itemId: 'the-harp' };
  store().eraseAll();
  useStore.setState({ hydrated: true });
  // It comes with a drawing. These start from a thing that has nothing.
  store().setPictures('pubs', 'the-harp', []);
  useSettings.getState().reset();
  service.choosePicture.mockResolvedValue({ kind: 'picked', chosen: { uri: 'cache://chosen' } });
  service.bringIn.mockResolvedValue({ uri: 'cache://negative', width: 1280, height: 960 });
  service.keepPicture.mockResolvedValue(made('a'));
});

function OnCard() {
  const found = useItem(mockAt.id, mockAt.itemId)!;
  return <PictureEntry collection={found.list.collection} item={found.item} />;
}
function OnTick() {
  const found = useItem(mockAt.id, mockAt.itemId)!;
  return <PictureOffer list={found.list} item={found.item} />;
}

describe('a drawing that came with an example', () => {
  beforeEach(() => {
    mockAt = { id: 'fells', itemId: 'haystacks' };
  });

  it('is said to be one, and not a picture somebody added', async () => {
    await render(<ViewerScreen />);
    expect(screen.getByText('Drawn for the example')).toBeTruthy();
    expect(screen.queryByText(/^Added/)).toBeNull();
  });

  it('can be taken off, and is not called deleted from the device', async () => {
    await render(<PictureScreen />);
    await press('Take it off');
    expect(screen.getByText(/a drawing that came with the example/)).toBeTruthy();
    await press('Take it off');
    expect(entry()?.pictures).toBeUndefined();
  });
});

describe('giving something a picture', () => {
  it('chooses, cuts and keeps one', async () => {
    await render(<PictureScreen />);
    expect(service.choosePicture).not.toHaveBeenCalled();
    await press('Choose one you have');
    expect(screen.getByLabelText(/under the cutter/)).toBeTruthy();
    expect(screen.getByLabelText('The Harp with your picture on it')).toBeTruthy();
    await press('Closer');
    await press('Move the picture left');
    await press('Cut it out and keep it');
    const [negative, crop, options] = service.keepPicture.mock.calls[0]!;
    expect(negative).toMatchObject({ uri: 'cache://negative' });
    expect(crop.side).toBeCloseTo(1 / 1.2);
    expect(crop.x).toBeGreaterThan(0.125);
    expect(options).toEqual({ replacing: undefined, again: false });
    expect(entry()?.pictures).toEqual([made('a')]);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('says plainly that the camera was refused, and carries on without it', async () => {
    service.takePicture.mockResolvedValue({ kind: 'refused', ask: false });
    await render(<PictureScreen />);
    await press('Take one now');
    expect(screen.getByText('The camera is not allowed')).toBeTruthy();
    await press('Open settings');
    expect(service.openPhoneSettings).toHaveBeenCalled();
    await press('Take one now');
    await press('Choose a picture');
    expect(screen.queryByText('The camera is not allowed')).toBeNull();
    expect(screen.getByLabelText(/under the cutter/)).toBeTruthy();
  });

  it.each([['too-big', /too big/], ['unreadable', /could not be opened/]] as const)('says what is wrong with one that is %s', async (why, words) => {
    service.bringIn.mockRejectedValue(new pictures.PictureError(why));
    await render(<PictureScreen />);
    await press('Choose one you have');
    expect(screen.getByText(words)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Choose one you have' })).toBeTruthy();
  });

  it('changes nothing when it cannot be kept, or when it is closed', async () => {
    service.keepPicture.mockRejectedValue(new Error('disk full'));
    const page = await render(<PictureScreen />);
    await press('Choose one you have');
    await press('Cut it out and keep it');
    expect(screen.getByText(/could not be kept/)).toBeTruthy();
    expect(entry()?.pictures).toBeUndefined();
    await page.unmount();
    expect(service.discardPicture).toHaveBeenCalledWith('cache://negative');
  });

  it('moves the one it has, and takes it off after asking', async () => {
    give('b');
    await render(<PictureScreen />);
    expect(screen.getByRole('button', { name: 'Leave it as it is' })).toBeTruthy();
    await press('Closer');
    await press('Cut it again');
    expect(service.keepPicture.mock.calls[0]![2]).toEqual({ replacing: made('b'), again: true });
    await press('Take it off');
    expect(entry()?.pictures).toHaveLength(1);
    await press('Take it off');
    expect(entry()?.pictures).toBeUndefined();
  });
});

describe('on the card', () => {
  it('has a place for one, and then the picture itself', async () => {
    await render(<OnCard />);
    await press(/Give The Harp a picture\. It gets printed on the mat/);
    expect(mockRouter.push).toHaveBeenCalledWith('/list/pubs/picture/the-harp');
    await act(async () => give('b'));
    const box = screen.getByRole('button', { name: 'Move or change the picture of The Harp' }).parent!.parent!;
    await fireEvent(box, 'layout', { nativeEvent: { layout: { width: 320 } } });
    await fireEvent.press(screen.getByLabelText('Picture of The Harp'));
    expect(mockRouter.push).toHaveBeenLastCalledWith('/list/pubs/picture/the-harp/view');
  });
});

describe('as it is ticked', () => {
  it('offers once, in the words for that list, and never again', async () => {
    const first = await render(<OnTick />);
    expect(screen.getByText('Snap the sign')).toBeTruthy();
    expect(entry()?.pictureOffered).toBe(true);
    await first.unmount();
    await render(<OnTick />);
    expect(screen.queryByText('Snap the sign')).toBeNull();
  });

  it('does not offer when it is switched off, or when there is one', async () => {
    useSettings.getState().setOfferPictures(false);
    const off = await render(<OnTick />);
    expect(screen.toJSON()).toBeNull();
    expect(entry()?.pictureOffered).toBeUndefined();
    await off.unmount();
    useSettings.getState().setOfferPictures(true);
    give('b');
    await render(<OnTick />);
    expect(screen.toJSON()).toBeNull();
  });

  it('has its own words for a ground and a dish', () => {
    const of = (id: string) => {
      const list = store().lists[id]!;
      return [pictureWords(list, list.items[0] as never).snap, cutShape(list, list.items[0] as never)];
    };
    expect(of('grounds')).toEqual(['Snap the ground', 'square']);
    expect(of('recipes')[0]).toBe('Snap the dish');
    expect(of('books')).toEqual(['Give it a picture', 'square']);
  });
});

it('shows it large, and says when there is none', async () => {
  const none = await render(<ViewerScreen />);
  expect(screen.getByText(/no picture here/)).toBeTruthy();
  await none.unmount();
  give('b');
  await render(<ViewerScreen />);
  expect(screen.getByLabelText('Picture of The Harp')).toBeTruthy();
  expect(sources()).toEqual([`file:///${'b'.repeat(32)}.whole.jpg`]);
  await press('Closer');
  await press('Close the picture');
  expect(mockRouter.back).toHaveBeenCalled();
});

describe('on the object itself', () => {
  const item = (letter?: string) => {
    const list = store().lists.grounds!;
    return { ...list.items[0]!, status: 'done' as const, ...(letter && { picture: made(letter) }) };
  };
  it('is printed on the sticker from the small copy, and the drawing comes back without it', async () => {
    const page = await render(<Sticker item={item('b')} position={1} width={100} height={130} />);
    expect(sources()).toEqual([`file:///${'b'.repeat(32)}.small.jpg`]);
    const printed = JSON.stringify(screen.toJSON());
    await page.rerender(<Sticker item={item()} position={1} width={100} height={130} />);
    expect(sources()).toEqual([]);
    const drawn = JSON.stringify(screen.toJSON());
    expect(drawn).not.toBe(printed);
    // The file has gone from the device: the same as never having had one.
    await page.rerender(<Sticker item={item('0')} position={1} width={100} height={130} />);
    expect(JSON.stringify(screen.toJSON())).toBe(drawn);
  });

  it.each(['pubs', 'grounds'])('and on the small ones for %s', async (id) => {
    // A ground's picture is printed on its sticker, for whoever keeps them in the album.
    const list = { ...store().lists[id]!, ...(id === 'grounds' && { formId: 'sticker-album' as const }) };
    const one = { ...list.items[0]!, status: 'done' as const };
    const page = await render(<ItemObject collection={list} item={one} room={{ width: 200, height: 200 }} plain />);
    expect(sources()).toEqual([]);
    await page.rerender(<ItemObject collection={list} item={{ ...one, picture: made('b') }} room={{ width: 200, height: 200 }} plain />);
    expect(sources()).toEqual([`file:///${'b'.repeat(32)}.small.jpg`]);
  });
});

describe('a picture from a later visit', () => {
  const visits = () => entry()?.visits ?? [];
  beforeEach(() => {
    // Done in the example, and not gone back to there.
    mockAt = { id: 'pubs', itemId: 'lamb-and-flag' };
    store().tick(mockAt.id, mockAt.itemId);
    expect(visits()).toEqual([]);
    const visit = store().addVisit(mockAt.id, mockAt.itemId, { at: '2026-03-01T12:00:00.000Z', note: 'Quieter' })!;
    mockAt = { ...mockAt, visit };
  });

  it('goes with that visit and leaves the thing’s own picture alone', async () => {
    give('b');
    await render(<PictureScreen />);
    await act(async () => press('Choose one you have'));
    await act(async () => press('Cut it out and keep it'));
    expect(visits()).toEqual([expect.objectContaining({ note: 'Quieter', picture: made('a') })]);
    expect(entry()?.pictures).toEqual([made('b')]);
  });

  it('comes off without taking the visit with it', async () => {
    store().editVisit(mockAt.id, mockAt.itemId, mockAt.visit!, { picture: made('c') });
    await render(<PictureScreen />);
    await act(async () => press('Take it off'));
    await act(async () => press('Take it off'));
    expect(visits()).toEqual([expect.not.objectContaining({ picture: expect.anything() })]);
  });

  it('is what the large view shows, and a visit that has gone shows nothing of the thing’s own', async () => {
    give('b');
    store().editVisit(mockAt.id, mockAt.itemId, mockAt.visit!, { picture: made('c') });
    const { unmount } = await render(<ViewerScreen />);
    expect(sources().join()).toContain('c'.repeat(32));
    await unmount();
    store().removeVisit(mockAt.id, mockAt.itemId, mockAt.visit!);
    await render(<ViewerScreen />);
    expect(screen.getByText('There is no picture here. It may have been taken off.')).toBeTruthy();
    await render(<PictureScreen />);
    expect(screen.getByText('This card is blank')).toBeTruthy();
  });
});

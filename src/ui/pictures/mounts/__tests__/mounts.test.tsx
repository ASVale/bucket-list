import { render, screen } from '@testing-library/react-native';

import type { FormId, ItemView } from '@/core';
import { formFonts } from '@/theme/fonts';

import { MountedPhoto, MOUNTS, mountSize } from '..';

jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: 'View' }, useAnimatedStyle: () => ({}) }));
jest.mock('@/theme/loading', () => ({ useFontsReady: () => true }));

const item: ItemView = { id: 'helvellyn', title: 'Helvellyn by Striding Edge', status: 'done', doneAt: '2026-05-04', facts: { heightM: 950 } } as ItemView;
const forms = Object.keys(MOUNTS) as FormId[];

it('has one for each of the eleven', () => expect(forms).toHaveLength(11));

it.each(forms)('%s: only lettering the form loads, inside its room, with the photograph in it', async (id) => {
  for (const name of MOUNTS[id]!.fonts) expect(formFonts[id]).toContain(name);
  for (const room of [{ width: 128, height: 152 }, { width: 540, height: 464 }]) {
    const size = mountSize(id, room);
    expect(size.width).toBeLessThanOrEqual(room.width);
    expect(size.height).toBeLessThanOrEqual(room.height + 1);
    const page = await render(<MountedPhoto formId={id} item={item} art={{ source: { uri: 'file:///mine.jpg' } }} room={room} />);
    const drawn = JSON.stringify(screen.toJSON());
    expect(drawn).toContain('file:///mine.jpg');
    for (const [, face] of drawn.matchAll(/"fontFamily":"([^"]+)"/g)) expect(MOUNTS[id]!.fonts).toContain(face);
    await page.unmount();
  }
});

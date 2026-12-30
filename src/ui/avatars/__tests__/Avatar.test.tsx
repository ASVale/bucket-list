import { render, screen } from '@testing-library/react-native';

import { AVATARS, DEFAULT_AVATAR } from '@/core/rewards/catalogue/avatars';

import { Avatar } from '../Avatar';
import { block } from '../inks';
import { paperOf } from '../registry';

const nameOf = (id: string) => AVATARS.find((avatar) => avatar.id === id)?.name ?? '';

describe('<Avatar>', () => {
  it('is one image, named after the animal', async () => {
    await render(<Avatar id="fox-in-wellies" size={40} />);
    const image = screen.getByLabelText('Fox in wellies');
    expect(image.props.accessibilityRole).toBe('image');
  });

  it('shows its own colour at once, before any drawing has arrived', async () => {
    await render(<Avatar id="toad-with-umbrella" size={40} />);
    expect(screen.getByLabelText(nameOf('toad-with-umbrella'))).toHaveStyle({
      width: 40,
      height: 40,
      backgroundColor: paperOf('toad-with-umbrella'),
    });
  });

  it('does not give a locked avatar away', async () => {
    await render(<Avatar id="phoenix-in-cardigan" size={64} locked />);
    expect(screen.queryByLabelText(nameOf('phoenix-in-cardigan'))).toBeNull();
    expect(screen.getByLabelText('An avatar not yet unlocked')).toHaveStyle({
      backgroundColor: block.ground,
    });
  });

  it('shows the default avatar for an id it does not know', async () => {
    await render(<Avatar id="no-such-animal" size={40} />);
    expect(screen.getByLabelText(nameOf(DEFAULT_AVATAR))).toBeTruthy();
  });

  it('keeps its outer size when it has a ring', async () => {
    await render(<Avatar id="fox-in-wellies" size={100} ring="#FFE14D" />);
    expect(screen.getByLabelText('Fox in wellies')).toHaveStyle({
      width: 100,
      height: 100,
      backgroundColor: '#FFE14D',
    });
  });
});

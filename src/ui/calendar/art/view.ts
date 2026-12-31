/** The view over the sill, for a month with no picture of the person's own: flat shapes, and each month's own weather. */
import { mix, seeded } from './things';

const SKY = [['#C9D6DC', '#E9EEEC'], ['#B9CBD6', '#EDE7DC'], ['#A9CDD9', '#F1EBD2'], ['#9CCBE0', '#F3EFD8'], ['#8CC5E3', '#E8F1DE'], ['#7FC0E6', '#FBEFC8'], ['#74BCE8', '#FFF0C0'], ['#8CC3DE', '#FFE7B0'], ['#A5C6D2', '#FBDDAA'], ['#B4BEC4', '#F4CF9C'], ['#A6B0B8', '#DDD6C8'], ['#3C4F73', '#8799B0']] as const;
/** The far hills, the near ones, and the field. */
const HILLS = [['#B9C7BF', '#E8ECE6', '#F6F7F2'], ['#A9B7A2', '#8FA184', '#76896B'], ['#A7BE92', '#8CAB73', '#6F9159'], ['#A5C98A', '#86B565', '#69994B'], ['#9CC97E', '#78B057', '#5A9440'], ['#92C274', '#6EA94F', '#52893B'], ['#A7C072', '#D0BC5C', '#6F9443'], ['#B3BC6C', '#DDBB56', '#8A9545'], ['#B9B06A', '#C99F4C', '#86853F'], ['#B8935A', '#B27340', '#7E6A3A'], ['#9A9078', '#857658', '#665B45'], ['#8FA0B4', '#C9D4DE', '#EEF2F4']] as const;
const LEAVES = [null, null, '#C9D98B', '#F2B8C8', '#7FB556', '#5E9A41', '#568F3C', '#5F8A38', '#C7A03A', '#C8662B', '#A9522B', null] as const;

/** How deep the sill is at the foot of it. */
export const SILL = 20;

const [JANUARY, APRIL, DECEMBER] = [0, 3, 11];
const n = (value: number) => Math.round(value * 10) / 10;

/** The inside of an `<svg>` w by h. `month` is 1 to 12. */
export function viewOf(month: number, w: number, h: number): string {
  const at = month - 1;
  const sky = SKY[at]!;
  const [far, near, field] = HILLS[at]!;
  const leaf = LEAVES[at];
  const random = seeded(month * 77);
  const k = h / 200;

  let weather = '';
  if (at === JANUARY || at === DECEMBER) {
    for (let i = 0; i < 34; i++) weather += `<circle cx="${n(random() * w)}" cy="${n(random() * h * 0.8)}" r="${n(1 + random() * 1.6)}" fill="#fff" opacity=".85"/>`;
  }
  if (at === APRIL) {
    const drops = [[0.04, 0.3], [0.3, 0.16], [0.5, 0.4], [0.16, 0.46], [0.64, 0.12]].map(([x, y]) => `M${n(w * x!)} ${n(h * y!)}l-6 18`);
    weather = `<path d="${drops.join('')}" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>`;
  }

  const [x, y] = [w * 0.8, h * 0.74];
  let crown = '';
  if (leaf) {
    for (let i = 0; i < 9; i++) {
      crown += `<circle cx="${n(x + (random() - 0.5) * 52 * k)}" cy="${n(y - (58 + (random() - 0.5) * 38) * k)}" r="${n((13 + random() * 8) * k)}" fill="${i % 3 ? leaf : mix(leaf, '#ffffff', 0.2)}"/>`;
    }
  }
  /** A branch: from so far off the foot of the tree, and which way it goes. */
  const branch = (dx: number, up: number, by: number, rise: number) => `M${n(x + dx * k)} ${n(y - up * k)}l${n(by * k)} ${n(-rise * k)}`;
  const tree = `<path d="${branch(0, 0, 1, 44)}${branch(0, 26, -16, 26)}${branch(0, 32, 17, 28)}${branch(1, 42, -5, 34)}${branch(-9, 40, -14, 8)}${branch(10, 48, 14, 7)}" stroke="#5A4030" stroke-width="${n(4.4 * k)}" stroke-linecap="round" fill="none"/>${crown}`;
  const light = at === DECEMBER
    ? `<circle cx="${n(w * 0.24)}" cy="${n(h * 0.24)}" r="${n(17 * k)}" fill="#F6EFD2"/>`
    : `<circle cx="${n(w * (0.16 + at * 0.05))}" cy="${n(h * (at > 3 && at < 9 ? 0.2 : 0.36))}" r="${n(19 * k)}" fill="#FFF7D8"/>`;
  const swathes = at > 5 && at < 9
    ? `<path d="M${n(w * 0.1)} ${n(h * 0.7)}L${n(w * 0.3)} ${n(h * 0.61)}M${n(w * 0.24)} ${n(h * 0.72)}L${n(w * 0.4)} ${n(h * 0.63)}M${n(w * 0.38)} ${n(h * 0.74)}L${n(w * 0.5)} ${n(h * 0.66)}" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>`
    : '';
  const P = (px: number, py: number) => `${n(w * px)} ${n(h * py)}`;
  return `<defs><linearGradient id="~s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".8" stop-color="${sky[1]}"/></linearGradient></defs><rect width="${n(w)}" height="${n(h)}" fill="url(#~s)"/>${light}`
    + `<path d="M${P(0, 0.56)}Q${P(0.16, 0.4)} ${P(0.34, 0.5)}T${P(0.7, 0.44)}T${P(1, 0.52)}V${n(h)}H0Z" fill="${far}"/>`
    + `<path d="M${P(0, 0.66)}Q${P(0.22, 0.56)} ${P(0.46, 0.66)}T${P(1, 0.6)}V${n(h)}H0Z" fill="${near}"/>${swathes}${tree}`
    + `<path d="M${P(0, 0.78)}Q${P(0.3, 0.7)} ${P(0.58, 0.77)}T${P(1, 0.74)}V${n(h)}H0Z" fill="${field}"/>${weather}`
    + `<path d="M0 ${n(h - SILL)}H${n(w)}V${n(h)}H0Z" fill="#E9DCC0"/><path d="M0 ${n(h - SILL)}H${n(w)}" stroke="#FFF9E8" stroke-width="2"/><path d="M0 ${n(h - 6)}H${n(w)}V${n(h)}H0Z" fill="#B9A57C"/>`;
}

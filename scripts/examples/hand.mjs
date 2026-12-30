// The hand the example pictures are drawn in: one box of paints, one brush,
// light from the upper left, and the same rough edge and paper under all of them.

export const SIDE = 720;

/** The box of paints. */
export const c = {
  ink: '#26303F', navy: '#1F4560', blue: '#2F6F95', mid: '#5E9FB8', sky: '#A8D1D8', pale: '#D5E8E3',
  teal: '#2B7D80', sea: '#4FA5A4', foam: '#EAF5EE',
  cream: '#F7EBD2', paper: '#EFDDBB', sand: '#E8CB98', ochre: '#DFA343', amber: '#C97B28', rust: '#BC5736', brick: '#94402F',
  rose: '#E7A48C', red: '#C8402F', plum: '#5B3245', brown: '#6B4430', wood: '#9A6440', dark: '#3A2A26',
  leaf: '#7F9247', moss: '#4F6B3F', pine: '#2F4B3C', lime: '#B5B95A', stone: '#A9A596', slate: '#6D7680', white: '#FFF9EC',
};

/** Numbers that look like chance and are the same every time. */
export function dice(seed) {
  let a = seed * 2654435761;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (low, high) => low + next() * (high - low);
  return { next, between, one: (from) => from[Math.floor(next() * from.length)] };
}

const f = (n) => Math.round(n * 10) / 10;
export const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
export const line = (d, stroke, width, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const box = (x, y, w, h, fill, more = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" ${more}/>`;
export const oval = (x, y, rx, ry, fill, more = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${more}/>`;
export const group = (inside, more = '') => `<g ${more}>${[inside].flat(9).join('')}</g>`;
/** Inside this shape only. */
let clips = 0;
export const within = (d, inside) => {
  const id = `clip${clips++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${[inside].flat(9).join('')}</g>`;
};
/** Edges as a loaded brush leaves them. */
export const brushed = (inside) => group(inside, 'filter="url(#brush)"');
/** The brush running out of paint: `inside` broken up by the paper. */
export const dry = (inside, along = 'across') => group(inside, `filter="url(#dry-${along})"`);
/** A shadow or a glow, mixed into what is under it. */
export const shade = (inside, much = 0.3) => group(inside, `opacity="${much}" style="mix-blend-mode:multiply"`);
export const glow = (inside, much = 0.5) => group(group(inside, 'filter="url(#soft)"'), `opacity="${much}" style="mix-blend-mode:screen"`);

/** A leaf or a petal, pointing `turn` degrees from upright. */
export const leaf = (x, y, long, wide, turn, fill) =>
  path(`M0 0C${f(-wide)} ${f(-long * 0.35)} ${f(-wide * 0.6)} ${f(-long * 0.8)} 0 ${f(-long)}C${f(wide * 0.6)} ${f(-long * 0.8)} ${f(wide)} ${f(-long * 0.35)} 0 0Z`, fill, `transform="translate(${f(x)} ${f(y)}) rotate(${f(turn)})"`);

/** Something round that nobody drew with a compass. */
export function lump(roll, x, y, rx, ry, fill, bumps = 9, rough = 0.16) {
  const points = Array.from({ length: bumps }, (_, i) => {
    const turn = (i / bumps) * Math.PI * 2;
    const out = 1 + roll.between(-rough, rough);
    return [x + Math.cos(turn) * rx * out, y + Math.sin(turn) * ry * out];
  });
  const mid = (a, b) => `${f((a[0] + b[0]) / 2)} ${f((a[1] + b[1]) / 2)}`;
  const d = points.map((point, i) => `Q${f(point[0])} ${f(point[1])} ${mid(point, points[(i + 1) % bumps])}`).join('');
  return path(`M${mid(points[bumps - 1], points[0])}${d}Z`, fill);
}

/** A ridge from side to side, filled down to the foot of the picture. */
export const land = (points, fill, foot = SIDE) => {
  const [first, ...rest] = points;
  return path(`M${first.join(' ')}${rest.map((p) => `L${p.join(' ')}`).join('')}V${foot}H${first[0]}Z`, fill);
};

/** Short strokes of a brush laid over an area, for water, grass and a crowd. */
export function strokes(roll, many, [x, y, w, h], colours, { long = [20, 60], wide = [2, 5], turn = [0, 0] } = {}) {
  return Array.from({ length: many }, () => {
    const [px, py] = [roll.between(x, x + w), roll.between(y, y + h)];
    const near = h ? (py - y) / h : 1;
    const length = roll.between(...long) * (0.45 + near * 0.75);
    const angle = (roll.between(...turn) * Math.PI) / 180;
    return line(`M${f(px)} ${f(py)}l${f(Math.cos(angle) * length)} ${f(Math.sin(angle) * length)}`, roll.one(colours), f(roll.between(...wide) * (0.5 + near * 0.7)));
  }).join('');
}

/** The finished sheet: the drawing, then the paper and the light over it. */
export function sheet(drawing) {
  const noise = (id, base, seed, more) => `<filter id="${id}" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${base}" numOctaves="3" seed="${seed}" result="n"/>${more}</filter>`;
  const thin = '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -11 6.4" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}" viewBox="0 0 ${SIDE} ${SIDE}">
<defs>
${noise('brush', '0.035', 4, '<feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G"/>')}
${noise('dry-across', '0.012 0.16', 9, thin)}
${noise('dry-down', '0.16 0.012', 9, thin)}
${noise('dry-all', '0.07', 9, thin)}
${noise('tooth', '0.75', 2, '<feColorMatrix type="matrix" values="0.5 0.5 0 0 0  0.5 0.5 0 0 0  0.5 0.5 0 0 0  0 0 0 0 1"/>')}
${noise('wash', '0.006', 7, '<feColorMatrix type="matrix" values="0.8 0 0 0 0.1  0.8 0 0 0 0.1  0.8 0 0 0 0.1  0 0 0 0 1"/>')}
<filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="42"/></filter>
<radialGradient id="light" cx="0.3" cy="0.2" r="1"><stop offset="0" stop-color="#FFE9BE" stop-opacity="0.34"/><stop offset="0.55" stop-color="#FFE9BE" stop-opacity="0"/><stop offset="1" stop-color="#2A2440" stop-opacity="0.26"/></radialGradient>
</defs>
<rect width="${SIDE}" height="${SIDE}" fill="${c.paper}"/>
<g transform="translate(-9 -9) scale(1.025)">${drawing}</g>
<rect width="${SIDE}" height="${SIDE}" filter="url(#wash)" opacity="0.3" style="mix-blend-mode:soft-light"/>
<rect width="${SIDE}" height="${SIDE}" filter="url(#tooth)" opacity="0.38" style="mix-blend-mode:soft-light"/>
<rect width="${SIDE}" height="${SIDE}" fill="url(#light)"/>
</svg>`;
}

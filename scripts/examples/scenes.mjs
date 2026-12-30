// The twelve example pictures: places, food and a book, all made up. Each is
// drawn to be read at the size of a stamp first, and looked into second.
import { box, brushed, c, dice, dry, glow, group, land, leaf, line, lump, oval, path, shade, sheet, strokes, within } from './hand.mjs';

const many = (count, make) => Array.from({ length: count }, (_, i) => make(i)).join('');

/** A pint of something brown, `h` high, standing at x, y. */
function pint(x, y, h, beer, light) {
  const [t, b] = [h * 0.27, h * 0.2];
  const glass = `M${x - t} ${y - h}L${x - t * 1.04} ${y - h * 0.7}L${x - b} ${y}Q${x} ${y + h * 0.06} ${x + b} ${y}L${x + t * 1.04} ${y - h * 0.7}L${x + t} ${y - h}Z`;
  return [
    shade(oval(x + h * 0.2, y + 4, h * 0.42, h * 0.075, c.dark), 0.4),
    path(glass, beer),
    within(glass, [
      box(x - t * 0.8, y - h, t * 0.45, h, light, 'opacity="0.75"'),
      box(x + t * 0.45, y - h, t * 0.7, h, c.dark, 'opacity="0.22"'),
      path(`M${x - t * 1.2} ${y - h}H${x + t * 1.2}V${y - h * 0.83}Q${x + t * 0.5} ${y - h * 0.77} ${x} ${y - h * 0.82}T${x - t * 1.2} ${y - h * 0.81}Z`, c.cream),
    ]),
    oval(x, y - h, t, h * 0.05, c.white),
    line(`M${x - t * 0.74} ${y - h * 0.68}L${x - b * 0.72} ${y - h * 0.14}`, c.white, h * 0.022, 'opacity="0.75"'),
  ].join('');
}

function harbour() {
  const roll = dice(11);
  const houses = [[-20, 96, 176, c.cream, c.slate], [76, 84, 214, c.rose, c.brick], [160, 104, 168, c.white, c.slate], [264, 80, 200, c.ochre, c.brick], [344, 92, 160, c.pale, c.slate], [436, 84, 186, c.cream, c.brick]];
  const boat = (x, y, s, hull, trim) => group([
    shade(path('M-92 26Q0 52 96 24L70 62Q0 74 -66 60Z', c.ink), 0.45),
    path('M-100 -18Q-30 -2 104 -30L74 34Q0 46 -70 32Z', hull), path('M-100 -18Q-30 -2 104 -30L100 -18Q-20 10 -95 -6Z', trim),
    box(-34, -58, 50, 48, c.white), box(-40, -66, 62, 10, trim), box(-25, -49, 13, 17, c.navy), box(-6, -49, 13, 17, c.navy),
    line('M36 -16V-150', c.brown, 5), line('M36 -146L92 -30M36 -146L-94 -22', c.ink, 1.6), path('M40 -140L74 -128L40 -116Z', c.red),
  ], `transform="translate(${x} ${y}) scale(${s})"`);
  return [
    box(0, 0, 720, 400, c.sky),
    brushed([lump(roll, 150, 86, 190, 50, c.pale, 12), lump(roll, 470, 62, 230, 42, c.white, 13), lump(roll, 610, 150, 150, 32, c.pale, 11), lump(roll, 330, 142, 130, 22, c.white, 10)]),
    dry(box(0, 20, 720, 190, c.mid, 'opacity="0.5"')),
    brushed([land([[0, 270], [120, 236], [300, 250], [470, 230], [560, 262], [720, 300]], c.moss, 420), land([[0, 300], [200, 272], [420, 290], [590, 300], [720, 330]], c.leaf, 420)]),
    brushed(houses.map(([x, w, h, wall, roof], i) => [
      box(x, 402 - h + 40, w, h, wall), box(x + w * 0.68, 402 - h + 40, w * 0.32, h, c.ink, 'opacity="0.13"'),
      path(`M${x - 5} ${446 - h}L${x + w / 2} ${402 - h}L${x + w + 5} ${446 - h}Z`, roof), box(x + w * 0.66, 398 - h, 13, 30, c.brick),
      many(2, (row) => many(2, (col) => box(x + 15 + col * (w * 0.46), 470 - h + row * 50, 17, 26, (row + col + i) % 4 ? c.navy : c.amber))),
    ])),
    // The lighthouse at the end of the wall
    brushed([
      path('M588 404L602 176H650L664 404Z', c.white),
      within('M588 404L602 176H650L664 404Z', [box(570, 226, 110, 46, c.red), box(570, 318, 110, 46, c.red), box(638, 170, 40, 240, c.ink, 'opacity="0.18"')]),
      box(594, 164, 64, 14, c.ink), box(607, 126, 38, 38, c.ochre), box(624, 126, 4, 38, c.ink), path('M600 128L626 96L652 128Z', c.red), line('M626 98V82', c.ink, 4),
      box(-10, 400, 740, 44, c.stone), box(-10, 398, 740, 10, c.paper), many(17, (i) => box(i * 44 - 4, 414 + (i % 2) * 11, 32, 5, c.slate, 'opacity="0.55"')),
    ]),
    box(0, 440, 720, 280, c.teal), box(0, 440, 720, 46, c.navy, 'opacity="0.5"'),
    dry([box(60, 446, 70, 120, c.rose), box(168, 446, 80, 100, c.cream), box(270, 446, 60, 118, c.ochre), box(604, 446, 44, 190, c.white), box(606, 480, 40, 34, c.red), box(606, 560, 40, 30, c.red)]),
    strokes(roll, 120, [-30, 460, 740, 250], [c.sea, c.mid, c.navy, c.pale], { long: [24, 74], wide: [2, 6] }),
    brushed([boat(500, 540, 0.8, c.blue, c.white), boat(210, 606, 1.32, c.red, c.cream)]),
    strokes(roll, 24, [80, 664, 300, 40], [c.foam, c.sea], { long: [30, 70], wide: [3, 5] }),
    brushed([[120, 176], [392, 118], [452, 186]].map(([x, y]) => line(`M${x} ${y}q14 -16 24 0q12 -14 26 -3`, c.ink, 4))),
  ];
}

function square() {
  const roll = dice(23);
  const fronts = [[-16, 158, 366, c.ochre], [142, 148, 410, c.rose], [290, 164, 380, c.cream], [454, 138, 424, c.amber], [592, 150, 372, c.rose]];
  const parasol = (x, y, s, colour) => group([
    line('M0 0V-112', c.dark, 6), path('M-86 -100Q-40 -158 0 -164Q44 -158 88 -100Q66 -90 44 -100Q22 -89 0 -100Q-22 -89 -44 -100Q-66 -90 -86 -100Z', colour),
    path('M0 -164Q44 -158 88 -100Q66 -90 44 -100Q36 -146 0 -164Z', c.ink, 'opacity="0.2"'), path('M0 -164Q-22 -142 -22 -95Q-10 -91 0 -100Q14 -91 22 -95Q18 -142 0 -164Z', c.cream, 'opacity="0.85"'),
    oval(0, -34, 44, 11, c.white), line('M0 -28V4M-20 6H20', c.dark, 5),
    [-60, 58].map((at) => [box(at - 13, -26, 26, 6, c.brown), line(`M${at - 11} -22V6M${at + 11} -22V6M${at + (at < 0 ? -12 : 12)} -26V-62`, c.brown, 5)]),
    oval(-12, -40, 7, 4, c.red), box(8, -52, 7, 14, c.teal),
  ], `transform="translate(${x} ${y}) scale(${s})"`);
  return [
    box(0, 0, 720, 460, c.sky), dry(box(0, 0, 720, 180, c.mid, 'opacity="0.55"')), brushed([lump(roll, 560, 60, 150, 26, c.white, 11), lump(roll, 120, 34, 130, 20, c.white, 11)]),
    brushed([
      // The church behind
      path('M316 180V84L352 20L388 84V180Z', c.paper), path('M352 20L388 84V180H352Z', c.stone, 'opacity="0.5"'), path('M308 88L352 4L396 88Z', c.slate), box(341, 106, 22, 36, c.navy), line('M352 6V-14', c.ink, 4),
      ...fronts.map(([x, w, h, wall], i) => [
        box(x, 500 - h, w, h, wall), dry(box(x, 500 - h, w, h, c.white, 'opacity="0.22"'), 'down'),
        path(`M${x - 6} ${502 - h}L${x + 16} ${462 - h}H${x + w - 16}L${x + w + 6} ${502 - h}Z`, i % 2 ? c.slate : c.brick), box(x + w * 0.72, 442 - h, 16, 40, c.brick),
        box(x - 4, 500 - h, w + 8, 8, c.white), box(x + w - 14, 508 - h, 14, h, c.ink, 'opacity="0.16"'),
        many(3, (row) => many(3, (col) => {
          const [wx, wy, ww] = [x + 17 + col * ((w - 24) / 3), 526 - h + row * 82, 22];
          const shutter = [c.teal, c.white, c.moss, c.blue, c.plum][i];
          return box(wx, wy, ww, 50, (row * 3 + col + i) % 5 === 0 ? c.cream : c.navy) + box(wx - 9, wy, 9, 50, shutter) + box(wx + ww, wy, 9, 50, shutter) + box(wx - 8, wy + 50, ww + 16, 5, c.white) + (row === 1 && (col + i) % 2 ? strokes(roll, 7, [wx - 4, wy + 44, 26, 8], [c.red, c.leaf], { long: [4, 9], wide: [5, 8], turn: [-90, 0] }) : '');
        })),
      ]),
      ...fronts.map(([x, w], i) => [box(x + 12, 440, w - 26, 62, c.dark), box(x + 22, 450, w * 0.3, 44, c.amber), box(x + w * 0.52, 450, w * 0.3, 44, c.ochre, 'opacity="0.8"'), path(`M${x + 6} 420H${x + w - 8}L${x + w} 448H${x - 2}Z`, [c.red, c.moss, c.navy, c.red, c.teal][i])]),
    ]),
    box(0, 498, 720, 222, c.sand), dry(box(0, 498, 720, 222, c.stone, 'opacity="0.6"')),
    shade(path('M0 498H720V528Q420 552 0 536Z', c.plum), 0.4),
    strokes(roll, 80, [-20, 540, 740, 180], [c.paper, c.stone, c.ochre], { long: [16, 44], wide: [3, 7] }),
    // A fountain, and pigeons that have seen it before
    brushed([
      shade(oval(394, 612, 170, 26, c.plum), 0.35), path('M236 556Q240 606 270 612H468Q498 606 502 556Z', c.stone), oval(369, 556, 133, 22, c.paper), oval(369, 557, 116, 16, c.sea), path('M430 566Q500 562 502 556Q498 606 468 612H420Z', c.ink, 'opacity="0.2"'),
      path('M352 556L360 470H378L386 556Z', c.stone), oval(369, 470, 52, 10, c.paper), path('M317 470Q369 510 421 470Z', c.stone), path('M362 466L369 424L376 466Z', c.paper),
      line('M369 424Q330 414 324 466M369 424Q408 414 414 466M320 474Q300 500 296 550M418 474Q438 500 442 550', c.white, 5, 'opacity="0.9"'),
      parasol(108, 634, 1.12, c.red), parasol(618, 650, 1.24, c.teal),
      [[300, 668], [342, 684], [452, 672], [270, 690]].map(([x, y], i) => [oval(x, y, 13, 8, c.slate), oval(x + (i % 2 ? -11 : 11), y - 9, 5, 5, c.navy), line(`M${x} ${y + 6}v8`, c.rust, 2.5)]),
    ]),
  ];
}

function shutters() {
  const roll = dice(31);
  const shutter = (x, w) => [
    box(x, 172, w, 330, c.blue), box(x + 10, 184, w - 20, 146, c.navy, 'opacity="0.42"'), box(x + 10, 344, w - 20, 146, c.navy, 'opacity="0.42"'),
    many(17, (i) => box(x + 12, 190 + i * 17.6 + (i > 7 ? 14 : 0), w - 24, 8, c.mid)), box(x, 172, 7, 330, c.sky, 'opacity="0.7"'), box(x - 5, 214, 14, 12, c.ink), box(x - 5, 444, 14, 12, c.ink),
  ];
  return [
    box(0, 0, 720, 720, c.ochre), dry(box(0, 0, 720, 720, c.sand)), dry(box(0, 0, 720, 720, c.rose, 'opacity="0.55"'), 'all'),
    brushed([path('M0 600Q200 584 420 606T720 598V720H0Z', c.rust), dry(box(0, 600, 720, 120, c.brick))]),
    shade(path('M470 190L640 230V560L240 556L230 520H470Z', c.plum), 0.34),
    brushed([
      box(234, 158, 252, 356, c.paper), box(252, 176, 216, 322, c.navy), path('M252 176H468L252 420Z', c.blue, 'opacity="0.7"'),
      path('M262 178H352Q344 310 270 392H262Z', c.white, 'opacity="0.88"'), path('M458 178H374Q386 300 452 380H458Z', c.cream, 'opacity="0.8"'),
      box(354, 176, 12, 322, c.white), box(252, 296, 216, 10, c.white), box(252, 404, 216, 10, c.white),
      shutter(120, 108), shutter(492, 108), box(216, 502, 288, 22, c.white), box(216, 520, 288, 9, c.brown, 'opacity="0.45"'),
    ]),
    // Geraniums along the sill
    brushed([[232, 74], [316, 82], [408, 78]].map(([x, w], i) => [path(`M${x} 460H${x + w}L${x + w - 12} 508H${x + 12}Z`, c.rust), box(x - 4, 452, w + 8, 14, c.amber), path(`M${x + w * 0.62} 466H${x + w}L${x + w - 12} 508H${x + w * 0.6}Z`, c.dark, 'opacity="0.24"'),
      many(16, () => leaf(x + roll.between(2, w), 456, roll.between(22, 48), 13, roll.between(-62, 62), roll.one([c.moss, c.leaf, c.pine]))),
      many(11, () => lump(roll, x + roll.between(-6, w + 6), roll.between(398, 440), 11, 10, roll.one(i === 1 ? [c.white, c.rose] : [c.red, c.red, c.rose]), 7))])),
    // The vine that comes round the corner
    brushed([line('M-10 90Q120 40 250 74T520 46T740 92', c.brown, 11), line('M36 78Q20 260 44 470', c.brown, 9),
      many(110, () => { const x = roll.between(-10, 730); return leaf(x, 66 + Math.sin(x / 60) * 16, roll.between(28, 54), 21, roll.between(70, 290), roll.one([c.moss, c.leaf, c.leaf, c.lime, c.pine])); }),
      many(40, () => leaf(38 + roll.between(-14, 14), roll.between(90, 480), roll.between(26, 44), 18, roll.between(50, 310), roll.one([c.moss, c.leaf, c.lime]))),
      [[596, 118], [648, 104], [166, 108]].map(([x, y]) => many(15, (i) => oval(x + ((i * 13) % 34) - 17 + i * 0.3, y + i * 4.4, 9 - i * 0.2, 9 - i * 0.2, i % 3 ? c.plum : c.slate)))]),
    // A bicycle would be too much. A cat is not.
    brushed([shade(oval(604, 652, 78, 12, c.dark), 0.4), path('M552 648Q544 590 578 566Q580 540 574 520L590 532H610L624 518Q626 544 616 562Q650 596 640 648Z', c.dark), line('M636 640Q684 640 672 596', c.dark, 13), oval(590, 544, 3.4, 4, c.ochre), oval(608, 544, 3.4, 4, c.ochre)]),
  ];
}

function fjord() {
  const roll = dice(41);
  const pine = (x, y, h, fill) => many(4, (i) => path(`M${x} ${y - h + i * h * 0.17}L${x - h * (0.12 + i * 0.05)} ${y - h * 0.58 + i * h * 0.2}H${x + h * (0.12 + i * 0.05)}Z`, fill)) + box(x - 3, y - h * 0.06, 6, h * 0.1, c.dark);
  return [
    box(0, 0, 720, 420, c.pale), dry(box(0, 0, 720, 250, c.slate, 'opacity="0.42"')),
    brushed([land([[0, 210], [90, 150], [170, 206], [270, 120], [380, 220], [470, 160], [580, 236], [720, 170]], c.sky, 430)]),
    brushed([
      land([[330, 402], [420, 268], [474, 210], [540, 146], [590, 92], [640, 130], [720, 60]], c.slate, 432), path('M590 92L556 130L574 150L590 134L606 160L640 130Z M720 60L670 108L690 134L720 116Z', c.white),
      land([[-10, 40], [60, 86], [120, 60], [190, 164], [250, 230], [300, 330], [380, 408]], c.navy, 432), path('M-10 40L60 86L120 60L150 106L122 124L96 104L60 140L20 116L-10 150Z', c.white),
    ]),
    dry([path('M60 140L250 420H120Z', c.blue), path('M560 190L470 420H640Z', c.navy, 'opacity="0.6"')], 'down'),
    line('M196 200Q206 270 190 330T204 420', c.white, 5), line('M640 170Q632 260 644 330T636 420', c.white, 4),
    // Rain on the way
    group([lump(roll, 330, 70, 240, 44, c.slate, 13), lump(roll, 560, 40, 230, 40, c.slate, 12), lump(roll, 130, 24, 210, 38, c.mid, 12)], 'opacity="0.62" filter="url(#brush)"'),
    group(strokes(roll, 46, [250, 80, 330, 250], [c.white, c.slate], { long: [30, 60], wide: [1.4, 2.6], turn: [104, 108] }), 'opacity="0.5"'),
    box(0, 420, 720, 200, c.teal), dry([box(0, 422, 330, 130, c.navy), box(430, 422, 290, 110, c.slate)]), dry(box(330, 422, 100, 180, c.pale)),
    strokes(roll, 80, [-30, 432, 740, 170], [c.mid, c.navy, c.sky], { long: [30, 80], wide: [2, 5] }),
    brushed([land([[-10, 560], [110, 536], [240, 556], [400, 604], [520, 628], [720, 596]], c.moss), land([[-10, 620], [160, 594], [340, 632], [540, 668], [720, 634]], c.leaf)]),
    strokes(roll, 130, [-10, 612, 730, 110], [c.lime, c.moss, c.ochre, c.pine], { long: [14, 30], wide: [2, 4], turn: [-104, -76] }),
    // The hut
    brushed([
      shade(path('M130 620L420 640L440 660H150Z', c.dark), 0.45), path('M132 470L214 440V612H132Z', c.brick), path('M212 470L286 404L360 470V622H212Z', c.red), many(9, (i) => box(222 + i * 16, 468 - Math.max(0, 40 - Math.abs(i - 4) * 14), 3, 160, c.brick, 'opacity="0.6"')),
      path('M200 480L286 396L374 480L386 468L288 372L120 432L118 452L204 424Z', c.dark), path('M118 440L286 380L206 474L118 484Z', c.moss), strokes(roll, 24, [130, 420, 130, 40], [c.lime, c.leaf], { long: [6, 14], wide: [2, 4], turn: [-110, -70] }),
      box(236, 500, 44, 46, c.white), box(242, 506, 32, 34, c.ochre), box(256, 506, 4, 34, c.white), box(300, 508, 40, 114, c.white), box(306, 514, 28, 108, c.navy), box(152, 500, 34, 40, c.white), box(157, 505, 24, 30, c.navy), box(318, 370, 18, 46, c.slate),
      pine(52, 640, 200, c.pine), pine(8, 660, 170, c.moss), pine(470, 672, 150, c.pine), pine(660, 656, 220, c.pine), pine(602, 664, 140, c.moss),
    ]),
  ];
}

function tarts() {
  const roll = dice(53);
  const tile = (x, y) => group([
    box(0, 0, 118, 118, c.white), path('M59 8Q74 44 110 59Q74 74 59 110Q44 74 8 59Q44 44 59 8Z', c.blue), oval(59, 59, 15, 15, c.white), oval(59, 59, 7, 7, c.ochre),
    [[0, 0], [118, 0], [0, 118], [118, 118]].map(([cx, cy]) => oval(cx, cy, 25, 25, c.navy) + oval(cx, cy, 14, 14, c.sky)),
  ], `transform="translate(${x} ${y})"`);
  const tart = (x, y, s) => group([
    shade(oval(10, 16, 82, 74, c.ink), 0.35), lump(roll, 0, 0, 80, 74, c.amber, 18, 0.05), many(26, (i) => line(`M${Math.cos(i / 4.14) * 64} ${Math.sin(i / 4.14) * 58}L${Math.cos(i / 4.14) * 77} ${Math.sin(i / 4.14) * 71}`, i % 2 ? c.sand : c.brown, 3.4)),
    lump(roll, 0, -2, 62, 56, c.ochre, 12, 0.04), lump(roll, -8, -8, 46, 40, '#F0C250', 10, 0.08),
    many(8, () => lump(roll, roll.between(-36, 36), roll.between(-32, 30), roll.between(7, 17), roll.between(5, 11), roll.one([c.brown, c.dark, c.rust]), 7, 0.3)), line('M-38 -28Q-20 -46 8 -44', c.white, 6, 'opacity="0.8"'),
  ], `transform="translate(${x} ${y}) scale(${s})"`);
  return [
    brushed(many(49, (i) => tile((i % 7) * 122 - 60, Math.floor(i / 7) * 122 - 70))), box(0, 0, 720, 720, c.sand, 'opacity="0.1"'),
    brushed([
      shade(oval(330, 432, 290, 272, c.navy), 0.45), oval(308, 404, 284, 268, c.white), oval(308, 404, 284, 268, 'none', `stroke="${c.mid}" stroke-width="9"`), oval(312, 410, 212, 198, c.stone, 'opacity="0.35"'), oval(306, 402, 210, 196, c.cream),
      tart(218, 320, 1.16), tart(400, 336, 1.2), tart(300, 494, 1.24),
      many(26, () => oval(roll.between(130, 500), roll.between(250, 580), roll.between(2, 5), roll.between(2, 4), roll.one([c.amber, c.brown, c.sand]))),
      // Coffee, small and black
      shade(oval(612, 176, 128, 116, c.navy), 0.42), oval(598, 158, 122, 112, c.white), oval(600, 160, 92, 84, c.stone, 'opacity="0.4"'), line('M660 140Q716 120 700 176Q690 196 658 182', c.white, 17), oval(598, 156, 72, 68, c.white), oval(598, 158, 60, 56, c.dark), oval(592, 150, 46, 40, c.brown), line('M556 142Q568 118 596 116', c.sand, 6),
      group([box(-6, -74, 12, 106, c.slate), oval(0, 48, 17, 26, c.slate), oval(-4, 42, 8, 14, c.pale)], 'transform="translate(500 236) rotate(52)"'),
      group([box(-44, -34, 88, 68, c.white), box(-44, -34, 88, 14, c.red), box(-44, 20, 88, 14, c.red)], 'transform="translate(636 380) rotate(16)"'),
    ]),
  ];
}

function pubWindow() {
  const roll = dice(61);
  const pane = 'M130 70H590V440H130Z';
  return [
    box(0, 0, 720, 720, c.brick), dry(box(0, 0, 720, 720, c.plum), 'down'),
    brushed([box(96, 36, 528, 440, c.dark), box(108, 48, 504, 416, c.brown)]),
    within(pane, brushed([
      // The street, getting dark
      box(120, 60, 480, 400, c.navy), box(120, 60, 480, 150, c.blue), dry(box(120, 60, 480, 170, c.rose)),
      box(120, 160, 120, 290, c.plum), box(236, 118, 130, 330, c.slate), box(362, 176, 96, 270, c.brick), box(454, 134, 150, 316, c.ink),
      many(18, (i) => box(138 + (i % 9) * 50, 200 + Math.floor(i / 9) * 72, 20, 32, i % 3 ? c.ochre : c.navy)),
      box(236, 330, 130, 120, c.amber), box(246, 344, 50, 100, c.ochre), box(306, 344, 50, 100, c.cream), box(230, 316, 142, 20, c.red),
      oval(500, 260, 74, 74, c.ochre, 'opacity="0.24"'), oval(500, 260, 40, 40, c.cream, 'opacity="0.5"'), box(488, 236, 24, 40, c.cream), line('M500 276V450', c.dark, 8),
      line('M404 440V376M404 376L396 336', c.dark, 20), oval(398, 322, 13, 14, c.dark), path('M340 330Q396 254 458 328Z', c.red), line('M398 290V350', c.dark, 4),
    ])),
    within(pane, group(strokes(roll, 70, [130, 70, 460, 360], [c.white, c.sky], { long: [12, 34], wide: [1.6, 3], turn: [96, 104] }), 'opacity="0.55"')),
    glow(path('M130 70H330L130 330Z', c.white), 0.14),
    brushed([[280, 0], [432, 0]].map(([x]) => box(x, 70, 13, 370, c.brown)).concat(box(130, 186, 460, 12, c.brown), box(86, 440, 548, 30, c.wood), box(86, 440, 548, 7, c.sand))),
    // Gold letters nobody inside can read
    group(`<text x="360" y="150" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="54" letter-spacing="8" fill="${c.ochre}" transform="translate(720 0) scale(-1 1)">ALES</text>`, 'filter="url(#brush)" opacity="0.95"'),
    // The table, and the seat
    brushed([path('M-10 512H730V720H-10Z', c.wood), dry(box(0, 512, 720, 208, c.brown)), box(-10, 506, 740, 12, c.sand),
      line('M40 580Q240 566 420 584T720 572M0 664Q200 650 380 668T720 650', c.brown, 3),
      shade(oval(330, 680, 90, 16, c.dark), 0.3), oval(300, 662, 84, 20, c.cream), oval(300, 662, 64, 14, 'none', `stroke="${c.red}" stroke-width="5"`),
      pint(300, 660, 316, c.amber, c.ochre),
      // A paper folded to the crossword
      path('M452 640L612 606L690 676L526 716Z', c.white), path('M612 606L690 676L660 684L584 612Z', c.stone, 'opacity="0.5"'), many(16, (i) => (i * 7) % 5 < 2 ? '' : path('M0 0L13 -3L20 4L7 7Z', c.ink, `transform="translate(${504 + (i % 4) * 16 + Math.floor(i / 4) * 9} ${646 - (i % 4) * 3.6 + Math.floor(i / 4) * 10})"`)), line('M596 700L684 652', c.red, 7),
    ]),
    // Lamplight from the right
    glow(oval(640, 200, 260, 330, c.amber), 0.28),
  ];
}

function pubTable() {
  const roll = dice(67);
  return [
    box(0, 0, 720, 720, c.pine), dry(box(0, 0, 720, 300, c.moss), 'all'),
    // The gallery and its rail, with lamps lit
    brushed([
      box(-10, 40, 740, 40, c.dark), box(-10, 250, 740, 26, c.dark), many(19, (i) => box(i * 40 - 6, 78, 11, 176, i % 2 ? c.brown : c.dark)), box(-10, 70, 740, 14, c.wood), box(-10, 246, 740, 9, c.wood),
      box(0, 276, 720, 150, c.cream), [60, 226, 420, 586].map((x) => [box(x, 296, 84, 112, c.dark), box(x + 7, 303, 32, 46, c.ochre), box(x + 45, 303, 32, 46, c.amber), box(x + 7, 355, 32, 46, c.amber), box(x + 45, 355, 32, 46, c.ochre)]), [176, 376, 540].map((x) => box(x, 276, 16, 150, c.dark)),
    ]),
    brushed([line('M-10 14Q170 80 350 26T730 22', c.dark, 4), many(12, (i) => { const x = 20 + i * 62; const y = 34 + Math.sin(i * 0.98 + 0.4) * 17 + 14; return oval(x, y, 26, 26, c.ochre, 'opacity="0.28"') + oval(x, y, 9, 11, i % 3 ? c.cream : c.white); })]),
    // The table: planks, going away
    brushed([path('M-10 426H730V720H-10Z', c.wood), dry(box(0, 430, 720, 290, c.sand, 'opacity="0.7"')), [470, 530, 610].map((y, i) => line(`M-10 ${y}Q360 ${y + 6 - i * 4} 730 ${y}`, c.dark, 4 + i)), box(-10, 420, 740, 13, c.sand)]),
    brushed([
      pint(206, 606, 306, c.brown, c.rust), pint(420, 556, 262, c.amber, c.ochre),
      // Crisps, opened out for sharing
      shade(path('M430 640L640 560L720 640L520 716Z', c.dark), 0.4), path('M416 616L622 544L706 622L506 694Z', c.pale), path('M416 616L622 544L640 560L438 634Z', c.blue), path('M506 694L706 622L690 606L486 676Z', c.blue),
      many(17, (i) => group([oval(2, 4, 27, 15, c.amber), lump(roll, 0, 0, 27, 15, i % 3 ? '#EBBB62' : c.sand, 8, 0.12), line('M-14 -4Q0 -12 14 -3', c.white, 3, 'opacity="0.7"')], `transform="translate(${470 + (i % 5) * 42 + roll.between(-9, 9)} ${622 - (i % 5) * 13 + Math.floor(i / 5) * 20}) rotate(${roll.between(-40, 40)})"`)),
      // A mat with a ring on it
      group([box(-52, -30, 104, 60, c.cream), box(-52, -30, 104, 60, 'none', `stroke="${c.red}" stroke-width="7"`), oval(4, 2, 30, 18, 'none', `stroke="${c.amber}" stroke-width="4" opacity="0.6"`)], 'transform="translate(76 676) rotate(-10)"'),
    ]),
    glow(oval(360, 330, 420, 180, c.amber), 0.2),
  ];
}

function dal() {
  const roll = dice(71);
  const around = (r, i, n) => [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r];
  return [
    box(0, 0, 720, 720, c.teal), dry(box(0, 0, 720, 720, c.navy)), 
    // A block-printed cloth
    brushed(many(64, (i) => { const [x, y] = [(i % 8) * 100 + (Math.floor(i / 8) % 2 ? 40 : -10), Math.floor(i / 8) * 100 - 6]; return many(5, (k) => leaf(x, y, 22, 8, k * 72, c.sea)) + oval(x, y, 5, 5, c.ochre); })),
    brushed([
      shade(oval(402, 402, 262, 256, c.ink), 0.5), oval(372, 368, 256, 252, c.amber), oval(368, 362, 246, 242, c.ochre), oval(374, 370, 222, 218, c.brown), oval(372, 368, 210, 206, c.brick), lump(roll, 368, 364, 196, 190, c.rust, 14, 0.04), dry(oval(368, 364, 190, 184, c.plum, 'opacity="0.62"'), 'all'),
      many(74, () => { const [x, y] = around(roll.between(20, 176), roll.next(), 1); return oval(368 + x, 364 + y, 12, 8, roll.one([c.dark, c.plum, c.brown]), `transform="rotate(${roll.between(0, 180)} ${368 + x} ${364 + y})"`) + oval(365 + x, 361 + y, 4, 2.4, c.rose, 'opacity="0.7"'); }),
      // Cream, in a swirl, and butter that has nearly gone
      line('M250 330Q300 246 392 262T474 372Q450 452 366 440T306 364Q320 316 372 324T408 372', c.cream, 13, 'opacity="0.95"'), lump(roll, 372, 374, 27, 22, '#F2CB62', 7, 0.12), line('M356 366Q366 356 384 360', c.white, 5),
      many(15, () => { const [x, y] = around(roll.between(40, 150), roll.next(), 1); return leaf(368 + x, 364 + y, 28, 13, roll.between(0, 360), roll.one([c.leaf, c.moss, c.lime])); }),
      line('M178 246Q230 162 330 142', c.cream, 9, 'opacity="0.75"'),
      // Naan
      shade(path('M20 700Q-10 560 100 520Q250 500 300 610Q310 720 250 740H20Z', c.ink), 0.4), path('M-10 690Q-30 540 88 506Q236 482 284 594Q300 700 236 740H-10Z', c.sand), dry(path('M10 660Q0 550 100 526Q220 512 262 596Q270 690 220 730H20Z', c.cream), 'all'), many(17, () => lump(roll, roll.between(20, 240), roll.between(540, 706), roll.between(8, 19), roll.between(6, 13), roll.one([c.amber, c.brown, c.wood]), 8, 0.25)),
      // Lime and a chilli
      shade(oval(640, 640, 58, 54, c.ink), 0.4), oval(630, 628, 56, 54, c.moss), oval(630, 628, 48, 46, c.lime), many(8, (i) => { const [x, y] = around(40, i, 8); return line(`M630 628L${630 + x} ${628 + y}`, c.cream, 4); }), oval(630, 628, 6, 6, c.cream),
      line('M640 96Q600 150 646 214', c.red, 21), line('M636 104Q606 150 640 196', c.rose, 5), line('M640 92Q646 66 630 52', c.moss, 9), line('M84 80Q150 96 170 160', c.red, 18), line('M82 78Q62 74 56 56', c.moss, 8),
    ]),
  ];
}

function stand() {
  const roll = dice(83);
  const crowd = [c.blue, c.blue, c.navy, c.mid, c.white, c.white, c.ink, c.sky, c.red, c.ochre, c.slate];
  const seats = 'M0 262L720 214V440L0 452Z';
  return [
    box(0, 0, 720, 300, c.sky), dry(box(0, 0, 720, 170, c.rose)), brushed([lump(roll, 500, 60, 180, 26, c.white, 12), lump(roll, 190, 104, 150, 18, c.cream, 11)]),
    // Floodlights
    glow(oval(628, 30, 170, 120, c.cream), 0.75), brushed([line('M628 214V34M604 214L628 90L652 214M612 170H644M618 130H638', c.ink, 6), box(576, 8, 104, 46, c.ink), many(8, (i) => oval(590 + (i % 4) * 25, 20 + Math.floor(i / 4) * 22, 8, 8, c.white))]),
    // The roof, and what is under it
    brushed([path('M-10 128L700 176L736 226L-10 262Z', c.dark), path('M-10 104L690 158L742 200V222L700 184L-10 142Z', c.navy), path('M-10 104L690 158L742 200V208L690 168L-10 118Z', c.white), box(0, 186, 720, 60, c.ink, 'opacity="0.5"')]),
    path(seats, c.ink),
    within(seats, brushed([
      many(11, (row) => { const y = 250 + row * 18; return many(58, (i) => { const x = i * 13 + (row % 2) * 6 - 6 + roll.between(-2, 2); const up = y + (720 - x) * 0.026 - row * 1 + roll.between(-3, 3); const head = roll.one(['#E3B08C', '#C68A66', '#8A5A3E', '#F0C6A4', c.dark, c.white]); return box(x - 6, up + 4, 12, 16, roll.one(crowd)) + oval(x, up, 4.6, 5.4, head); }); }),
      many(16, () => { const [x, y] = [roll.between(20, 690), roll.between(280, 420)]; return line(`M${x - 14} ${y - 8}Q${x} ${y - 16} ${x + 14} ${y - 8}`, roll.one([c.white, c.blue]), 7); }),
      path('M196 452L236 246H250L214 452Z M470 446L486 230H500L490 446Z', c.stone),
    ])),
    brushed([[92, 118], [322, 104], [560, 98]].map(([x, w]) => box(x, 238 - x * 0.03, 9, 210, c.white) + box(x + 9, 238 - x * 0.03, 4, 210, c.ink, 'opacity="0.5"'))),
    // A flag somebody's nan made
    brushed([path('M352 330Q400 312 446 332T540 326V384Q492 396 446 382T352 388Z', c.white), path('M352 350Q400 332 446 352T540 346V364Q492 376 446 362T352 368Z', c.blue)]),
    // The boards, with nothing on them to sell
    brushed([path('M-10 446L730 436V476L-10 490Z', c.white), many(9, (i) => path(`M${i * 86 - 6} ${450 - i}L${i * 86 + 36} ${449 - i}V${486 - i * 1.4}L${i * 86 - 6} ${487 - i * 1.4}Z`, [c.blue, c.red, c.ochre][i % 3]))]),
    path('M0 486L720 472V720H0Z', c.moss), within('M0 486L720 472V720H0Z', [many(6, (i) => path(`M${i * 190 - 300} 720L${i * 120 - 10} 470H${i * 120 + 50}L${i * 190 - 205} 720Z`, c.leaf)), dry(box(0, 470, 720, 250, c.lime, 'opacity="0.42"')), shade(path('M0 486L720 472V500Q300 520 0 566Z', c.ink), 0.32)]),
    strokes(roll, 90, [-10, 500, 730, 220], [c.lime, c.pine, c.leaf], { long: [7, 16], wide: [2, 3], turn: [-100, -80] }),
    brushed([line('M-10 632Q300 600 730 596', c.white, 7), line('M430 604Q470 700 730 690', c.white, 7),
      // Two of ours, one of theirs
      [[190, 610, c.blue, 1.15], [300, 560, c.red, 0.9], [560, 566, c.blue, 0.95]].map(([x, y, shirt, s], i) => group([shade(oval(20, 4, 38, 7, c.ink), 0.45), line(i % 2 ? 'M-4 -40L-18 0M4 -40L16 -4' : 'M-4 -40L-14 -2M4 -40L24 -10', '#E3B08C', 9), line(i % 2 ? 'M-13 -14L-18 0M13 -14L16 -4' : 'M-11 -14L-14 0M17 -18L24 -10', c.white, 10), box(-13, -56, 26, 22, c.white), path('M-16 -98H16L14 -50H-14Z', shirt), line('M-15 -92L-32 -66M15 -92L34 -74', shirt, 10), oval(2, -110, 10, 12, i === 1 ? c.dark : '#C68A66')], `transform="translate(${x} ${y}) scale(${s})"`)),
      oval(244, 622, 11, 11, c.white), oval(247, 624, 4, 4, c.ink)]),
  ];
}

function beach() {
  const roll = dice(97);
  return [
    box(0, 0, 720, 300, c.pale), dry(box(0, 0, 720, 230, c.rose)), glow(oval(170, 190, 200, 160, c.cream), 0.7), oval(170, 196, 34, 34, c.white),
    brushed([land([[250, 286], [340, 236], [420, 204], [520, 220], [600, 188], [720, 216]], c.mid, 300), land([[430, 292], [520, 250], [610, 236], [720, 262]], c.slate, 306)]),
    // White houses going up the hill
    brushed([land([[470, 330], [540, 268], [640, 214], [740, 176]], c.sand, 420), land([[520, 350], [610, 312], [740, 268]], c.leaf, 420),
      [[566, 262, 40, 40], [604, 232, 46, 54], [654, 246, 50, 48], [622, 284, 44, 38], [672, 198, 54, 50], [690, 292, 50, 40]].map(([x, y, w, h]) => box(x, y, w, h, c.white) + box(x + w * 0.66, y, w * 0.34, h, c.mid, 'opacity="0.55"') + box(x + 8, y + 12, 9, 13, c.blue)), path('M664 200Q684 164 706 200Z', c.blue), line('M685 178V160M679 166H691', c.ink, 3)]),
    // The bay
    box(0, 288, 720, 260, c.blue), dry(box(0, 290, 720, 90, c.navy)), path('M0 392Q240 372 720 398V560H0Z', c.teal), path('M0 456Q300 428 720 470V600H0Z', c.sea), path('M0 508Q330 474 720 528V620H0Z', '#8CCBBE'),
    dry(box(110, 296, 120, 210, c.cream)), strokes(roll, 90, [-30, 306, 740, 200], [c.mid, c.sky, c.navy, c.foam], { long: [24, 70], wide: [2, 5] }),
    brushed([path('M0 540Q200 512 380 552T720 574V720H0Z', c.sand), path('M0 530Q200 500 380 540T720 562V584Q540 580 380 562T0 556Z', c.foam)]), dry(path('M0 570Q200 540 380 580T720 604V720H0Z', c.cream)),
    strokes(roll, 60, [0, 600, 720, 110], [c.ochre, c.paper, c.white], { long: [8, 22], wide: [2, 4] }),
    // Footprints, going in and not yet out
    many(9, (i) => oval(330 - i * 9 + (i % 2) * 22, 708 - i * 17, 9 - i * 0.5, 5 - i * 0.2, c.amber, `opacity="0.75" transform="rotate(-62 ${330 - i * 9} ${708 - i * 17})"`)),
    // A towel and a hat and sandals
    brushed([shade(path('M446 640L650 612L706 690L484 722Z', c.dark), 0.35), path('M440 630L640 604L696 682L476 714Z', c.red), many(4, (i) => path(`M${478 + i * 50} ${625 - i * 6.5}L${500 + i * 50} ${622 - i * 6.5}L${540 + i * 50} ${705 - i * 6.5}L${517 + i * 50} ${708 - i * 6.5}Z`, c.white)),
      oval(612, 644, 52, 22, c.ochre), path('M582 640Q586 604 614 604T644 638Q612 652 582 640Z', c.sand), path('M582 640Q612 652 644 638L643 628Q612 641 583 630Z', c.navy),
      group([oval(0, 0, 10, 23, c.brown), line('M-8 -4L0 -14L8 -4', c.ochre, 4)], 'transform="translate(410 650) rotate(24)"'), group([oval(0, 0, 10, 23, c.brown), line('M-8 -4L0 -14L8 -4', c.ochre, 4)], 'transform="translate(388 672) rotate(-8)"')]),
    // Somebody already in
    brushed([line('M264 424Q280 426 290 446', '#C79F58', 6), oval(262, 430, 11, 12, '#E3BF74'), line('M264 424Q277 426 286 441', '#E3BF74', 4), line('M276 438Q300 414 318 432', '#C68A66', 8), line('M226 446H330M240 456H312', c.foam, 4)]),
    brushed([line('M360 90q16 -18 28 0q14 -16 30 -3M440 130q12 -13 20 0q10 -12 22 -2', c.ink, 4)]),
  ];
}

function tarn() {
  const roll = dice(103);
  const shore = 'M40 520Q120 446 330 438T640 470Q730 500 690 540Q560 600 330 596T40 520Z';
  return [
    box(0, 0, 720, 330, c.sky), dry(box(0, 0, 720, 200, c.mid, 'opacity="0.6"')), brushed([lump(roll, 200, 92, 170, 34, c.white, 13), lump(roll, 540, 62, 160, 28, c.white, 12), lump(roll, 420, 140, 120, 16, c.pale, 11)]),
    brushed([land([[0, 260], [80, 206], [180, 240], [300, 160], [390, 214], [500, 150], [610, 220], [720, 180]], c.mid, 480),
      land([[-10, 330], [70, 270], [130, 180], [186, 116], [226, 150], [262, 128], [330, 230], [420, 310], [500, 350]], c.slate, 480),
      land([[350, 370], [450, 280], [540, 206], [588, 176], [636, 214], [740, 300]], c.moss, 480)]),
    dry([path('M186 116L226 150L262 128L330 230L300 440H160Z', c.ink, 'opacity="0.5"'), path('M588 176L636 214L720 300V440H600Z', c.pine), path('M130 180L70 270L20 330L110 420Z', c.stone)], 'down'),
    brushed([line('M210 170L196 230L222 280M300 220L280 290M560 220L540 290L566 340', c.stone, 5), land([[-10, 400], [120, 372], [300, 396], [470, 380], [600, 398], [740, 376]], c.amber, 540), land([[-10, 436], [140, 410], [330, 424], [560, 414], [740, 430]], c.leaf, 720)]),
    dry([path('M0 400Q360 350 720 400V470H0Z', c.ochre)]),
    // The tarn, holding the hills upside down
    brushed(path('M26 524Q110 436 330 428T656 462Q748 498 702 548Q560 612 330 608T26 524Z', c.pine)), path(shore, c.blue),
    within(shore, [dry([path('M80 440L186 596L300 440Z', c.slate), path('M470 440L588 580L700 440Z', c.moss)]), dry(box(300, 440, 180, 150, c.pale)), box(0, 436, 720, 14, c.navy, 'opacity="0.5"'), strokes(roll, 44, [60, 460, 600, 120], [c.sky, c.navy, c.white], { long: [26, 70], wide: [1.6, 4] })]),
    // The near bank
    brushed([path('M-10 612Q160 584 330 628T740 604V730H-10Z', c.moss), path('M-10 660Q180 634 380 672T740 652V730H-10Z', c.pine)]),
    strokes(roll, 210, [-10, 600, 740, 120], [c.lime, c.leaf, c.ochre, c.amber, c.pine], { long: [16, 40], wide: [2, 4.5], turn: [-108, -70] }),
    brushed([[[96, 566, 60, 26], [160, 584, 34, 16], [640, 588, 70, 30], [566, 604, 36, 16]].map(([x, y, rx, ry]) => shade(oval(x + 8, y + ry * 0.8, rx, ry * 0.5, c.ink), 0.4) + lump(roll, x, y, rx, ry, c.stone, 8, 0.1) + lump(roll, x - rx * 0.2, y - ry * 0.35, rx * 0.64, ry * 0.44, c.paper, 8, 0.12)),
      // Lunch
      shade(oval(386, 686, 130, 14, c.dark), 0.5), path('M286 684Q276 590 300 572Q340 550 378 574Q400 600 392 684Z', c.red), path('M296 632H386V676H296Z', c.brick), box(296, 628, 90, 9, c.ochre), path('M306 578Q340 540 372 578', 'none', `stroke="${c.dark}" stroke-width="7"`), path('M360 566Q400 600 392 684H362Z', c.ink, 'opacity="0.24"'), box(326, 640, 12, 16, c.ochre),
      path('M424 690L436 636L520 646L506 698Z', c.white), path('M440 676L462 634L516 668Z', c.sand), path('M440 676L516 668L514 680L442 688Z', c.leaf), path('M442 688L514 680L512 690L444 697Z', c.sand),
      box(540, 612, 28, 78, c.teal), box(540, 612, 28, 16, c.white), box(558, 628, 10, 62, c.ink, 'opacity="0.3"')]),
  ];
}

function book() {
  const roll = dice(109);
  const page = (flip) => group([
    path('M0 -122Q86 -160 196 -132V112Q88 86 0 126Z', c.white), path('M0 -122Q26 -138 52 -140V96Q24 106 0 126Z', c.stone, 'opacity="0.42"'),
    many(12, (i) => line(`M42 ${-104 + i * 16.5}Q104 ${-122 + i * 16.5} ${i === 5 || i === 11 ? 116 : 174} ${-110 + i * 16.5}`, c.slate, 3.6, 'opacity="0.75"')),
  ], flip ? 'transform="scale(-1 1)"' : '');
  return [
    box(0, 0, 720, 720, c.leaf), dry(box(0, 0, 720, 720, c.moss), 'all'), strokes(roll, 420, [-10, 0, 740, 720], [c.lime, c.moss, c.leaf, c.pine], { long: [18, 38], wide: [3, 5], turn: [-116, -64] }),
    brushed(many(17, () => { const [x, y] = roll.one([[roll.between(10, 700), roll.between(6, 70)], [roll.between(4, 60), roll.between(40, 640)]]); return many(8, (k) => leaf(x, y, 13, 4.4, k * 45, c.white)) + oval(x, y, 5, 5, c.ochre); })),
    // The blanket
    group([
      shade(box(-292, -268, 640, 620, c.pine), 0.55), box(-310, -290, 640, 620, c.cream),
      many(6, (i) => box(-310 + i * 112, -290, 52, 620, c.red, 'opacity="0.72"')), many(6, (i) => box(-310, -290 + i * 112, 640, 52, c.red, 'opacity="0.72"')), many(6, (i) => box(-310 + i * 112 + 78, -290, 7, 620, c.navy, 'opacity="0.7"')), many(6, (i) => box(-310, -290 + i * 112 + 78, 640, 7, c.navy, 'opacity="0.7"')),
      dry(box(-310, -290, 640, 620, c.white, 'opacity="0.3"'), 'all'), many(54, (i) => line(`M${-306 + i * 12} -290v-15`, i % 4 ? c.cream : c.red, 5)), path('M-180 -290Q-120 0 -200 330H-120Q-60 40 -130 -290Z', c.plum, 'opacity="0.13"'),
    ], 'transform="translate(400 412) rotate(-9)" filter="url(#brush)"'),
    // The book, face up where it was put down
    group([shade(path('M-196 -96Q0 -80 226 -92V160Q30 130 -190 156Z', c.dark), 0.5), path('M-212 -122Q-100 -150 0 -122Q100 -150 212 -122V130Q100 104 0 138Q-100 104 -212 130Z', c.teal), page(true), page(false), path('M34 -134L34 150L46 136L58 150V-138Z', c.ochre)], 'transform="translate(340 404) rotate(-15) scale(1.12)" filter="url(#brush)"'),
    // Reading glasses, cherries, and tea
    brushed([
      group([oval(-32, 0, 29, 25, c.sky, 'opacity="0.55"'), oval(36, 0, 29, 25, c.sky, 'opacity="0.55"'), oval(-32, 0, 29, 25, 'none', `stroke="${c.dark}" stroke-width="7"`), oval(36, 0, 29, 25, 'none', `stroke="${c.dark}" stroke-width="7"`), line('M-3 -4Q2 -12 7 -4M-60 -8L-84 -50M64 -8L92 -46', c.dark, 7), line('M-46 -8L-34 -16M22 -8L34 -16', c.white, 5)], 'transform="translate(500 604) rotate(12)"'),
      shade(oval(610, 214, 88, 78, c.dark), 0.4), line('M654 176Q712 156 700 212Q690 236 652 222', c.white, 17), oval(596, 196, 74, 70, c.white), oval(596, 198, 60, 56, c.amber), oval(590, 192, 46, 40, c.ochre, 'opacity="0.55"'), line('M554 180Q566 152 598 150', c.white, 6), box(588, 138, 5, 0.1, c.white),
      line('M180 604Q190 560 230 546M236 620Q240 570 230 546M230 546L250 536', c.moss, 6), [[180, 618], [238, 632]].map(([x, y]) => shade(oval(x + 9, y + 12, 25, 18, c.dark), 0.4) + oval(x, y, 24, 23, c.red) + oval(x + 6, y + 6, 16, 14, c.brick, 'opacity="0.6"') + oval(x - 8, y - 8, 6, 5, c.white)),
    ]),
    shade(brushed([lump(roll, 680, 520, 90, 60, c.pine, 9, 0.3), lump(roll, 620, 660, 120, 60, c.pine, 9, 0.3), lump(roll, 700, 380, 50, 40, c.pine, 9, 0.3)]), 0.32),
  ];
}

const DRAWN = { harbour, square, shutters, fjord, tarts, 'pub-window': pubWindow, 'pub-table': pubTable, dal, stand, beach, tarn, book };
/** Each as a complete SVG, by the name its file has. */
export const scenes = Object.fromEntries(Object.entries(DRAWN).map(([name, draw]) => [name, sheet([draw()].flat(9).join(''))]));

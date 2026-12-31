/**
 * `npm run logo`: makes every icon from the one drawing in src/ui/brand/logo.ts.
 *
 *   assets/images/*.png          the iPhone, Android, browser tab and splash pictures app.json names
 *   public/apple-touch-icon.png  the web app on an iPhone's home screen
 *   public/index.html            the start-up card, between the two "logo" comments
 *
 * Run it again after changing the drawing or the colours it uses, and look at
 * the pictures. It draws them in the Chrome on this machine.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright-core';
import ts from 'typescript';

const root = resolve(fileURLToPath(import.meta.url), '../../..');
/** Both files have nothing in them but data. */
const dataOf = (file) => {
  const { outputText } = ts.transpileModule(readFileSync(join(root, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const module = { exports: {} };
  new Function('module', 'exports', outputText)(module, module.exports);
  return module.exports;
};
const { colors } = dataOf('src/ui/tokens.ts');
const { LOGO, LOGO_BOX, LOGO_INKS, LOGO_WORD, LOOP_MS, REST, WRITTEN } = dataOf('src/ui/brand/logo.ts');

/** The lines of the desk paper: src/ui/launcher/DeskPaper.tsx. */
const GRID = '#DAD4C5';
const inkOf = (ink) => colors[LOGO_INKS.paper[ink]].toLowerCase();
const strokes = (list, one) => list.map(({ d, ink, width, open }) => {
  const colour = one ?? inkOf(ink);
  return `<path d="${d}" fill="${open ? 'none' : colour}"${width ? ` stroke="${colour}" stroke-width="${width}"` : ''}/>`;
}).join('');
const round = 'stroke-linecap="round" stroke-linejoin="round"';
const logo = ({ one, swipe = true } = {}) => `<g ${round}>${LOGO.filter(({ piece }) => swipe || piece !== 'swipe').map((part) => strokes(part.strokes, one)).join('')}</g>`;
const paper = `<defs><pattern id="g" width="128" height="128" patternUnits="userSpaceOnUse"><path d="M128 0V128H0" fill="none" stroke="${GRID}" stroke-width="5.3"/></pattern></defs><rect width="1024" height="1024" fill="${colors.paper}"/><rect width="1024" height="1024" fill="url(#g)"/>`;
/** Made smaller about the middle of the drawing. */
const within = (scale, inside) => `<g transform="translate(512 512) scale(${scale}) translate(-512 -496)">${inside}</g>`;
const svg = (inside, box = '0 0 1024 1024') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inside}</svg>`;

const PICTURES = [
  ['assets/images/icon.png', 1024, svg(paper + logo())],
  ['public/apple-touch-icon.png', 180, svg(paper + logo())],
  // Android cuts these to a circle or a squircle, and only the middle 66 of 108 is sure to be seen.
  ['assets/images/android-icon-background.png', 512, svg(paper)],
  ['assets/images/android-icon-foreground.png', 512, svg(within(0.62, logo())), true],
  ['assets/images/android-icon-monochrome.png', 432, svg(within(0.62, logo({ one: '#fff', swipe: false }))), true],
  // Tiny: no squares behind it, and as large as it will go.
  ['assets/images/favicon.png', 96, svg(`<rect x="72" y="56" width="880" height="880" rx="190" fill="${colors.paper}"/>${logo()}`, '72 56 880 880'), true],
  ['assets/images/splash-icon.png', 600, svg(logo(), `${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.size} ${LOGO_BOX.size}`), true],
];

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
for (const [file, size, drawing, clear = false] of PICTURES) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${drawing}`);
  await page.screenshot({ path: join(root, file), omitBackground: clear });
  console.log(`${file}  ${size} x ${size}`);
}
await browser.close();

// The start-up card. Each piece is a drawing of its own, so that a browser can
// move it by itself while the app is still arriving and the page is busy.
const box = `${LOGO_BOX.x} ${LOGO_BOX.y} ${LOGO_BOX.size} ${LOGO_BOX.size}`;
const keyframes = Object.entries(WRITTEN).map(([piece, [from, to]]) => {
  const axis = piece === 'handle' ? 'Y' : 'X';
  const over = piece === 'handle' ? ` ${from + 8}% { opacity: 1; transform: scaleY(1.12); }` : '';
  return `      @keyframes ${piece} { 0%, ${from}% { opacity: 0; transform: scale${axis}(0.02); }${over} ${to}%, ${REST}% { opacity: 1; transform: none; } 100% { opacity: 0; } }`;
}).join('\n');
const middle = (((372 - LOGO_BOX.y) / LOGO_BOX.size) * 100).toFixed(1);
const card = `<!-- logo: made by \`npm run logo\` from src/ui/brand/logo.ts. Do not edit it here. -->
    <style>
      #first-paint .logo { position: relative; width: 200px; height: 200px; }
      #first-paint .logo svg { position: absolute; inset: 0; width: 100%; height: 100%; transform-origin: 10% 50%; will-change: transform, opacity; animation: ${LOOP_MS}ms cubic-bezier(0.3, 0.7, 0.3, 1) infinite backwards; }
      #first-paint .logo .handle { transform-origin: 50% ${middle}%; }
      #first-paint .word { width: 176px; height: 34px; margin-top: 18px; }
${LOGO.map(({ piece }) => `      #first-paint .logo .${piece} { animation-name: ${piece}; }`).join('\n')}
${keyframes}
      @media (prefers-reduced-motion: reduce) { #first-paint .logo svg { animation: none; } }
    </style>
    <div id="first-paint" role="status" aria-label="Opening Bucket List">
      <div class="logo" aria-hidden="true">
${LOGO.map((part) => `        <svg class="${part.piece}" viewBox="${box}" ${round}>${strokes(part.strokes)}</svg>`).join('\n')}
      </div>
      <svg class="word" viewBox="142 1090 740 143" aria-hidden="true"><path d="${LOGO_WORD}" fill="${colors.ink.toLowerCase()}"/></svg>
    </div>
    <!-- /logo -->`;
const file = join(root, 'public/index.html');
const html = readFileSync(file, 'utf8');
const between = /<!-- logo: [\s\S]*?<!-- \/logo -->/;
if (!between.test(html)) throw new Error('public/index.html has lost its two "logo" comments');
writeFileSync(file, html.replace(between, () => card));
console.log('public/index.html  the start-up card');

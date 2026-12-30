import { AlphaType, ColorType, Skia, type SkSurface } from '@shopify/react-native-skia';
import { JsiSkSurface } from '@shopify/react-native-skia/lib/module/skia/web/JsiSkSurface';
import type { CanvasKit, GrDirectContext } from 'canvaskit-wasm';

import { BASELINE } from './baseline';
import type { Easel } from './easel';
import { costing } from './moments';
import { picturedPixels } from './picture.web';

/**
 * In a browser, off screen, Skia works out every pixel on the page's own thread
 * (`Skia.Surface.Make`), and that was nearly all of the wait for a form's
 * artwork: 5 of the 6.5 seconds the parcels took to appear. The graphics card
 * does the same drawing in a fraction of the time and off that thread, so a
 * sheet is painted there, whole, and its pixels read back.
 *
 * One hidden canvas serves every sheet: a browser allows about sixteen, and
 * `Skia.Surface.MakeOffscreen` would take a new one each time. If there is no
 * card to be had, or it is taken away, sheets go back to being painted the slow
 * way, which always works.
 */
let board: { engine: CanvasKit; context: GrDirectContext; lost: () => boolean; most: number } | null | undefined;

function setUp(): typeof board {
  const engine = (globalThis as { CanvasKit?: CanvasKit }).CanvasKit;
  if (!engine || typeof OffscreenCanvas === 'undefined') return null;
  const canvas = new OffscreenCanvas(1, 1);
  // Not a card imitated in software: that is slower than painting it ourselves.
  const handle = engine.GetWebGLContext(canvas, { antialias: 0, depth: 0, stencil: 8, alpha: 1, failIfMajorPerformanceCaveat: 1 });
  const context = handle ? engine.MakeWebGLContext(handle) : null;
  if (!context) return null;
  const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
  if (costing && gl) countPrograms(gl);
  let gone = false;
  canvas.addEventListener('webglcontextlost', () => {
    gone = true;
  });
  return {
    engine,
    context,
    lost: () => gone || !gl || gl.isContextLost(),
    most: gl ? Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, 8192) : 0,
  };
}

/**
 * For the measuring kit only (`scripts/perf/sheets.mjs --programs`): how many
 * small programs the card was asked to build, how long the page stood waiting
 * for them, and what each was for. Nothing of the person's is in a program.
 */
function countPrograms(gl: WebGL2RenderingContext | WebGLRenderingContext) {
  const kept = globalThis as { __blPrograms?: { built: number; waited: number; sources: string[] } };
  const told = (kept.__blPrograms ??= { built: 0, waited: 0, sources: [] });
  const written = new WeakMap<WebGLShader, string>();
  const parts = new WeakMap<WebGLProgram, string[]>();
  const [source, attach, link, ask] = [gl.shaderSource.bind(gl), gl.attachShader.bind(gl), gl.linkProgram.bind(gl), gl.getProgramParameter.bind(gl)];
  gl.shaderSource = (shader, text) => {
    written.set(shader, text);
    source(shader, text);
  };
  gl.attachShader = (program, shader) => {
    parts.set(program, [...(parts.get(program) ?? []), written.get(shader) ?? '']);
    attach(program, shader);
  };
  gl.linkProgram = (program) => {
    told.built += 1;
    told.sources.push((parts.get(program) ?? []).join('\n// ----\n'));
    link(program);
  };
  gl.getProgramParameter = (program, name) => {
    const from = performance.now();
    const answer: unknown = ask(program, name);
    told.waited += performance.now() - from;
    return answer;
  };
}

export function easelFor(wide: number, tall: number): Easel | null {
  if (BASELINE) return null;
  try {
    if (board === undefined) board = setUp();
    if (!board || board.lost() || wide > board.most || tall > board.most) return null;
    const { engine, context, lost } = board;
    const made = engine.MakeRenderTarget(context, wide, tall);
    if (!made) return null;
    const surface: SkSurface = new JsiSkSurface(engine, made);
    const read = (alphaType: AlphaType) => {
      const info = { width: wide, height: tall, colorType: ColorType.RGBA_8888, alphaType };
      const pixels = surface.getCanvas().readPixels(0, 0, info);
      // A card that went away half way through hands back nothing, or a blank.
      return pixels && !lost() ? { info, pixels: pixels as Uint8Array<ArrayBuffer> } : null;
    };
    return {
      surface,
      picture: () => {
        const got = read(AlphaType.Unpremul);
        return got && picturedPixels(got.pixels, wide, tall);
      },
      image: () => {
        // Kept in ordinary memory, so that it can be drawn anywhere and outlives the card.
        const got = read(AlphaType.Premul);
        if (!got) return null;
        const data = Skia.Data.fromBytes(got.pixels);
        try {
          return Skia.Image.MakeImage(got.info, data, wide * 4);
        } finally {
          data.dispose();
        }
      },
    };
  } catch {
    board = null;
    return null;
  }
}

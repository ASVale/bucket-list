/**
 * In a browser Skia is a 3 MB download (CanvasKit, `public/canvaskit.wasm`).
 * Nothing on the home screen is drawn with it, so it is fetched once that is up.
 *
 * `@shopify/react-native-skia` builds its `Skia` object the moment it is
 * imported, so CanvasKit has to be in first: any `import()` whose code draws
 * with Skia goes through `withEngine`. Code that is part of a screen from the
 * start must not import Skia at all; `Grain` and `Fibre` have web versions for
 * that reason (a test checks it).
 */
let engine: Promise<void> | null = null;

/** Where the app is served from: empty, or `/some-folder` in a build made for one. */
const BASE = process.env.EXPO_BASE_URL ?? '';

function loadEngine(): Promise<void> {
  engine ??= (async () => {
    // The loader below remembers a failure for good. Find out first whether the
    // file can be reached, so that "Try again" really does.
    const wasm = `${BASE}/canvaskit.wasm`;
    const there = await fetch(wasm, { method: 'HEAD' });
    if (!there.ok) throw new Error(`${wasm}: ${there.status}`);
    const { LoadSkiaWeb } = await import('@shopify/react-native-skia/lib/module/web');
    await LoadSkiaWeb({ locateFile: (file) => `${BASE}/${file}` });
  })().catch((error: unknown) => {
    engine = null;
    throw error;
  });
  return engine;
}

/** Load code that draws with Skia, once Skia can be used. */
export async function withEngine<T>(load: () => Promise<T>): Promise<T> {
  await loadEngine();
  return load();
}

/** Fetch the engine when the browser has a quiet moment. */
export function warmEngine(): void {
  // And once it is in, the graphics card is shown what every form will ask it for (`warmCard.ts`).
  const warm = () => void withEngine(() => import('./warmCard')).then(({ warmCard }) => warmCard(), () => {});
  if (typeof requestIdleCallback === 'function') requestIdleCallback(warm, { timeout: 4000 });
  else setTimeout(warm, 1000);
}

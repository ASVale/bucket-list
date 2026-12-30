/**
 * Skia, the drawing engine of the forms and maps. On a phone it is part of the
 * app, so there is nothing to wait for. See `engine.web.ts` for the browser.
 */
export function withEngine<T>(load: () => Promise<T>): Promise<T> {
  return load();
}

/** Fetch the engine before it is asked for. Nothing to do on a phone. */
export function warmEngine(): void {}

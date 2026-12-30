// Web entry. Skia's engine (CanvasKit, 3 MB) is not loaded here: the first
// screen does not use it, so it follows in the background and anything drawn
// with it waits for it (`src/forms/shared/engine.web.ts`).
//
// `@expo/metro-runtime` MUST stay the first import so Fast Refresh works.
import '@expo/metro-runtime';
import { App } from 'expo-router/build/qualified-entry';
import { renderRootComponent } from 'expo-router/build/renderRootComponent';

import { startFonts } from './src/theme/fonts';
import { loadFonts } from './src/theme/loading';
import { fetchFirstScreens } from './src/ui/shell/ahead';

// The first screen waits for its typefaces (`src/app/_layout.tsx`). Asked for
// here, they come down the wire beside the code of the screen, not after it.
// (Left out of a build made to measure how things were before: `src/forms/shared/baseline.ts`.)
if (process.env.EXPO_PUBLIC_PERF_BASELINE !== '1') void loadFonts(startFonts);
fetchFirstScreens(window.location.pathname).then(() => renderRootComponent(App));

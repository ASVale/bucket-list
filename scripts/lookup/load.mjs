// Loads the app's own TypeScript in node: the "@/" alias, no file endings, and
// types taken off by the project's TypeScript. Run from the project folder.
import fs from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const src = pathToFileURL(path.resolve('src') + path.sep);
const ts = createRequire(src)('typescript');

registerHooks({
  resolve(specifier, context, next) {
    const ours = specifier.startsWith('@/') || (specifier.startsWith('.') && context.parentURL?.startsWith(src.href));
    if (!ours) return next(specifier, context);
    const at = specifier.startsWith('@/') ? new URL(specifier.slice(2), src) : new URL(specifier, context.parentURL);
    const url = ['', '.ts', '/index.ts'].map((end) => new URL(at.href + end)).find((one) => fs.existsSync(one) && fs.statSync(one).isFile());
    return url ? { url: url.href, shortCircuit: true } : next(specifier, context);
  },
  load(url, context, next) {
    if (!url.startsWith(src.href) || !url.endsWith('.ts')) return next(url, context);
    const { outputText } = ts.transpileModule(fs.readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});

export const load = (file) => import(new URL(`${file}.ts`, src).href);

// A plain static host for an exported web build, the way a real one would
// serve it: files as they are, gzip for text, hashed files kept for a year,
// `index.html` checked every time, and any unknown path answered with
// `index.html` (the export is a single-page app: `web.output` is "single").
//
//   node scripts/perf/lib/serve.mjs <folder> [port]
//
// `serve(dir, port)` is what `measure.mjs` uses. Nothing is logged.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};
/** What a host squeezes on the way out. Fonts as .ttf squeeze well too; .woff2 and pictures are left. */
const SQUEEZED = new Set(['.html', '.js', '.json', '.css', '.wasm', '.ttf', '.otf', '.svg']);
/** Names with a content hash in them never change, so a browser may keep them. */
const HASHED = /[.-][0-9a-f]{20,}\.[a-z0-9]+$/;

/** `base` is the folder the site was built to be served from, if any (`/bucket-list`). */
export async function serve(dir, port = 8477, base = '') {
  const root = path.resolve(dir);
  /** path → { body, gz, type, etag } */
  const kept = new Map();
  const load = async (file) => {
    if (kept.has(file)) return kept.get(file);
    const body = await readFile(file);
    const ext = path.extname(file).toLowerCase();
    const entry = {
      body,
      gz: SQUEEZED.has(ext) ? gzipSync(body, { level: 6 }) : null,
      type: TYPES[ext] ?? 'application/octet-stream',
      etag: `"${body.length.toString(16)}-${(await stat(file)).mtimeMs.toString(16)}"`,
    };
    kept.set(file, entry);
    return entry;
  };

  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      let file = path.join(root, decodeURIComponent(url.pathname.startsWith(`${base}/`) ? url.pathname.slice(base.length) : url.pathname));
      if (!file.startsWith(root)) {
        response.writeHead(403).end();
        return;
      }
      let found = await stat(file).catch(() => null);
      const looksLikeFile = /\.[a-z0-9]{2,5}$/i.test(url.pathname);
      if (!found?.isFile()) {
        if (looksLikeFile) {
          response.writeHead(404).end();
          return;
        }
        file = path.join(root, 'index.html');
        found = await stat(file);
      }
      const entry = await load(file);
      const hashed = HASHED.test(file);
      const headers = {
        'Content-Type': entry.type,
        'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
        ETag: entry.etag,
        Vary: 'Accept-Encoding',
      };
      if (request.headers['if-none-match'] === entry.etag) {
        response.writeHead(304, headers).end();
        return;
      }
      const gz = entry.gz && /\bgzip\b/.test(request.headers['accept-encoding'] ?? '');
      const body = gz ? entry.gz : entry.body;
      if (gz) headers['Content-Encoding'] = 'gzip';
      headers['Content-Length'] = body.length;
      response.writeHead(200, headers);
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch {
      response.writeHead(500).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return {
    url: `http://127.0.0.1:${port}${base}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, port] = process.argv.slice(2);
  if (!dir) {
    console.error('usage: node scripts/perf/lib/serve.mjs <folder> [port]');
    process.exit(2);
  }
  const { url } = await serve(dir, port ? Number(port) : 8477);
  console.log(`serving ${dir} at ${url} (Ctrl+C to stop)`);
}

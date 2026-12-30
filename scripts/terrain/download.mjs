/**
 * Fetches the one file the fells are drawn from: OS Terrain 50, the ASCII grid
 * for Great Britain, from Ordnance Survey's own downloads service. It is about
 * 162 MB and goes in scripts/terrain/.cache, which git ignores.
 *
 *   node scripts/terrain/download.mjs
 */
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), '.cache');
const LISTING = 'https://api.os.uk/downloads/v1/products/Terrain50/downloads';
const NAME = 'terr50_gagg_gb.zip';
/** Deliberately generic: never put a name, email or project URL in here. */
const headers = { 'User-Agent': 'bucket-list-terrain/1.0' };

const get = async (url) => {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${response.status} from ${url}`);
  return response;
};

const entry = (await (await get(LISTING)).json()).find((one) => one.fileName === NAME);
if (!entry) throw new Error(`${NAME} is not on the listing`);
console.log(`${entry.url}\nlisted as ${entry.size} bytes`);
const body = Buffer.from(await (await get(entry.url)).arrayBuffer());
const md5 = createHash('md5').update(body).digest('hex');
console.log(`got ${body.length} bytes, md5 ${md5}${entry.md5 ? `, listed ${entry.md5}` : ''}`);
if (body.length !== entry.size) throw new Error('wrong size: not saved');
if (entry.md5 && md5 !== entry.md5.toLowerCase()) throw new Error('wrong checksum: not saved');

mkdirSync(CACHE, { recursive: true });
writeFileSync(path.join(CACHE, `${NAME}.part`), body);
renameSync(path.join(CACHE, `${NAME}.part`), path.join(CACHE, NAME));
console.log(`saved ${path.join(CACHE, NAME)}`);

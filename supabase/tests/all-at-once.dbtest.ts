/** `docs/server-setup.md` has every migration pasted into the SQL editor in one go, which runs them as one. */
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { startEmpty } from './harness';

test('all the migrations run as one', async () => {
  const pg = await startEmpty();
  const all = readdirSync(join(__dirname, '..', 'migrations')).sort().map((file) => readFileSync(join(__dirname, '..', 'migrations', file), 'utf8'));
  await pg.exec('set role migrator');
  await pg.exec(`begin;\n${all.join('\n')}\ncommit;`);
  await pg.close();
});

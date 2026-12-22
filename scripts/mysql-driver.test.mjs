import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

test('the runtime Prisma CLI and every locked mysql2 copy use the patched driver', () => {
  const require = createRequire(import.meta.url);
  const prisma = createRequire(require.resolve('prisma/package.json'));
  const { version } = prisma('mysql2/package.json');
  const [major, minor] = version.split('.').map(Number);
  assert.ok(major > 3 || (major === 3 && minor >= 25), 'GHSA-f763-mv98-7rv9 requires mysql2 3.25.0 or later');

  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  const drivers = Object.entries(lock.packages).filter(([path]) => /(^|\/)node_modules\/mysql2$/.test(path));
  assert.deepEqual([...new Set(drivers.map(([, pkg]) => pkg.version))], [version]);
});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { z } from 'zod';

test('the API and inference broker resolve one patched HTTP adapter across the production graph', async () => {
  const name = '@hono/node-server';
  const { packages } = z.object({ packages: z.record(z.string(), z.object({ version: z.string().optional() })) })
    .parse(JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8')));
  const { dependencies } = z.object({ dependencies: z.record(z.string(), z.string()) })
    .parse(JSON.parse(await readFile(new URL('../services/runtime/package.json', import.meta.url), 'utf8')));
  const version = z.string().regex(/^\d+\.\d+\.\d+$/).parse(dependencies[name]);
  const [major = 0, minor = 0, patch = 0] = version.split('.').map(Number);
  assert.ok(major > 2 || (major === 2 && (minor > 1 || (minor === 1 && patch >= 13))));
  const entries = Object.entries(packages).filter(([path]) => path.endsWith('node_modules/' + name));
  assert.deepEqual(entries.map(([path, entry]) => [path, entry.version]), [['node_modules/' + name, version]]);
});

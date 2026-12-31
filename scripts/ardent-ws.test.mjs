import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

test('Ardent resolves ws with the WebSocket DoS fixes', () => {
  const require = createRequire(import.meta.url);
  const ardent = createRequire(require.resolve('@hivemagnus/ardent'));
  const { version } = ardent('ws/package.json');
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const [major, minor, patch] = version.split('.').map(Number);
  assert.ok(major > 8 || (major === 8 && (minor > 23 || (minor === 23 && patch >= 4))), `Expected ws >=8.23.4, got ${version}`);
});

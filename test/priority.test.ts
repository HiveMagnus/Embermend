import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prioritize, storedPriority } from '@hivemagnus/embermend-core';
import { finding } from './fixtures.js';
test('priority records uncertainty and increases with business impact and age', () => {
  const now = new Date('2026-11-10T00:00:00Z');
  const fresh = prioritize(finding(), now.toISOString(), 'unknown', now);
  const critical = prioritize(finding(), '2026-09-01T00:00:00Z', 'critical', now);
  assert.ok(critical.priority > fresh.priority); assert.equal(fresh.risk?.exposure, 'unknown');
  assert.equal(fresh.risk?.fixAvailability, 'unknown'); assert.ok(fresh.risk?.factors.some(item => item.reason === 'exposure:unknown'));
  assert.equal(critical.risk?.firstSeenAt, '2026-09-01T00:00:00Z');
});
test('the computed priority is the floor; a higher reported priority is kept as its own factor', () => {
  const now = new Date('2026-11-10T00:00:00Z');
  const computed = prioritize(finding(), now.toISOString(), 'unknown', now);
  const sum = (value: ReturnType<typeof storedPriority>) => value.risk?.factors.reduce((total, item) => total + item.points, 0);
  assert.deepEqual(storedPriority(0, computed), computed, 'a lower reported priority cannot hide a finding');
  assert.deepEqual(storedPriority(computed.priority, computed), computed);
  const raised = storedPriority(computed.priority + 20, computed);
  assert.equal(raised.priority, computed.priority + 20); assert.deepEqual(raised.risk?.factors.at(-1), { reason: 'reported-priority', points: 20 }); assert.equal(sum(raised), raised.priority);
  assert.deepEqual(raised.risk?.factors.slice(0, -1), computed.risk?.factors);
});

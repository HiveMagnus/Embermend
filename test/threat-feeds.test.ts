import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeThreatSignals, threatSignalLookup, threatSignals } from '@hivemagnus/embermend-integrations';
test('unavailable threat feeds remain unknown rather than negative evidence', () => {
  const [result] = normalizeThreatSignals(['CVE-2026-12345'], null, null);
  assert.ok(result); assert.equal(result.kev, null); assert.equal(result.epss, null); assert.equal(result.failures.length, 2);
});
test('dated KEV and EPSS evidence preserves its meaning and staleness', () => {
  const kev = { catalogVersion: '2026.11.10', dateReleased: '2026-11-10T00:00:00Z', vulnerabilities: [{ cveID: 'CVE-2026-12345', dateAdded: '2026-11-09' }] };
  const epss = { status: 'OK', data: [{ cve: 'CVE-2026-12345', epss: '0.41', percentile: '0.98', date: '2026-11-09' }] };
  const [result] = normalizeThreatSignals(['CVE-2026-12345'], kev, epss, new Date('2026-11-10T01:00:00Z'));
  assert.ok(result?.epss); assert.equal(result.kev?.listed, true); assert.equal(result.epss.score, 0.41); assert.match(result.epss.meaning, /not an asset/); assert.equal(result.epss.stale, false);
  const [stale] = normalizeThreatSignals(['CVE-2026-12345'], kev, epss, new Date('2026-12-10T01:00:00Z')); assert.equal(stale?.kev?.stale, true); assert.equal(stale?.epss?.stale, true);
});
test('one lookup downloads the KEV catalog once for all of its batches; threatSignals still serves one batch', async () => {
  const kev = { catalogVersion: 'fixture-catalog', dateReleased: new Date().toISOString(), vulnerabilities: [{ cveID: 'CVE-2026-20001', dateAdded: '2026-11-09' }] };
  const fetched: string[] = []; const original = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(input instanceof Request ? input.url : input); fetched.push(url.hostname);
    return url.hostname === 'www.cisa.gov' ? Response.json(kev) : Response.json({ status: 'OK', data: [] });
  };
  try {
    const lookup = threatSignalLookup();
    const batches = [await lookup(['CVE-2026-10001']), await lookup(['CVE-2026-20001']), await lookup([])];
    assert.deepEqual(fetched, ['www.cisa.gov', 'api.first.org', 'api.first.org'], 'the catalog once, EPSS for each batch that has CVEs');
    assert.equal(batches[0]?.[0]?.kev?.listed, false); assert.equal(batches[1]?.[0]?.kev?.listed, true); assert.deepEqual(batches[2], []);
    fetched.length = 0;
    const [single] = await threatSignals(['CVE-2026-20001']);
    assert.equal(single?.kev?.listed, true); assert.deepEqual(fetched.sort(), ['api.first.org', 'www.cisa.gov']);
    await assert.rejects(threatSignalLookup()(Array.from({ length: 101 }, (_, index) => `CVE-2026-${30000 + index}`)), /exceeds 100 CVEs/);
  } finally { globalThis.fetch = original; }
});

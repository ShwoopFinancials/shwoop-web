'use strict';
// Run: node --test tests/pipeline/*.test.js   (no network; uses saved fixtures)
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const S = require('../../scripts/lib/sources'), C = require('../../scripts/lib/common'), E = require('../../scripts/lib/earnings');
const fx = n => fs.readFileSync(path.join(__dirname, 'fixtures', n), 'utf8');

test('zonedToDate handles DST', () => {
  assert.strictEqual(C.zonedToDate(2026, 12, 1, 8, 30, 'America/New_York').toISOString(), '2026-12-01T13:30:00.000Z');
  assert.strictEqual(C.zonedToDate(2026, 7, 1, 8, 30, 'America/New_York').toISOString(), '2026-07-01T12:30:00.000Z');
});
test('impact rules', () => {
  const r = C.rateImpact;
  ['Nonfarm Payrolls', 'CPI', 'FOMC Meeting', 'FOMC Press Conference', 'GDP (Advance Estimate)', 'PCE / Personal Income and Outlays'].forEach(t => assert.strictEqual(r(t), 'High', t));
  ['Initial Jobless Claims', 'FOMC Minutes', 'JOLTS Job Openings', 'ISM Manufacturing PMI', 'Retail Sales', 'Speech - Governor Lisa D. Cook'].forEach(t => assert.strictEqual(r(t), 'Medium', t));
  assert.strictEqual(r('Construction Spending'), 'Low');
  ['Meeting Minutes Review', 'Minutes of a Town Hall'].forEach(t => assert.strictEqual(r(t), 'Low', t)); // bare "minutes" no longer matches
});
test('fed parser', () => {
  const ev = S.parseFed(fx('fed.json'));
  assert.ok(ev.length >= 3);
  const t = ev.find(e => /Testimony/.test(e.title));
  assert.strictEqual(t.date, '2026-12-01T15:00:00.000Z');
  assert.strictEqual(t.forecast, null); assert.strictEqual(t.country, 'USD');
  assert.ok(ev.find(e => /Speech/.test(e.title)).impact === 'Medium');
});
test('bls ics parser', () => {
  const ev = S.parseBlsIcs(fx('bls.ics'));
  const nfp = ev.find(e => e.title === 'Nonfarm Payrolls');
  assert.ok(nfp && nfp.impact === 'High' && nfp.forecast === null);
  assert.ok(ev.find(e => e.title === 'Unemployment Rate'));
  assert.ok(!ev.find(e => /Metropolitan/.test(e.title)));
});
test('bea parser', () => {
  const ev = S.parseBeaHtml(fx('bea.html'));
  const g = ev.find(e => /Third/.test(e.title));
  assert.strictEqual(g.date, '2026-12-23T13:30:00.000Z');
  assert.ok(!ev.find(e => /County/.test(e.title)));
});
test('claims rule: Thursday 07:30 CT, Thanksgiving moves to Wednesday', () => {
  const ev = S.claimsEvents('2026-11-23', '2026-12-04');
  assert.deepStrictEqual(ev.map(e => e.date), ['2026-11-25T13:30:00.000Z', '2026-12-03T13:30:00.000Z']);
});
test('bls api previous values', () => {
  const p = S.previousFromBls(JSON.parse(fx('bls-api.json')));
  assert.strictEqual(p['Nonfarm Payrolls'], '+100K');
  assert.strictEqual(p['Unemployment Rate'], '4.3%');
});
test('earnings disabled by default, mapped when enabled', async () => {
  assert.deepStrictEqual(await E.fetchEarnings({}, '2026-12-01'), []);
  assert.deepStrictEqual(await E.fetchEarnings({ SHWOOP_EARNINGS: 'finnhub' }, '2026-12-01'), []);
  const m = await E.fetchEarnings({ SHWOOP_EARNINGS: 'finnhub', FINNHUB_API_KEY: 'x' }, '2026-12-01',
    async () => ({ ok: true, json: async () => ({ earningsCalendar: [{ symbol: 'ABC', hour: 'bmo', epsEstimate: 1.2, date: '2026-12-01' }] }) }));
  assert.strictEqual(m[0].time, 'time-pre-market'); assert.strictEqual(m[0].epsForecast, '1.2');
});

test('assessSources refuses to overwrite good data when a source silently parses to zero (bug: empty brief.json written with a fresh timestamp)', () => {
  assert.strictEqual(S.assessSources({ fed: 3, bls_ics: 4, bea: 2 }, {}).ok, true);
  assert.strictEqual(S.assessSources({ fed: 0, bls_ics: 0, bea: 0 }, { fed: 'failed: HTTP 500' }).ok, false);
  assert.strictEqual(S.assessSources({ fed: 3, bls_ics: 0, bea: 2 }, { bls_ics: 'ok' }).ok, false);
  const b = S.assessSources({ fed: 3, bls_ics: 4, bea: 0 }, { bea: 'ok' });
  assert.strictEqual(b.ok, true); assert.ok(/layout may have changed/.test(b.warnings[0]));
});

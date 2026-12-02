'use strict';
// Actual + archive + release window. No live network: BLS responses are a recorded fixture (fetched 2026-12-01, latest month = Oct 2026).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const A = require('../../scripts/lib/actual'), { archiveDay } = require('../../scripts/lib/archive'), { run } = require('../../scripts/refresh-actuals');
const { validateBrief, validateArchive, validateIndex } = require('../../scripts/lib/schema'), { centralDate } = require('../../scripts/lib/common');
const FX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/bls-v1-actual.json'), 'utf8'));
const clone = o => JSON.parse(JSON.stringify(o));
const ev = (title, date, x) => Object.assign({ title, country: 'USD', date, impact: 'High', forecast: null, previous: null, actual: null, source: 'bls.gov' }, x);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'brief-'));
const resp = j => async () => ({ ok: true, json: async () => j });
const NO_NET = async () => { throw new Error('network must not be used'); };
const withMonth = (j, id, year, period, value) => { const c = clone(j); c.Results.series.find(s => s.seriesID === id).data.unshift({ year, period, value, footnotes: [{}] }); return c; };

test('formats from the recorded BLS response: JOLTS Oct actual, previous = Sept; units and signs', () => {
  const m = A.byMonth(FX);
  assert.deepStrictEqual(A.resolve('JOLTS Job Openings', '2026-12-01T15:00:00.000Z', m), { actual: '7.74M', previous: '7.53M' });
  assert.deepStrictEqual(A.resolve('Nonfarm Payrolls', '2026-11-06T13:30:00.000Z', m), { actual: '+165K', previous: '+60K' }); // ref Oct
  assert.strictEqual(A.resolve('Unemployment Rate', '2026-11-06T13:30:00.000Z', m).actual, '4.1%');
  assert.strictEqual(A.resolve('CPI', '2026-11-13T14:30:00.000Z', m).actual, '0.4% m/m');
  assert.strictEqual(A.resolve('PPI', '2026-11-13T14:30:00.000Z', m).actual, '0.3% m/m');
});
test('actual only when the official period matches the event: Dec 4 jobs (ref Nov) stay null while data ends in Oct', () => {
  const e = [ev('Nonfarm Payrolls', '2026-12-04T13:30:00.000Z'), ev('Unemployment Rate', '2026-12-04T13:30:00.000Z'), ev('JOLTS Job Openings', '2026-12-01T15:00:00.000Z')];
  A.applyBls(e, FX, new Date('2026-12-04T14:00:00Z'));
  assert.strictEqual(e[0].actual, null); assert.strictEqual(e[1].actual, null);
  assert.strictEqual(e[0].previous, '+165K'); assert.strictEqual(e[1].previous, '4.1%'); // previous = last month's own value
  assert.strictEqual(e[2].actual, '7.74M');
  // when Nov appears it fills; a future-dated event never gets one
  const nov = withMonth(withMonth(FX, 'CES0000000001', '2026', 'M11', '159400'), 'LNS14000000', '2026', 'M11', '4.2');
  const f = [ev('Nonfarm Payrolls', '2026-12-04T13:30:00.000Z'), ev('Unemployment Rate', '2026-12-04T13:30:00.000Z')];
  A.applyBls(f, nov, new Date('2026-12-04T13:31:00Z'));
  assert.deepStrictEqual([f[0].actual, f[1].actual], ['+107K', '4.2%']);
  const g = [ev('Nonfarm Payrolls', '2026-12-04T13:30:00.000Z')]; A.applyBls(g, nov, new Date('2026-12-04T13:00:00Z'));
  assert.strictEqual(g[0].actual, null);
});
test('bad values are never turned into numbers; BEA/Fed/claims have no source so stay null', () => {
  const bad = clone(FX); bad.Results.series[1].data[0].value = '-'; bad.Results.series[0].data[0].value = '';
  const m = A.byMonth(bad);
  assert.strictEqual(m.LNS14000000['2026-10'], undefined); assert.strictEqual(m.CES0000000001['2026-10'], undefined);
  const e = [ev('GDP (Advance Estimate)', '2026-12-01T13:30:00.000Z', { source: 'bea.gov' }), ev('FOMC Meeting', '2026-12-01T19:00:00.000Z', { source: 'federalreserve.gov' }), ev('Initial Jobless Claims', '2026-12-01T13:30:00.000Z')];
  assert.strictEqual(A.applyBls(e, FX, new Date('2026-12-02T00:00:00Z')), 0); e.forEach(x => assert.strictEqual(x.actual, null));
  assert.ok(!e.some(x => A.isDue(x, new Date('2026-12-01T14:00:00Z'))));
});
test('reference month is DST-safe (Central date of the release, not UTC)', () => {
  assert.strictEqual(A.refMonth('2026-01-02T14:30:00Z', 1), '2025-12'); // year boundary
  assert.strictEqual(A.refMonth('2026-07-02T12:30:00Z', 1), '2026-06'); // 7:30 CDT
  assert.strictEqual(A.refMonth('2026-12-01T06:00:00Z', 1), '2026-11'); // 00:00 CST on Dec 1
  assert.strictEqual(A.refMonth('2026-12-01T05:59:00Z', 1), '2026-10'); // still Nov 30 in Central
  assert.strictEqual(A.refMonth('2026-03-01T12:00:00Z', 2), '2026-01');
});
test('release window: due from the release time until 2 hours later, only with actual null', () => {
  const e = ev('CPI', '2026-12-10T13:30:00.000Z'), at = s => new Date(s);
  assert.ok(!A.isDue(e, at('2026-12-10T13:29:59Z'))); assert.ok(A.isDue(e, at('2026-12-10T13:30:00Z')));
  assert.ok(A.isDue(e, at('2026-12-10T15:30:00Z'))); assert.ok(!A.isDue(e, at('2026-12-10T15:30:01Z')));
  assert.ok(!A.isDue(Object.assign({}, e, { actual: '0.3% m/m' }), at('2026-12-10T14:00:00Z')));
});

function setup(events, now) {
  const dir = tmp(); fs.writeFileSync(path.join(dir, 'brief.json'), JSON.stringify({ source: 'official', generatedAt: '2026-12-01T12:00:00.000Z', events }));
  return { dir, env: { BRIEF_OUT_DIR: dir, BRIEF_NOW: now }, read: f => fs.readFileSync(path.join(dir, f), 'utf8') };
}
test('early exit: nothing due means no network and no writes', async () => {
  const s = setup([ev('JOLTS Job Openings', '2026-12-01T15:00:00.000Z'), ev('Nonfarm Payrolls', '2026-12-04T13:30:00.000Z')], '2026-12-01T20:00:00Z'); // 5h after JOLTS
  const before = s.read('brief.json');
  assert.match(await run(s.env, NO_NET), /nothing to do/); assert.strictEqual(s.read('brief.json'), before); assert.ok(!fs.existsSync(path.join(s.dir, 'archive')));
  assert.match(await run({ BRIEF_OUT_DIR: path.join(s.dir, 'missing') }, NO_NET), /nothing to do/);
});
test('due event: one query, actual filled, archive written, rerun is a no-op (idempotent)', async () => {
  const s = setup([ev('JOLTS Job Openings', '2026-12-01T15:00:00.000Z'), ev('Nonfarm Payrolls', '2026-12-04T13:30:00.000Z')], '2026-12-01T15:20:00Z');
  let calls = 0, body; const f = async (u, o) => { calls++; body = JSON.parse(o.body); assert.match(u, /publicAPI\/v1\//); assert.ok(!/key/i.test(JSON.stringify(o))); return resp(FX)(); };
  assert.match(await run(s.env, f), /actuals filled: 1/); assert.strictEqual(calls, 1); assert.ok(body.seriesid.length <= 25);
  const b = JSON.parse(s.read('brief.json')); assert.strictEqual(b.events[0].actual, '7.74M'); assert.strictEqual(b.events[1].actual, null);
  assert.deepStrictEqual(validateBrief(b), []); assert.strictEqual(b.generatedAt, '2026-12-01T12:00:00.000Z'); assert.strictEqual(b.actualsUpdatedAt, '2026-12-01T15:20:00.000Z');
  const a = JSON.parse(s.read('archive/2026-12-01.json')); assert.deepStrictEqual(validateArchive(a), []); assert.strictEqual(a.events.length, 1); assert.strictEqual(a.events[0].actual, '7.74M');
  assert.deepStrictEqual(JSON.parse(s.read('archive/index.json')), { dates: ['2026-12-01'] });
  const snap = [s.read('brief.json'), s.read('archive/2026-12-01.json')];
  assert.match(await run(s.env, NO_NET), /nothing to do/); assert.deepStrictEqual([s.read('brief.json'), s.read('archive/2026-12-01.json')], snap);
});
test('soft fail: HTTP error, network error, BLS daily limit and junk all leave files untouched', async () => {
  const s = setup([ev('JOLTS Job Openings', '2026-12-01T15:00:00.000Z')], '2026-12-01T15:20:00Z'), before = s.read('brief.json');
  for (const f of [async () => ({ ok: false, status: 503 }), async () => { throw new Error('ECONNRESET'); },
    resp({ status: 'REQUEST_NOT_PROCESSED', message: ['daily threshold for total number of requests allocated to the user has been reached'], Results: {} }), resp({ nope: 1 }), async () => ({ ok: true, json: async () => { throw new Error('bad json'); } })])
    assert.match(await run(s.env, f), /BLS unavailable/);
  assert.strictEqual(s.read('brief.json'), before); assert.ok(!fs.existsSync(path.join(s.dir, 'archive')));
  assert.match(await run(s.env, resp({ status: 'REQUEST_SUCCEEDED', Results: { series: [] } })), /no new actual/);
  assert.strictEqual(s.read('brief.json'), before);
});

test('archive naming uses the Central date across DST changes and midnight UTC', () => {
  assert.strictEqual(centralDate(new Date('2026-12-02T05:59:00Z')), '2026-12-01'); assert.strictEqual(centralDate(new Date('2026-12-02T06:00:00Z')), '2026-12-02');
  assert.strictEqual(centralDate(new Date('2026-03-08T07:59:00Z')), '2026-03-08'); // 1:59 CST, before spring forward
  assert.strictEqual(centralDate(new Date('2026-03-09T04:59:00Z')), '2026-03-08'); // 11:59 pm CDT
  assert.strictEqual(centralDate(new Date('2026-11-01T05:30:00Z')), '2026-11-01'); // 00:30 CDT, fall back day
  assert.strictEqual(centralDate(new Date('2026-11-02T05:59:00Z')), '2026-11-01'); // 23:59 CST
  const dir = tmp(), brief = { source: 'official', generatedAt: '2026-12-02T06:05:00.000Z', events: [ev('CPI', '2026-12-02T05:59:00.000Z'), ev('PPI', '2026-12-02T06:00:00.000Z')] };
  const r = archiveDay(dir, brief, new Date('2026-12-02T06:05:00Z'));
  assert.ok(r.file.endsWith('2026-12-02.json')); assert.deepStrictEqual(JSON.parse(fs.readFileSync(r.file)).events.map(e => e.title), ['PPI']);
});
test('archive: index sorted and unique, created once, updated only when events change, small', () => {
  const dir = tmp(), mk = (d, a) => ({ source: 'official', generatedAt: d + 'T12:00:00.000Z', events: [ev('JOLTS Job Openings', d + 'T15:00:00.000Z', { actual: a })] });
  assert.strictEqual(archiveDay(dir, mk('2026-12-03', null), new Date('2026-12-03T12:00:00Z')).changed, true);
  archiveDay(dir, mk('2026-12-01', null), new Date('2026-12-01T12:00:00Z'));
  assert.strictEqual(archiveDay(dir, Object.assign(mk('2026-12-03', null), { generatedAt: '2026-12-03T13:00:00.000Z' }), new Date('2026-12-03T13:00:00Z')).changed, false); // same events: untouched
  assert.strictEqual(archiveDay(dir, mk('2026-12-03', '7.74M'), new Date('2026-12-03T16:00:00Z')).changed, true); // actual arrived
  const ix = JSON.parse(fs.readFileSync(path.join(dir, 'archive/index.json'))); assert.deepStrictEqual(ix.dates, ['2026-12-01', '2026-12-03']); assert.deepStrictEqual(validateIndex(ix), []);
  const f = JSON.parse(fs.readFileSync(path.join(dir, 'archive/2026-12-03.json'))); assert.strictEqual(f.events[0].actual, '7.74M'); assert.deepStrictEqual(validateArchive(f), []);
});
test('schema validators reject bad data (including invented forecast and non-string actual)', () => {
  const ok = { source: 'official', generatedAt: '2026-12-01T12:00:00Z', events: [ev('CPI', '2026-12-10T13:30:00Z')] };
  assert.deepStrictEqual(validateBrief(ok), []);
  [x => { x.events[0].actual = 3; }, x => { x.events[0].forecast = '0.3%'; }, x => { x.events[0].impact = 'Huge'; }, x => { x.source = 'x'; }, x => { delete x.events[0].source; }]
    .forEach(m => { const c = clone(ok); m(c); assert.ok(validateBrief(c).length > 0); });
  assert.ok(validateIndex({ dates: ['2026-12-02', '2026-12-01'] }).length > 0);
});

'use strict';
// FRED as primary Actual/Previous source + history backfill. NO live network: fixtures in tests/pipeline/fixtures/fred/ are in FRED's
// series/observations response shape with SYNTHETIC values (see _note in each file). Latest observation: month series Oct 2026, GDP Q3 2026, claims week ending 2026-11-28.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const F = require('../../scripts/lib/fred'), { run } = require('../../scripts/refresh-actuals'), B = require('../../scripts/backfill-history');
const { validateBrief, validateHistory } = require('../../scripts/lib/schema');
const DIR = path.join(__dirname, 'fixtures/fred'), KEY = 'TESTKEY-not-a-real-key-0123456789';
const fx = id => JSON.parse(fs.readFileSync(path.join(DIR, id + '.json'), 'utf8'));
const DATA = Object.fromEntries(F.FRED_IDS.map(id => [id, fx(id)]));
const clone = o => JSON.parse(JSON.stringify(o));
const ev = (title, date, x) => Object.assign({ title, country: 'USD', date, impact: 'High', forecast: null, previous: null, actual: null, source: 'bls.gov' }, x);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fred-'));
const fredFetch = (calls, drop) => async (url) => {
  calls.push(url);
  if (!/^https:\/\/api\.stlouisfed\.org\/fred\/series\/observations\?/.test(url)) throw new Error('unexpected url');
  const id = /series_id=([A-Z0-9]+)/.exec(url)[1]; if (drop && drop.includes(id)) return { ok: false, status: 500 };
  return { ok: true, json: async () => fx(id) };
};
const BLS = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/bls-v1-actual.json'), 'utf8'));
const withObs = (id, date, value) => { const c = clone(DATA); c[id].observations.push({ date, value }); return c; };

test('every mapped series: units, formatting and previous = prior period of the same measure', () => {
  const r = (t, d) => F.resolve(t, d, DATA);
  assert.deepStrictEqual(r('Nonfarm Payrolls', '2026-11-06T13:30:00.000Z'), { actual: '+75K', previous: '+135K' });   // PAYEMS thousands, month-to-month change
  assert.deepStrictEqual(r('Unemployment Rate', '2026-11-06T13:30:00.000Z'), { actual: '4.4%', previous: '4.3%' });      // UNRATE percent
  assert.deepStrictEqual(r('CPI', '2026-11-13T14:30:00.000Z'), { actual: '0.2% m/m', previous: '0.2% m/m' });            // CPIAUCSL index -> m/m
  assert.deepStrictEqual(r('PPI', '2026-11-13T14:30:00.000Z'), { actual: '0.2% m/m', previous: '0.2% m/m' });            // PPIFIS final demand
  assert.deepStrictEqual(r('JOLTS Job Openings', '2026-12-01T15:00:00.000Z'), { actual: '7.74M', previous: '7.72M' });  // JTSJOL thousands -> millions, lag 2 (Dec 1 -> Oct)
  assert.deepStrictEqual(r('GDP (Advance Estimate)', '2026-10-29T12:30:00.000Z'), { actual: '3.6% q/q ann.', previous: '3.3% q/q ann.' }); // Q3, annualised
  assert.deepStrictEqual(r('PCE / Personal Income and Outlays', '2026-11-25T13:30:00.000Z'), { actual: '0.2% m/m', previous: '0.2% m/m' });
  const c = r('Initial Jobless Claims', '2026-12-03T13:30:00.000Z');                                                      // ICSA number -> K, week ending Sat 11-28
  assert.match(c.actual, /^\d{3}K$/); assert.match(c.previous, /^\d{3}K$/);
  assert.strictEqual(r('FOMC Meeting', '2026-12-09T19:00:00.000Z'), null);
});
test('reference period: month lag, quarter, claims week (Thursday and holiday Wednesday)', () => {
  const S = F.FRED_ACTUAL;
  assert.strictEqual(F.refKey(S['Nonfarm Payrolls'], '2026-12-04T13:30:00.000Z'), '2026-11');
  assert.strictEqual(F.refKey(S['JOLTS Job Openings'], '2026-12-01T15:00:00.000Z'), '2026-10');
  assert.strictEqual(F.refKey(S['Nonfarm Payrolls'], '2027-01-08T13:30:00.000Z'), '2026-12'); // year boundary
  assert.strictEqual(F.refKey(S['GDP (Advance Estimate)'], '2027-01-28T13:30:00.000Z'), '2026-10'); // Q4 2026
  assert.strictEqual(F.refKey(S['GDP (Third Estimate)'], '2026-12-23T13:30:00.000Z'), '2026-07');
  assert.strictEqual(F.refKey(S['Initial Jobless Claims'], '2026-12-03T13:30:00.000Z'), '2026-11-28');
  assert.strictEqual(F.refKey(S['Initial Jobless Claims'], '2026-11-25T13:30:00.000Z'), '2026-11-21'); // Thanksgiving week, released Wednesday
});
test('actual only when FRED has the matching period: Dec 4 jobs (ref Nov) stays null; fills once Nov exists; future event never filled', () => {
  const e = [ev('Nonfarm Payrolls', '2026-12-04T13:30:00.000Z'), ev('Unemployment Rate', '2026-12-04T13:30:00.000Z')];
  assert.strictEqual(F.applyFred(e, DATA, new Date('2026-12-04T14:00:00Z')), 0);
  assert.deepStrictEqual([e[0].actual, e[1].actual, e[0].previous, e[1].previous], [null, null, '+75K', '4.4%']);
  const nov = withObs('UNRATE', '2026-11-01', '4.5'); nov.PAYEMS.observations.push({ date: '2026-11-01', value: '160990' });
  const f = [ev('Nonfarm Payrolls', '2026-12-04T13:30:00.000Z'), ev('Unemployment Rate', '2026-12-04T13:30:00.000Z')];
  assert.strictEqual(F.applyFred(f, nov, new Date('2026-12-04T13:31:00Z')), 2);
  assert.deepStrictEqual([f[0].actual, f[1].actual], ['+110K', '4.5%']);
  const g = [ev('Unemployment Rate', '2026-12-04T13:30:00.000Z')]; F.applyFred(g, nov, new Date('2026-12-04T13:00:00Z'));
  assert.strictEqual(g[0].actual, null);
});
test('existing actual is never overwritten; missing (".") and bad values are never turned into numbers', () => {
  const e = [ev('Unemployment Rate', '2026-11-06T13:30:00.000Z', { actual: '9.9%' })];
  F.applyFred(e, DATA, new Date('2026-11-06T14:00:00Z')); assert.strictEqual(e[0].actual, '9.9%');
  const bad = clone(DATA); bad.UNRATE.observations.find(o => o.date === '2026-10-01').value = '.'; bad.PAYEMS.observations.find(o => o.date === '2026-10-01').value = '';
  assert.strictEqual(F.resolve('Unemployment Rate', '2026-11-06T13:30:00.000Z', bad).actual, null);
  assert.strictEqual(F.resolve('Nonfarm Payrolls', '2026-11-06T13:30:00.000Z', bad).actual, null);
  assert.strictEqual(F.fetchFred.length > 0, true);
});
test('refresh-actuals with a key: FRED GETs per series, key not in output or files; BLS not called', async () => {
  const dir = tmp(), calls = [];
  fs.writeFileSync(path.join(dir, 'brief.json'), JSON.stringify({ source: 'official', generatedAt: '2026-12-01T12:00:00Z', events: [ev('JOLTS Job Openings', '2026-12-01T15:00:00.000Z')] }));
  const msg = await run({ BRIEF_OUT_DIR: dir, BRIEF_NOW: '2026-12-01T15:05:00Z', FRED_API_KEY: KEY }, fredFetch(calls));
  const out = JSON.parse(fs.readFileSync(path.join(dir, 'brief.json'), 'utf8'));
  assert.deepStrictEqual([out.events[0].actual, out.events[0].previous], ['7.74M', '7.72M']); assert.deepStrictEqual(validateBrief(out), []);
  assert.strictEqual(calls.length, F.FRED_IDS.length); assert.ok(calls.every(u => u.startsWith('https://api.stlouisfed.org/')));
  const all = msg + fs.readdirSync(dir, { recursive: true }).filter(f => /\.json$/.test(f)).map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('');
  assert.ok(!all.includes(KEY));
});
test('claims and GDP become due only with a key (FRED); without a key refresh-actuals does nothing for them and never calls FRED', async () => {
  const mk = () => { const d = tmp(); fs.writeFileSync(path.join(d, 'brief.json'), JSON.stringify({ source: 'official', generatedAt: '2026-12-03T12:00:00Z', events: [ev('Initial Jobless Claims', '2026-12-03T13:30:00.000Z', { source: 'dol.gov (rule)' })] })); return d; };
  const calls = []; const none = await run({ BRIEF_OUT_DIR: mk(), BRIEF_NOW: '2026-12-03T13:40:00Z' }, async u => { calls.push(u); throw new Error('network must not be used'); });
  assert.match(none, /nothing to do/); assert.strictEqual(calls.length, 0);
  const d = mk(), c2 = []; const m = await run({ BRIEF_OUT_DIR: d, BRIEF_NOW: '2026-12-03T13:40:00Z', FRED_API_KEY: KEY }, fredFetch(c2));
  assert.match(m, /actuals filled: 1/); assert.match(JSON.parse(fs.readFileSync(path.join(d, 'brief.json'), 'utf8')).events[0].actual, /^\d{3}K$/);
});
test('no key: keyless BLS v1 path is unchanged and FRED is never contacted', async () => {
  const dir = tmp(), urls = [];
  fs.writeFileSync(path.join(dir, 'brief.json'), JSON.stringify({ source: 'official', generatedAt: '2026-12-01T12:00:00Z', events: [ev('JOLTS Job Openings', '2026-12-01T15:00:00.000Z')] }));
  const msg = await run({ BRIEF_OUT_DIR: dir, BRIEF_NOW: '2026-12-01T15:05:00Z' }, async u => { urls.push(u); return { ok: true, json: async () => BLS }; });
  assert.match(msg, /actuals filled: 1/); assert.deepStrictEqual(urls, ['https://api.bls.gov/publicAPI/v1/timeseries/data/']);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'brief.json'), 'utf8')).events[0].actual, '7.74M');
});
test('soft-fail: FRED down -> falls back to BLS; both down -> files untouched, no throw', async () => {
  const mk = () => { const d = tmp(); fs.writeFileSync(path.join(d, 'brief.json'), JSON.stringify({ source: 'official', generatedAt: '2026-12-01T12:00:00Z', events: [ev('JOLTS Job Openings', '2026-12-01T15:00:00.000Z')] })); return d; };
  const env = d => ({ BRIEF_OUT_DIR: d, BRIEF_NOW: '2026-12-01T15:05:00Z', FRED_API_KEY: KEY });
  const d1 = mk(), m1 = await run(env(d1), async u => { if (/stlouisfed/.test(u)) return { ok: false, status: 503 }; return { ok: true, json: async () => BLS }; });
  assert.match(m1, /actuals filled: 1/);
  const d2 = mk(), before = fs.readFileSync(path.join(d2, 'brief.json'), 'utf8'), m2 = await run(env(d2), async u => { if (/stlouisfed/.test(u)) throw new Error('boom ' + KEY); return { ok: false, status: 503 }; }); // FRED errors are swallowed inside fetchFred
  assert.match(m2, /unavailable/); assert.strictEqual(fs.readFileSync(path.join(d2, 'brief.json'), 'utf8'), before); assert.ok(!m2.includes(KEY));
});
test('backfill --recent: current + previous month only, one call per series, idempotent, updates index, quiet skip without a key', async () => {
  const out = tmp(), calls = [], env = { BRIEF_NOW: '2026-12-02T12:00:00Z', FRED_API_KEY: KEY, BRIEF_HISTORY_DIR: out };
  const r = await B.run(env, ['--recent'], fredFetch(calls)); assert.strictEqual(r.code, 0);
  assert.strictEqual(calls.length, F.FRED_IDS.length, 'about 12 calls: one per series'); assert.ok(calls.length <= 14);
  const files = fs.readdirSync(out).filter(n => n !== 'index.json').sort(); assert.ok(files.length >= 1 && files.length <= 2 && files.every(f => /^2026-1[12]\.json$/.test(f)), files.join());
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')).months, files.map(f => f.slice(0, 7)));
  const a = fs.readdirSync(out).map(n => fs.readFileSync(path.join(out, n), 'utf8'));
  const r2 = await B.run(Object.assign({}, env, { BRIEF_NOW: '2026-12-02T18:00:00Z' }), ['--recent'], fredFetch([])); assert.match(r2.msg, /0 month files written/);
  assert.deepStrictEqual(fs.readdirSync(out).map(n => fs.readFileSync(path.join(out, n), 'utf8')), a, 'unchanged run: byte-identical');
  const e2 = tmp(), nokey = await B.run({ BRIEF_NOW: '2026-12-02T12:00:00Z', BRIEF_HISTORY_DIR: e2 }, ['--recent'], fredFetch([])); assert.strictEqual(nokey.code, 0); assert.deepStrictEqual(fs.readdirSync(e2), []);
  assert.ok(!JSON.stringify([r, r2, nokey]).includes(KEY));
});
test('history backfill: dry-run from fixtures writes nothing; real run writes valid month files, idempotent; no key / partial data write nothing', async () => {
  const NOW = '2026-12-02T12:00:00Z', dry = await B.run({ BRIEF_NOW: NOW }, ['--dry-run']);
  assert.strictEqual(dry.code, 0); assert.match(dry.msg, /nothing written/);
  const out = tmp(), env = { BRIEF_NOW: NOW, FRED_API_KEY: KEY, BRIEF_HISTORY_DIR: out }, calls = [];
  const r = await B.run(env, ['--months=24'], fredFetch(calls)); assert.strictEqual(r.code, 0);
  assert.ok(fs.existsSync(path.join(out, 'index.json')), 'index.json written'); const files = fs.readdirSync(out).filter(n => n !== 'index.json').sort(); assert.strictEqual(files.length, 24); assert.strictEqual(files[0], '2024-12.json'); assert.strictEqual(files[23], '2026-11.json');
  for (const f of files) { const j = JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')); assert.deepStrictEqual(validateHistory(j), []); assert.ok(fs.statSync(path.join(out, f)).size < 8000); assert.ok(!JSON.stringify(j).includes(KEY)); }
  const oct = JSON.parse(fs.readFileSync(path.join(out, '2026-10.json'), 'utf8')).entries;
  assert.ok(oct.some(e => e.title === 'Unemployment Rate' && e.period === '2026-10' && e.actual === '4.4%' && e.previous === '4.3%'));
  assert.ok(oct.some(e => e.title === 'JOLTS Job Openings' && e.actual === '7.74M'));
  assert.ok(!oct.some(e => e.period !== '2026-10' && !/^2026-10-/.test(e.period)));
  const r2 = await B.run(Object.assign({}, env, { BRIEF_NOW: '2026-12-02T18:00:00Z' }), ['--months=24'], fredFetch([])); assert.match(r2.msg, /0 month files written/);
  const e2 = tmp(), nokey = await B.run({ BRIEF_NOW: NOW, BRIEF_HISTORY_DIR: e2 }, [], fredFetch([])); assert.strictEqual(nokey.code, 2); assert.deepStrictEqual(fs.readdirSync(e2), []);
  const part = await B.run({ BRIEF_NOW: NOW, FRED_API_KEY: KEY, BRIEF_HISTORY_DIR: e2 }, [], fredFetch([], ['ICSA'])); assert.strictEqual(part.code, 2); assert.deepStrictEqual(fs.readdirSync(e2), []);
});

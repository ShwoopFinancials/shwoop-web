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
  return { ok: true, json: async () => /output_type=4/.test(url) ? fx(id + '.release') : fx(id) };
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
  assert.strictEqual(calls.length, 2 * F.HISTORY_IDS.length, 'two calls per series: values + release dates'); assert.ok(calls.length <= 30);
  assert.strictEqual(calls.filter(u => /output_type=4&realtime_start=1776-07-04&realtime_end=9999-12-31/.test(u)).length, F.HISTORY_IDS.length); assert.strictEqual(calls.filter(u => /output_type=4/.test(u) === false && /realtime_/.test(u)).length, 0, 'value calls use the latest vintage (no realtime params)');
  const files = fs.readdirSync(out).filter(n => n !== 'index.json').sort(); assert.ok(files.length >= 1 && files.length <= 3 && files.every(f => /^2026-1[0-2]\.json$/.test(f)), files.join());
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
  assert.ok(fs.existsSync(path.join(out, 'index.json')), 'index.json written'); const files = fs.readdirSync(out).filter(n => n !== 'index.json').sort(); assert.strictEqual(files[0], '2024-12.json'); assert.strictEqual(files[files.length - 1], '2026-12.json', 'filed by RELEASE month: Dec 1 JOLTS');
  for (const f of files) { const j = JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')); assert.deepStrictEqual(validateHistory(j), []); assert.ok(fs.statSync(path.join(out, f)).size < 8000); assert.ok(!JSON.stringify(j).includes(KEY)); }
  const nov = JSON.parse(fs.readFileSync(path.join(out, '2026-11.json'), 'utf8')).entries, dec = JSON.parse(fs.readFileSync(path.join(out, '2026-12.json'), 'utf8')).entries;
  assert.ok(nov.some(e => e.title === 'Unemployment Rate' && e.period === '2026-10' && e.released === '2026-11-06' && e.actual === '4.4%' && e.previous === '4.3%'));
  assert.ok(dec.some(e => e.title === 'JOLTS Job Openings' && e.period === '2026-10' && e.released === '2026-12-01' && e.actual === '7.74M'));
  assert.ok(nov.some(e => e.title === 'Initial Jobless Claims' && e.period === '2026-10-31' && e.released === '2026-11-05'), 'claims released the Thursday after the week ends');
  assert.ok(nov.every(e => e.released ? e.released.slice(0, 7) === '2026-11' : e.period.slice(0, 7) === '2026-11'), 'file month = release month (or reference month without a release date)');
  assert.ok(nov.some(e => e.title === 'Retail Sales' && e.released === '2026-11-16' && /% m\/m$/.test(e.actual)));
  const r2 = await B.run(Object.assign({}, env, { BRIEF_NOW: '2026-12-02T18:00:00Z' }), ['--months=24'], fredFetch([])); assert.match(r2.msg, /0 month files written/);
  const e2 = tmp(), nokey = await B.run({ BRIEF_NOW: NOW, BRIEF_HISTORY_DIR: e2 }, [], fredFetch([])); assert.strictEqual(nokey.code, 2); assert.deepStrictEqual(fs.readdirSync(e2), []);
  const part = await B.run({ BRIEF_NOW: NOW, FRED_API_KEY: KEY, BRIEF_HISTORY_DIR: e2 }, [], fredFetch([], ['ICSA'])); assert.strictEqual(part.code, 2); assert.deepStrictEqual(fs.readdirSync(e2), []);
});

test('new history series: formats (m/m %, 1.31M, -$78.0B) and impact ratings; live schedule mapping unchanged', () => {
  const S = F.FRED_HISTORY_EXTRA, mk = vals => ({ '2026-09': vals[0], '2026-10': vals[1] });
  assert.strictEqual(F.fmt(S['Retail Sales'], mk([700000, 701400]), '2026-10'), '0.2% m/m');
  assert.strictEqual(F.fmt(S['Housing Starts'], mk([1280, 1310]), '2026-10'), '1.31M');
  assert.strictEqual(F.fmt(S['Trade Balance'], mk([-72500, -78012]), '2026-10'), '-$78.0B');
  assert.strictEqual(F.fmt(S['Trade Balance'], mk([-72500, 5000]), '2026-10'), '+$5.0B');
  assert.deepStrictEqual(Object.keys(S).map(t => require('../../scripts/lib/common').rateImpact(t)), ['Medium', 'Medium', 'Low', 'Medium', 'Low']);
  assert.ok(F.FRED_IDS.every(id => !Object.values(S).some(s => s.id === id)) && F.FRED_IDS.length === 8, 'FRED_IDS (live fetch) untouched');
  assert.ok(Object.keys(S).every(t => !F.FRED_ACTUAL[t]));
});
test('history: release dates come from output_type=4 data; implausible ones are dropped; files are re-keyed by release month (old reference-month entries move)', () => {
  const NOW = new Date('2026-12-02T12:00:00Z'), rel = Object.fromEntries(F.HISTORY_IDS.map(id => [id, fx(id + '.release')]));
  const by = B.buildHistory(DATA2(), NOW, 24, rel), cpi = Object.values(by).flat().filter(e => e.title === 'CPI' && e.period === '2026-10');
  assert.strictEqual(cpi.length, 1); assert.strictEqual(cpi[0].released, '2026-11-13'); assert.ok(by['2026-11'].includes(cpi[0]));
  const bad = clone(rel); bad.CPIAUCSL.observations.forEach(o => { o.realtime_start = '2013-05-01'; }); // bulk-load date, far from the period
  const by2 = B.buildHistory(DATA2(), NOW, 24, bad), c2 = Object.values(by2).flat().find(e => e.title === 'CPI' && e.period === '2026-10');
  assert.strictEqual(c2.released, undefined); assert.ok(by2['2026-10'].includes(c2), 'no usable release day: stays in the reference month (monthly group)');
  const none = B.buildHistory(DATA2(), NOW, 24), c3 = Object.values(none).flat().find(e => e.title === 'CPI' && e.period === '2026-10'); assert.strictEqual(c3.released, undefined);
  const dir = tmp(); B.writeMonths(dir, none, NOW); assert.ok(JSON.parse(fs.readFileSync(path.join(dir, '2026-10.json'), 'utf8')).entries.some(e => e.title === 'CPI' && e.period === '2026-10'));
  B.writeMonths(dir, by, NOW);
  assert.ok(!JSON.parse(fs.readFileSync(path.join(dir, '2026-10.json'), 'utf8')).entries.some(e => e.title === 'CPI' && e.period === '2026-10'), 'moved out of the old month file');
  assert.ok(JSON.parse(fs.readFileSync(path.join(dir, '2026-11.json'), 'utf8')).entries.some(e => e.title === 'CPI' && e.released === '2026-11-13'));
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')).months, fs.readdirSync(dir).filter(n => n !== 'index.json').map(n => n.slice(0, 7)).sort());
});
function DATA2() { return Object.fromEntries(F.HISTORY_IDS.map(id => [id, fx(id)])); }

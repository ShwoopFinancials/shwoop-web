#!/usr/bin/env node
'use strict';
// History backfill (manual or workflow_dispatch): ~24 months of past official values per event type -> data/history/YYYY-MM.json.
// Values come only from FRED (needs FRED_API_KEY) at the CURRENT vintage (latest revised). A second call per series (output_type=4, initial release only)
// gives each observation's first-published date = 'released'; entries are filed under the RELEASE month. No release date -> filed by reference month (monthly group).
// Usage: node scripts/backfill-history.js [--months=24 | --recent] [--dry-run] [--fixtures=DIR]
//   --recent   daily top-up: current and previous month only (two FRED calls per series, values + release dates, ~26), idempotent, updates index.json.
//              A missing key is a quiet skip (exit 0); the workflow also runs it with continue-on-error, so it never blocks the daily job.
//   --probe    real FRED fetch, prints per-series counts and sample release dates, writes nothing.
//   --dry-run  reads recorded fixtures (DIR/<SERIES>.json, default tests/pipeline/fixtures/fred), validates, prints a summary, writes nothing, needs no key.
// Env: FRED_API_KEY (never printed), BRIEF_HISTORY_DIR (default docs/data/history, the served folder), BRIEF_NOW (tests).
const fs = require('fs'), path = require('path');
const { UA } = require('./lib/common');
const F = require('./lib/fred');
const { validateHistory, validateHistoryIndex } = require('./lib/schema');
const { rateImpact } = require('./lib/common');

// title -> spec; GDP uses one 'latest estimate' row because FRED holds the current vintage, not the advance/second/third split.
const HISTORY = Object.assign({}, F.FRED_ACTUAL, F.FRED_HISTORY_EXTRA, { 'GDP (latest estimate)': F.FRED_ACTUAL['GDP (Advance Estimate)'] });
['GDP (Advance Estimate)', 'GDP (Second Estimate)', 'GDP (Third Estimate)'].forEach(t => delete HISTORY[t]);
const addM = (key, n) => { const [y, m] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

// A release day is trusted only if it falls after the period starts, not after now, and within a plausible lag (else the entry goes to the monthly group).
function okRelease(rel, key, per, now) {
  if (!rel || !/^\d{4}-\d{2}-\d{2}$/.test(rel)) return null;
  const start = Date.parse(key.length === 7 ? key + '-01' : key), t = Date.parse(rel), max = per === 'week' ? 21 : 150;
  return t >= start && t <= now.getTime() && (t - start) / 864e5 <= max ? rel : null;
}
// data: { seriesId: observationsJson }, rel: { seriesId: output_type=4 json } -> { 'YYYY-MM': [entries] }. Entries with a release day are filed under the RELEASE month.
function buildHistory(data, now, months, rel) {
  rel = rel || {};
  const cutoff = addM(now.toISOString().slice(0, 7), -months), out = {};
  for (const [title, spec] of Object.entries(HISTORY)) {
    if (!data[spec.id]) continue;
    const s = F.obsMap(data[spec.id], spec.per), rm = rel[spec.id] ? F.releaseMap(rel[spec.id], spec.per) : {};
    for (const key of Object.keys(s).sort()) {
      if (key.slice(0, 7) < cutoff && !(rm[key] && rm[key].slice(0, 7) >= cutoff)) continue;
      const actual = F.fmt(spec, s, key); if (!actual) continue;
      const released = okRelease(rm[key], key, spec.per, now), e = { title, period: key, impact: rateImpact(title), actual, previous: F.fmt(spec, s, F.before(spec, key)) };
      if (released) e.released = released;
      const mk = (released || key).slice(0, 7); (out[mk] = out[mk] || []).push(e);
    }
  }
  return out;
}
function writeMonths(dir, byMonth, now) {
  let files = 0;
  // An entry now filed under its release month must not linger in another month file (old reference-month keying).
  const moved = Object.entries(byMonth).flatMap(([m, es]) => es.map(e => [m, e]));
  try { for (const n of fs.readdirSync(dir).filter(n => /^\d{4}-\d{2}\.json$/.test(n))) {
    const m = n.slice(0, 7), f = path.join(dir, n); let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }
    const keep = (j.entries || []).filter(c => !moved.some(([mm, e]) => mm !== m && e.title === c.title && e.period === c.period));
    if (keep.length === (j.entries || []).length) continue;
    if (!keep.length) { fs.unlinkSync(f); continue; }
    j.entries = keep; j.generatedAt = now.toISOString(); fs.writeFileSync(f, JSON.stringify(j) + '\n');
  } } catch (e) { /* no folder yet */ }
  for (const [month, entries] of Object.entries(byMonth)) {
    const f = path.join(dir, month + '.json'); let cur = [];
    try { cur = JSON.parse(fs.readFileSync(f, 'utf8')).entries || []; } catch (e) { /* new file */ }
    const keep = cur.filter(c => !entries.some(n => n.title === c.title && n.period === c.period));
    const all = keep.concat(entries).sort((a, b) => a.title.localeCompare(b.title) || a.period.localeCompare(b.period));
    const obj = { month, source: 'fred.stlouisfed.org', generatedAt: now.toISOString(), entries: all };
    const errs = validateHistory(obj); if (errs.length) throw new Error('history ' + month + ' invalid: ' + errs[0]);
    const prev = (() => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } })();
    if (prev && JSON.stringify(prev.entries) === JSON.stringify(all)) continue; // unchanged: keep old generatedAt, no diff
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, JSON.stringify(obj) + '\n'); files++;
  }
  writeIndex(dir, now);
  return files;
}
// index.json lists every month file in the folder so the page knows how far back it can go.
function writeIndex(dir, now) {
  let months = []; try { months = fs.readdirSync(dir).filter(n => /^\d{4}-\d{2}\.json$/.test(n)).map(n => n.slice(0, 7)).sort(); } catch (e) { return; }
  const obj = { generatedAt: now.toISOString(), months };
  if (validateHistoryIndex(obj).length) throw new Error('history index invalid');
  const f = path.join(dir, 'index.json'); let prev = null; try { prev = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { /* new */ }
  if (prev && JSON.stringify(prev.months) === JSON.stringify(months)) return;
  fs.writeFileSync(f, JSON.stringify(obj) + '\n');
}
async function run(env, argv, fetchFn) {
  const probe = argv.includes('--probe'), dry = argv.includes('--dry-run'), mArg = argv.find(a => a.startsWith('--months=')), recent = argv.includes('--recent'), months = recent ? 1 : mArg ? +mArg.split('=')[1] : 24;
  const fxArg = argv.find(a => a.startsWith('--fixtures=')), now = env.BRIEF_NOW ? new Date(env.BRIEF_NOW) : new Date();
  if (!(months >= 1 && months <= 60)) return { code: 2, msg: 'months must be 1-60' };
  let data = {}, rel = {};
  if (dry) {
    const dir = fxArg ? fxArg.split('=')[1] : path.join(__dirname, '..', 'tests', 'pipeline', 'fixtures', 'fred');
    for (const id of F.HISTORY_IDS) {
      try { data[id] = JSON.parse(fs.readFileSync(path.join(dir, id + '.json'), 'utf8')); } catch (e) { /* missing fixture */ }
      try { rel[id] = JSON.parse(fs.readFileSync(path.join(dir, id + '.release.json'), 'utf8')); } catch (e) { /* no release fixture: entry goes to the monthly group */ }
    }
  } else {
    if (!env.FRED_API_KEY) return { code: recent ? 0 : 2, msg: 'FRED_API_KEY not set: nothing done' };
    const start = addM(now.toISOString().slice(0, 7), -months - 3) + '-01';
    [data, rel] = await Promise.all([F.fetchFred(F.HISTORY_IDS, env.FRED_API_KEY, fetchFn, start, UA), F.fetchFredReleases(F.HISTORY_IDS, env.FRED_API_KEY, fetchFn, start, UA)]);
  }
  if (Object.keys(data).length < F.HISTORY_IDS.length) return { code: 2, msg: 'FRED returned ' + Object.keys(data).length + '/' + F.HISTORY_IDS.length + ' series: nothing written' };
  const byMonth = buildHistory(data, now, months, rel), n = Object.values(byMonth).reduce((a, e) => a + e.length, 0);
  const dir = env.BRIEF_HISTORY_DIR ? path.resolve(env.BRIEF_HISTORY_DIR) : path.join(__dirname, '..', 'docs', 'data', 'history');
  if (probe) { const lines = ['probe (real FRED, nothing written): ' + n + ' entries in ' + Object.keys(byMonth).length + ' month files']; const per = {}; for (const e of Object.values(byMonth).flat()) { const p = per[e.title] = per[e.title] || { n: 0, rel: 0, s: [] }; p.n++; if (e.released) { p.rel++; if (p.s.length < 3) p.s.push(e.period + ' -> ' + e.released); } } for (const [t, p] of Object.entries(per)) lines.push(t + ': ' + p.n + ' entries, ' + p.rel + ' with release date' + (p.s.length ? ' e.g. ' + p.s.join('; ') : '')); if (argv.includes('--dump')) for (const [m, e] of Object.entries(byMonth)) lines.push('DUMP ' + JSON.stringify({ month: m, source: 'fred.stlouisfed.org', generatedAt: now.toISOString(), entries: e.slice().sort((a, b) => a.title.localeCompare(b.title) || a.period.localeCompare(b.period)) })); return { code: 0, msg: lines.join('\n') }; }
  if (dry) { for (const [m, e] of Object.entries(byMonth)) { const er = validateHistory({ month: m, source: 'fred.stlouisfed.org', generatedAt: now.toISOString(), entries: e }); if (er.length) return { code: 2, msg: 'invalid ' + m + ': ' + er[0] }; } return { code: 0, msg: 'dry-run: ' + n + ' entries in ' + Object.keys(byMonth).length + ' month files; nothing written' }; }
  return { code: 0, msg: n + ' entries; ' + writeMonths(dir, byMonth, now) + ' month files written to ' + path.relative(process.cwd(), dir) };
}
module.exports = { run, buildHistory, writeMonths, HISTORY };
if (require.main === module) run(process.env, process.argv.slice(2), fetch).then(r => { console.log(r.msg); process.exit(r.code); }, e => { console.log('backfill failed: ' + e.message); process.exit(1); });

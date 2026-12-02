#!/usr/bin/env node
'use strict';
// Release-window refresh. Exits in milliseconds (no network, no writes) unless an event with an automated source is due
// or was due within the last 2 hours and still has actual === null. Then: if FRED_API_KEY is set, FRED first (one GET per series, key never logged);
// then (FRED missing/unavailable/nothing new) ONE keyless BLS v1 query (all series). Fill matching actuals,
// rewrite brief.json and the day's archive. Idempotent. Fails soft: any error leaves files untouched and exits 0.
// Usage: node scripts/refresh-actuals.js   (BRIEF_OUT_DIR = folder holding brief.json, default data/; BRIEF_NOW = ISO time, tests only)
const fs = require('fs'), path = require('path');
const { UA } = require('./lib/common');
const A = require('./lib/actual');
const F = require('./lib/fred');
const { validateBrief } = require('./lib/schema');
const { archiveDay } = require('./lib/archive');

async function run(env, fetchFn) {
  const dir = env.BRIEF_OUT_DIR ? path.resolve(env.BRIEF_OUT_DIR) : path.join(__dirname, '..', 'data');
  const f = path.join(dir, 'brief.json'), now = env.BRIEF_NOW ? new Date(env.BRIEF_NOW) : new Date();
  let brief;
  try { brief = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return 'no brief.json yet: nothing to do'; }
  if (validateBrief(brief).length) return 'brief.json invalid: left untouched';
  if (!brief.events.some(e => A.isDue(e, now, undefined, env.FRED_API_KEY ? F.FRED_ACTUAL : undefined))) return 'no event due in the release window: nothing to do';
  let n = 0, msg = '';
  if (env.FRED_API_KEY) {
    const d = await F.fetchFred(F.FRED_IDS, env.FRED_API_KEY, fetchFn, (now.getUTCFullYear() - 2) + '-01-01', UA);
    if (Object.keys(d).length) n = F.applyFred(brief.events, d, now); else msg = 'FRED unavailable; ';
  }
  if (!n) { const r = await viaBls(brief, now, fetchFn); n = r.n; msg += r.msg; }
  if (!n) return msg;
  return finish(brief, f, dir, now, n);
}
async function viaBls(brief, now, fetchFn) {
  let json;
  try {
    const r = await fetchFn('https://api.bls.gov/publicAPI/v1/timeseries/data/', { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
      body: JSON.stringify({ seriesid: A.SERIES_IDS, startyear: String(now.getUTCFullYear() - 1), endyear: String(now.getUTCFullYear()) }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    json = await r.json();
    if (!json || json.status !== 'REQUEST_SUCCEEDED' || !json.Results) throw new Error('BLS said: ' + String(json && json.message).slice(0, 120));
  } catch (e) { return { n: 0, msg: 'BLS unavailable (' + e.message + '): files untouched, will retry next run' }; }
  const n = A.applyBls(brief.events, json, now);
  return { n, msg: n ? '' : 'BLS has no new actual yet' };
}
function finish(brief, f, dir, now, n) {
  brief.actualsUpdatedAt = now.toISOString(); // generatedAt stays the daily schedule refresh, so the daily gate and stale check are unaffected
  const bad = validateBrief(brief); if (bad.length) return 'refusing to write invalid brief: ' + bad[0];
  fs.writeFileSync(f, JSON.stringify(brief, null, 2));
  const a = archiveDay(dir, brief, now);
  return 'actuals filled: ' + n + '; archive ' + (a.changed ? 'updated' : 'unchanged');
}
module.exports = { run };
if (require.main === module) run(process.env, fetch).then(m => console.log(m), e => console.log('refresh-actuals failed soft: ' + e.message));

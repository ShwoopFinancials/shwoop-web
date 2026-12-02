#!/usr/bin/env node
'use strict';
// Official-source pipeline: Fed + BLS + BEA calendars, DOL claims rule, BLS API v1 previous values.
// Usage: node scripts/fetch-official.js [--dry-run] [--days=45]
// Consensus forecasts are licensed data: forecast is always null. See docs/DATA-SOURCES.md.
const fs = require('fs'), path = require('path');
const { UA } = require('./lib/common');
const S = require('./lib/sources');
const { fetchEarnings } = require('./lib/earnings');
const A = require('./lib/actual');
const F = require('./lib/fred');
const { validateBrief } = require('./lib/schema');
const { archiveDay } = require('./lib/archive');

const dry = process.argv.includes('--dry-run');
const daysArg = process.argv.find(a => a.startsWith('--days='));
const DAYS = daysArg ? +daysArg.split('=')[1] : 45;
const status = {};

async function get(name, url, opts) {
  try {
    const o = Object.assign({}, opts); o.headers = Object.assign({ 'User-Agent': UA }, o.headers);
    const r = await fetch(url, o);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = await r.text(); status[name] = 'ok'; return t;
  } catch (e) { status[name] = 'failed: ' + e.message; return null; }
}

async function main() {
  const now = new Date();
  const from = new Date(now.getTime() - 2 * 864e5), to = new Date(now.getTime() + DAYS * 864e5);
  const fromS = from.toISOString().slice(0, 10), toS = to.toISOString().slice(0, 10);
  let events = [];
  const [fed, ics, bea, bls] = await Promise.all([
    get('fed', 'https://www.federalreserve.gov/json/calendar.json'),
    get('bls_ics', 'https://www.bls.gov/schedule/news_release/bls.ics'),
    get('bea', 'https://www.bea.gov/news/schedule'),
    get('bls_api_v1', 'https://api.bls.gov/publicAPI/v1/timeseries/data/', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seriesid: A.SERIES_IDS, startyear: String(now.getFullYear() - 1), endyear: String(now.getFullYear()) }) })
  ]);
  const counts = {};
  const tryParse = (name, raw, fn) => { if (!raw) { counts[name] = 0; return; } try { const r = fn(raw); counts[name] = r.length; events = events.concat(r); } catch (e) { counts[name] = 0; status[name] = 'parse failed: ' + e.message; } };
  tryParse('fed', fed, S.parseFed); tryParse('bls_ics', ics, S.parseBlsIcs); tryParse('bea', bea, S.parseBeaHtml);
  events = events.concat(S.claimsEvents(fromS, toS));
  // FRED first when FRED_API_KEY is set (key never printed); keyless BLS v1 fills whatever FRED did not.
  if (process.env.FRED_API_KEY) {
    const d = await F.fetchFred(F.FRED_IDS, process.env.FRED_API_KEY, fetch, (now.getFullYear() - 2) + '-01-01', UA);
    const got = Object.keys(d).length; status.fred = got ? (got === F.FRED_IDS.length ? 'ok' : 'partial: ' + got + '/' + F.FRED_IDS.length + ' series') : 'failed';
    if (got) F.applyFred(events, d, now);
  }
  if (bls) { try { A.applyBls(events.filter(e => !(e.actual != null && e.previous != null)), JSON.parse(bls), now); } catch (e) { status.bls_api_v1 = 'parse failed'; } }
  events = events.filter(e => e.date >= from.toISOString() && e.date <= to.toISOString()).sort((a, b) => a.date.localeCompare(b.date));
  const seen = new Set(); events = events.filter(e => { const k = e.title + e.date; if (seen.has(k)) return false; seen.add(k); return true; });
  let earnings = [];
  try { earnings = await fetchEarnings(process.env, fromS); } catch (e) { earnings = []; }
  const verdict = S.assessSources(counts, status);
  verdict.warnings.forEach(w => { console.warn('WARNING:', w); });
  if (!verdict.ok) { console.error('REFUSING to write data/brief.json: ' + verdict.reason + ' (existing file left untouched)'); process.exit(2); }
  const out = { source: 'official', generatedAt: now.toISOString(), note: 'Official-source schedule (Fed, BLS, BEA, DOL rule). Forecasts not provided. Earnings optional.', sources: status, counts, warnings: verdict.warnings, events, earnings };
  const bad = validateBrief(out); if (bad.length) { console.error('REFUSING to write: invalid brief: ' + bad.slice(0, 5).join('; ')); process.exit(2); }
  if (dry) { console.log(JSON.stringify({ status, eventCount: events.length, sample: events.slice(0, 5), earnings: earnings.length }, null, 2)); return; }
  const f = path.join(process.env.BRIEF_OUT_DIR ? path.resolve(process.env.BRIEF_OUT_DIR) : path.join(__dirname, '..', 'data'), 'brief.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(out, null, 2));
  const arch = archiveDay(path.dirname(f), out, now);
  console.log('archive', arch.file, arch.changed ? 'written' : 'unchanged');
  console.log('wrote', f, events.length, 'events', JSON.stringify(status));
}
main().catch(e => { console.error(e); process.exit(1); });

'use strict';
// FRED (St. Louis Fed) as the PRIMARY Actual/Previous source when FRED_API_KEY is set; keyless BLS v1 (actual.js) stays the fallback.
// Rules: values come only from FRED; an actual is set ONLY when FRED has the observation for the event's reference period
// (month / quarter / week). Latest vintage is used (no realtime params): previous = prior period's current value. The key is read from
// env only and never logged, written or put in an error message. Terms: see shwoop-plans/products/fred-terms-and-series.md.
const { centralDate } = require('./common');

// title -> FRED series, formatting kind, period type and lag (periods between reference period and release).
const FRED_ACTUAL = {
  'Nonfarm Payrolls': { id: 'PAYEMS', kind: 'change', per: 'month', lag: 1 },
  'Unemployment Rate': { id: 'UNRATE', kind: 'rate', per: 'month', lag: 1 },
  'CPI': { id: 'CPIAUCSL', kind: 'mm', per: 'month', lag: 1 },
  'PPI': { id: 'PPIFIS', kind: 'mm', per: 'month', lag: 1 },
  'JOLTS Job Openings': { id: 'JTSJOL', kind: 'level', per: 'month', lag: 2 },
  'Initial Jobless Claims': { id: 'ICSA', kind: 'claims', per: 'week', lag: 1 },
  'GDP (Advance Estimate)': { id: 'A191RL1Q225SBEA', kind: 'gdp', per: 'quarter', lag: 1 },
  'GDP (Second Estimate)': { id: 'A191RL1Q225SBEA', kind: 'gdp', per: 'quarter', lag: 1 },
  'GDP (Third Estimate)': { id: 'A191RL1Q225SBEA', kind: 'gdp', per: 'quarter', lag: 1 },
  'PCE / Personal Income and Outlays': { id: 'PCEPI', kind: 'mm', per: 'month', lag: 1 } // headline PCE price index m/m
};
// History-only series (government sources: Census / Fed Board / BEA). NOT in FRED_ACTUAL or FRED_IDS, so the live schedule fetch is unchanged.
const FRED_HISTORY_EXTRA = {
  'Retail Sales': { id: 'RSAFS', kind: 'mm', per: 'month', lag: 1 },
  'Industrial Production': { id: 'INDPRO', kind: 'mm', per: 'month', lag: 1 },
  'Housing Starts': { id: 'HOUST', kind: 'houst', per: 'month', lag: 1 },
  'Durable Goods Orders': { id: 'DGORDER', kind: 'mm', per: 'month', lag: 1 },
  'Trade Balance': { id: 'BOPGSTB', kind: 'trade', per: 'month', lag: 2 }
};
const HISTORY_IDS = [...new Set([...Object.values(FRED_ACTUAL), ...Object.values(FRED_HISTORY_EXTRA)].map(s => s.id))];
const FRED_IDS = [...new Set(Object.values(FRED_ACTUAL).map(s => s.id))];

const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const addDays = (s, n) => { const t = new Date(s + 'T00:00:00Z'); return iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + n); };
const addMonths = (key, n) => { const [y, m] = key.split('-').map(Number); return iso(y, m - 1 + n, 1).slice(0, 7); };
// Key of the observation period the event reports, from its release date (Central calendar date).
function refKey(spec, isoDate) {
  const d = centralDate(new Date(isoDate)), [y, m] = d.split('-').map(Number);
  if (spec.per === 'month') return addMonths(y + '-' + String(m).padStart(2, '0'), -spec.lag);
  if (spec.per === 'quarter') return addMonths(y + '-' + String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0'), -3 * spec.lag);
  const dow = new Date(d + 'T00:00:00Z').getUTCDay(); // week ending the Saturday before the release
  return addDays(d, -(((dow + 1) % 7) || 7));
}
const before = (spec, key) => spec.per === 'month' ? addMonths(key, -1) : spec.per === 'quarter' ? addMonths(key, -3) : addDays(key, -7);

// FRED observations JSON -> { 'YYYY-MM' | 'YYYY-MM-DD': number } (month/quarter keyed by YYYY-MM; weekly by full date). '.' (missing) dropped.
function obsMap(json, per) {
  const out = {};
  for (const o of (json && json.observations) || []) {
    const v = Number(o.value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(o.date) && o.value !== '.' && o.value !== '' && Number.isFinite(v)) out[per === 'week' ? o.date : o.date.slice(0, 7)] = v;
  }
  return out;
}
// Formatted value of the series for key; null if any needed observation is missing.
function fmt(spec, s, key) {
  const v = s && s[key]; if (v === undefined) return null;
  if (spec.kind === 'rate') return v.toFixed(1) + '%';
  if (spec.kind === 'gdp') return v.toFixed(1) + '% q/q ann.';
  if (spec.kind === 'level') return (v / 1000).toFixed(2) + 'M';
  if (spec.kind === 'houst') return (v / 1000).toFixed(2) + 'M'; // thousands of homes, annual rate
  if (spec.kind === 'trade') return (v < 0 ? '-$' : '+$') + (Math.abs(v) / 1000).toFixed(1) + 'B'; // millions of dollars
  if (spec.kind === 'claims') return Math.round(v / 1000) + 'K';
  const p = s[before(spec, key)]; if (p === undefined || p === 0) return null;
  if (spec.kind === 'change') { const c = v - p; return (c >= 0 ? '+' : '-') + Math.abs(Math.round(c)) + 'K'; }
  return ((v / p - 1) * 100).toFixed(1) + '% m/m';
}
// data: { seriesId: observationsJson }. Returns { actual, previous } or null for unmapped titles.
function resolve(title, isoDate, data) {
  const spec = FRED_ACTUAL[title]; if (!spec || !data[spec.id]) return null;
  const s = obsMap(data[spec.id], spec.per), key = refKey(spec, isoDate);
  return { actual: fmt(spec, s, key), previous: fmt(spec, s, before(spec, key)) };
}
// Fill events in place: previous always (when known); actual only when empty, due (date <= now) and the reference period matches. Returns actuals filled.
function applyFred(events, data, now) {
  let n = 0;
  for (const e of events) {
    const r = resolve(e.title, e.date, data); if (!r) continue;
    if (r.previous) e.previous = r.previous;
    if (r.actual && e.actual == null && Date.parse(e.date) <= now.getTime()) { e.actual = r.actual; n++; }
  }
  return n;
}
// One GET per series (soft-fail per series). Returns { id: json } for the ones that worked. Errors are swallowed so the URL/key never reaches a log.
async function fetchFred(ids, key, fetchFn, startDate, ua) {
  const out = {};
  await Promise.all(ids.map(async id => {
    try {
      const u = 'https://api.stlouisfed.org/fred/series/observations?series_id=' + id + '&file_type=json&observation_start=' + startDate + '&api_key=' + encodeURIComponent(key);
      const r = await fetchFn(u, { headers: { 'User-Agent': ua || 'shwoop-brief' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); if (!j || !Array.isArray(j.observations)) throw new Error('no observations');
      out[id] = j;
    } catch (e) { /* soft: series simply missing */ }
  }));
  return out;
}
// output_type=4 = initial release only: each observation's realtime_start is the day it was first published. Soft-fail per series.
const RELEASE_Q = '&output_type=4&realtime_start=1776-07-04&realtime_end=9999-12-31';
async function fetchFredReleases(ids, key, fetchFn, startDate, ua) {
  const out = {};
  await Promise.all(ids.map(async id => {
    try {
      const u = 'https://api.stlouisfed.org/fred/series/observations?series_id=' + id + '&file_type=json&observation_start=' + startDate + RELEASE_Q + '&api_key=' + encodeURIComponent(key);
      const r = await fetchFn(u, { headers: { 'User-Agent': ua || 'shwoop-brief' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); if (!j || !Array.isArray(j.observations)) throw new Error('no observations');
      out[id] = j;
    } catch (e) { /* soft: no release dates for this series */ }
  }));
  return out;
}
// Release-date json -> same keys as obsMap, value = realtime_start (YYYY-MM-DD).
function releaseMap(json, per) {
  const out = {};
  for (const o of (json && json.observations) || []) if (/^\d{4}-\d{2}-\d{2}$/.test(o.date) && /^\d{4}-\d{2}-\d{2}$/.test(o.realtime_start || '')) out[per === 'week' ? o.date : o.date.slice(0, 7)] = o.realtime_start;
  return out;
}
module.exports = { FRED_HISTORY_EXTRA, HISTORY_IDS, fetchFredReleases, releaseMap, FRED_ACTUAL, FRED_IDS, refKey, obsMap, resolve, applyFred, fetchFred, before, fmt };

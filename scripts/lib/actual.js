'use strict';
// ACTUAL values from official sources. Keyless MVP: BLS public API v1 only (one POST, <=25 series/query, 25 queries/day).
// Rules: an actual is set ONLY when the official series has a value for the event's reference month. Never inferred, never guessed.
// BEA/Fed events have no source here (actual stays null). DOL claims: no verified machine-readable national SA feed -> null.
const { centralDate } = require('./common');

// title -> BLS series, how to format it, and how many months the reference month lags the release month.
const BLS_ACTUAL = {
  'Nonfarm Payrolls': { id: 'CES0000000001', kind: 'change', lag: 1 },
  'Unemployment Rate': { id: 'LNS14000000', kind: 'rate', lag: 1 },
  'CPI': { id: 'CUSR0000SA0', kind: 'mm', lag: 1 },
  'PPI': { id: 'WPSFD4', kind: 'mm', lag: 1 },
  'JOLTS Job Openings': { id: 'JTS000000000000000JOL', kind: 'level', lag: 2 }
};
const SERIES_IDS = [...new Set(Object.values(BLS_ACTUAL).map(s => s.id))];

const mkey = (y, m) => { const t = y * 12 + (m - 1); return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
const shift = (key, n) => { const [y, m] = key.split('-').map(Number); return mkey(y, m - n); };
// Reference month ('YYYY-MM') of an event released at isoDate (Central calendar date).
function refMonth(isoDate, lag) { const [y, m] = centralDate(new Date(isoDate)).split('-').map(Number); return mkey(y, m - lag); }

// BLS v1 JSON -> { seriesID: { 'YYYY-MM': number } } (monthly M01-M12 only; non-numeric values dropped)
function byMonth(json) {
  const out = {};
  for (const s of (json && json.Results && json.Results.series) || []) {
    const m = out[s.seriesID] = {};
    for (const d of s.data || []) {
      const x = /^M(0[1-9]|1[0-2])$/.exec(d.period), v = Number(d.value);
      if (x && /^\d{4}$/.test(d.year) && d.value !== '' && Number.isFinite(v)) m[d.year + '-' + x[1]] = v;
    }
  }
  return out;
}
const sgn = n => (n >= 0 ? '+' : '-') + Math.abs(Math.round(n)) + 'K';
// Value of the series for reference month key, formatted; null if any needed month is missing.
function fmt(spec, series, key) {
  const v = series && series[key], p = series && series[shift(key, 1)];
  if (v === undefined) return null;
  if (spec.kind === 'rate') return v.toFixed(1) + '%';
  if (spec.kind === 'level') return (Math.round(v / 10) / 100).toFixed(2) + 'M';
  if (p === undefined || p === 0) return null;
  if (spec.kind === 'change') return sgn(v - p);
  if (spec.kind === 'mm') return ((v / p - 1) * 100).toFixed(1) + '% m/m';
  return null;
}
// { actual, previous } for one event; actual is null until the source has the event's reference month.
function resolve(title, isoDate, months) {
  const spec = BLS_ACTUAL[title]; if (!spec) return null;
  const key = refMonth(isoDate, spec.lag), s = months[spec.id];
  return { actual: fmt(spec, s, key), previous: fmt(spec, s, shift(key, 1)) };
}
// Fill actual/previous on events in place. Only events dated <= now may get an actual. Returns how many actuals changed.
function applyBls(events, json, now) {
  const months = byMonth(json); let n = 0;
  for (const e of events) {
    const r = resolve(e.title, e.date, months); if (!r) continue;
    if (r.previous) e.previous = r.previous;
    if (r.actual && Date.parse(e.date) <= now.getTime() && e.actual !== r.actual) { e.actual = r.actual; n++; }
  }
  return n;
}
// Release window: automated source, no actual yet, due now or within the last 2 hours.
const WINDOW_MS = 2 * 3600e3;
// extraTitles: optional { title: anything } of further titles with an automated source (FRED when its key is set).
const isDue = (e, now, windowMs = WINDOW_MS, extraTitles) => !!(BLS_ACTUAL[e.title] || (extraTitles && extraTitles[e.title])) && e.actual == null && Date.parse(e.date) <= now.getTime() && now.getTime() - Date.parse(e.date) <= windowMs;

module.exports = { BLS_ACTUAL, SERIES_IDS, refMonth, byMonth, resolve, applyBls, isDue, WINDOW_MS };

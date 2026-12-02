'use strict';
const { zonedToDate, rateImpact, decodeEntities } = require('./common');

const ev = (title, date, source, extra) => Object.assign({
  title, country: 'USD', date: date.toISOString(), impact: rateImpact(title),
  forecast: null, previous: null, actual: null, source }, extra || {});

// ---- Fed: https://www.federalreserve.gov/json/calendar.json (ET times)
function parseFed(raw) {
  const j = typeof raw === 'string' ? JSON.parse(raw.replace(/^\uFEFF/, '')) : raw;
  const out = [];
  for (const e of j.events || []) {
    if (!e || !e.title || !e.month || !e.days) continue;
    if (!/^(FOMC|Speeches|Testimony)$/i.test(e.type || '')) continue;
    const m = /^(\d{4})-(\d{2})$/.exec(e.month); if (!m) continue;
    const days = String(e.days).match(/\d+/g); if (!days) continue;
    const day = +days[days.length - 1];
    let h = 12, mi = 0; // untimed items: noon ET placeholder
    const t = /(\d{1,2}):(\d{2})\s*([ap])\.?m/i.exec(e.time || '');
    if (t) { h = (+t[1]) % 12 + (/p/i.test(t[3]) ? 12 : 0); mi = +t[2]; }
    const title = decodeEntities(e.title);
    const x = ev(title, zonedToDate(+m[1], +m[2], day, h, mi, 'America/New_York'), 'federalreserve.gov');
    if (!t) x.untimed = true;
    out.push(x);
  }
  return out;
}

// ---- BLS ICS: https://www.bls.gov/schedule/news_release/bls.ics (US-Eastern)
const BLS_KEEP = [
  [/^Employment Situation$/, ['Nonfarm Payrolls', 'Unemployment Rate']],
  [/^Consumer Price Index$/, ['CPI']],
  [/^Producer Price Index$/, ['PPI']],
  [/^Job Openings and Labor Turnover Survey$/, ['JOLTS Job Openings']],
  [/^Employment Cost Index$/, ['Employment Cost Index']],
];
function parseBlsIcs(text) {
  const unfolded = text.replace(/\r?\n[ \t]/g, '');
  const out = [];
  for (const blk of unfolded.split('BEGIN:VEVENT').slice(1)) {
    const sum = /^SUMMARY:(.*?)\r?$/m.exec(blk), dt = /^DTSTART[^:]*:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/m.exec(blk);
    if (!sum || !dt) continue;
    const name = sum[1].replace(/\\,/g, ',').replace(/\s*\((Monthly|Quarterly)\)\s*$/, '').trim();
    const rule = BLS_KEEP.find(r => r[0].test(name));
    if (!rule) continue;
    const d = zonedToDate(+dt[1], +dt[2], +dt[3], +dt[4], +dt[5], 'America/New_York');
    rule[1].forEach(t => out.push(ev(t, d, 'bls.gov')));
  }
  return out;
}

// ---- BEA schedule page (ET)
function parseBeaHtml(html) {
  const yr = /Year\s+(\d{4})/.exec(html); const year = yr ? +yr[1] : new Date().getFullYear();
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const out = [];
  for (const r of html.split(/<tr[\s>]/).slice(1)) {
    const d = /release-date">\s*([A-Za-z]+)\s+(\d{1,2})/.exec(r); if (!d) continue;
    const tm = /<small[^>]*>\s*(\d{1,2}):(\d{2})\s*([AP])M/i.exec(r);
    const ti = /release-title[^>]*>([\s\S]*?)<\/td>/.exec(r); if (!ti) continue;
    const raw = decodeEntities(ti[1]).replace(/\s+/g, ' ');
    let title = null;
    if (/^GDP \(Advance Estimate\)/i.test(raw)) title = 'GDP (Advance Estimate)';
    else if (/^GDP \(Second Estimate\)/i.test(raw)) title = 'GDP (Second Estimate)';
    else if (/^GDP \(Third Estimate\)/i.test(raw)) title = 'GDP (Third Estimate)';
    else if (/^Personal Income and Outlays/i.test(raw)) title = 'PCE / Personal Income and Outlays';
    if (!title) continue;
    const mo = months.indexOf(d[1]) + 1; if (!mo) continue;
    let h = 8, mi = 30;
    if (tm) { h = (+tm[1]) % 12 + (/p/i.test(tm[3]) ? 12 : 0); mi = +tm[2]; }
    out.push(ev(title, zonedToDate(year, mo, +d[2], h, mi, 'America/New_York'), 'bea.gov'));
  }
  return out;
}

// ---- DOL weekly claims: rule = Thursday 07:30 CT; Wednesday if Thursday is a federal holiday.
function isHoliday(y, m, d) {
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const fixed = [[1,1],[6,19],[7,4],[11,11],[12,25]].some(x => x[0] === m && x[1] === d);
  const thanks = m === 11 && dow === 4 && d >= 22 && d <= 28;
  return fixed || thanks;
}
function claimsEvents(fromISO, toISO) {
  const out = [];
  const end = new Date(toISO + 'T00:00:00Z');
  for (let t = new Date(fromISO + 'T00:00:00Z'); t <= end; t = new Date(t.getTime() + 864e5)) {
    if (t.getUTCDay() !== 4) continue;
    let d = new Date(t);
    if (isHoliday(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())) d = new Date(d.getTime() - 864e5);
    out.push(ev('Initial Jobless Claims', zonedToDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 7, 30, 'America/Chicago'), 'dol.gov (rule)'));
  }
  return out;
}

// ---- BLS public API v1 (no key): previous values
const SERIES = { 'Nonfarm Payrolls': 'CES0000000001', 'Unemployment Rate': 'LNS14000000', 'CPI': 'CUSR0000SA0', 'JOLTS Job Openings': 'JTS000000000000000JOL' };
function previousFromBls(json) {
  const prev = {};
  for (const s of (json && json.Results && json.Results.series) || []) {
    const name = Object.keys(SERIES).find(k => SERIES[k] === s.seriesID); if (!name) continue;
    const d = (s.data || []).filter(x => /^M(0[1-9]|1[0-2])$/.test(x.period)).map(x => +x.value); // newest first
    if (d.length < 2) continue;
    if (name === 'Nonfarm Payrolls') { const c = d[0] - d[1]; prev[name] = (c >= 0 ? '+' : '') + Math.round(c) + 'K'; }
    else if (name === 'Unemployment Rate') prev[name] = d[0].toFixed(1) + '%';
    else if (name === 'CPI') prev[name] = ((d[0] / d[1] - 1) * 100).toFixed(1) + '% m/m';
    else if (name === 'JOLTS Job Openings') prev[name] = (d[0] / 1000).toFixed(2) + 'M';
  }
  return prev;
}

// Decide whether a fetch run is trustworthy enough to overwrite data/brief.json.
// A source that answered 200 but parsed to 0 events means its layout probably changed (BEA scrape especially).
function assessSources(counts, status) {
  const warnings = [];
  const keys = ['fed', 'bls_ics', 'bea'];
  for (const k of keys) if (!counts[k]) warnings.push(k + ': 0 events parsed (' + (status[k] === 'ok' ? 'layout may have changed' : 'fetch failed') + ')');
  const good = keys.filter(k => counts[k] > 0).length;
  if (!counts.bls_ics || !counts.fed) return { ok: false, warnings, reason: 'fed or bls_ics produced no events' };
  if (good < 2) return { ok: false, warnings, reason: 'fewer than 2 schedule sources produced events' };
  return { ok: true, warnings };
}

// Every title this pipeline can emit. Fixed titles are exact; Fed titles come from the Fed calendar and must match FED_TITLE.
const KNOWN_TITLES = ['Nonfarm Payrolls', 'Unemployment Rate', 'CPI', 'PPI', 'JOLTS Job Openings', 'Employment Cost Index', 'GDP (Advance Estimate)', 'GDP (Second Estimate)', 'GDP (Third Estimate)', 'PCE / Personal Income and Outlays', 'Initial Jobless Claims'];
const FED_TITLE = /^(FOMC (Meeting|Minutes|Press Conference)$|(Speech|Testimony|Discussions?|Panel Discussion|Lecture|Webstream|Roundtable|Fed Listens Event)\s*-{1,2}\s*\S)/i;
const isKnownTitle = t => KNOWN_TITLES.includes(t) || FED_TITLE.test(String(t).trim());

module.exports = { assessSources, parseFed, parseBlsIcs, parseBeaHtml, claimsEvents, previousFromBls, SERIES, isHoliday, KNOWN_TITLES, FED_TITLE, isKnownTitle };

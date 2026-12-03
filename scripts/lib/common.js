'use strict';
// Shared helpers for the official-source pipeline (no network here).
const UA = 'ShwoopBrief/1.0 (+https://shwoop.live; contact shwoop@shwoop.live)';

// Convert a wall-clock time in an IANA zone to a UTC Date.
function zonedToDate(y, mo, d, h, mi, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const off = (t) => {
    const p = {}; fmt.formatToParts(new Date(t)).forEach(x => { p[x.type] = +x.value; });
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t;
  };
  let t = guess - off(guess);
  t = guess - off(t);
  return new Date(t);
}

// Impact rating rules. First match wins.
const IMPACT_RULES = [
  ['High', /nonfarm|employment situation|consumer price index|^cpi$|fomc meeting|press conference|personal income and outlays|\bpce\b|gdp \(advance/i],
  ['Medium', /jobless claims|job openings|jolts|\bism\b|retail sales|producer price|^ppi$|unemployment rate|fomc minutes|durable goods|industrial production|speech|testimony|discussion|gdp \((second|third)|employment cost/i],
];
function rateImpact(title) {
  for (const [lvl, re] of IMPACT_RULES) if (re.test(title)) return lvl;
  return 'Low';
}

function decodeEntities(s) {
  return String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&#10;/g, ' ').replace(/&amp;/g, '&').replace(/<[^>]+>/g, '').trim();
}

// Central (America/Chicago) calendar date YYYY-MM-DD of an instant; DST-safe.
function centralDate(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }

module.exports = { centralDate, UA, zonedToDate, IMPACT_RULES, rateImpact, decodeEntities };

'use strict';
// OPTIONAL, disabled by default. Finnhub free tier (https://finnhub.io/docs/api/earnings-calendar).
// Enable with SHWOOP_EARNINGS=finnhub and FINNHUB_API_KEY in the environment. The key is never written to disk.
function mapFinnhub(json) {
  return ((json && json.earningsCalendar) || []).filter(x => x.symbol).map(x => ({
    symbol: x.symbol, name: x.symbol, date: x.date,
    time: x.hour === 'bmo' ? 'time-pre-market' : x.hour === 'amc' ? 'time-after-hours' : 'time-not-supplied',
    epsForecast: x.epsEstimate == null ? null : String(x.epsEstimate), marketCap: null, source: 'finnhub.io' }));
}
async function fetchEarnings(env, day, fetchImpl) {
  if (env.SHWOOP_EARNINGS !== 'finnhub' || !env.FINNHUB_API_KEY) return [];
  const r = await (fetchImpl || fetch)('https://finnhub.io/api/v1/calendar/earnings?from=' + day + '&to=' + day + '&token=' + encodeURIComponent(env.FINNHUB_API_KEY));
  if (!r.ok) return [];
  return mapFinnhub(await r.json());
}
module.exports = { mapFinnhub, fetchEarnings };

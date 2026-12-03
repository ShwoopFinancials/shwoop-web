'use strict';
// Small hand-written validators (no dependencies). Return a list of problems; [] means valid.
const isStr = v => typeof v === 'string', isNullStr = v => v === null || isStr(v);
function eventErrors(e, i) {
  const p = 'events[' + i + ']', er = [];
  if (!e || typeof e !== 'object') return [p + ' not an object'];
  if (!isStr(e.title) || !e.title) er.push(p + '.title');
  if (e.country !== 'USD') er.push(p + '.country');
  if (!isStr(e.date) || isNaN(Date.parse(e.date))) er.push(p + '.date');
  if (!/^(High|Medium|Low)$/.test(e.impact)) er.push(p + '.impact');
  ['forecast', 'previous', 'actual'].forEach(k => { if (!isNullStr(e[k])) er.push(p + '.' + k + ' must be string|null'); });
  if (e.forecast !== null) er.push(p + '.forecast must be null (no licensed data)');
  if (!isStr(e.source)) er.push(p + '.source');
  return er;
}
function validateBrief(j) {
  if (!j || typeof j !== 'object') return ['not an object'];
  const er = [];
  if (j.source !== 'official') er.push('source');
  if (!isStr(j.generatedAt) || isNaN(Date.parse(j.generatedAt))) er.push('generatedAt');
  if (j.actualsUpdatedAt !== undefined && (!isStr(j.actualsUpdatedAt) || isNaN(Date.parse(j.actualsUpdatedAt)))) er.push('actualsUpdatedAt');
  if (!Array.isArray(j.events)) return er.concat('events');
  j.events.forEach((e, i) => er.push(...eventErrors(e, i)));
  return er;
}
function validateArchive(j) {
  if (!j || typeof j !== 'object') return ['not an object'];
  const er = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(j.date)) er.push('date');
  if (j.source !== 'official') er.push('source');
  if (!isStr(j.generatedAt) || isNaN(Date.parse(j.generatedAt))) er.push('generatedAt');
  if (!Array.isArray(j.events)) return er.concat('events');
  j.events.forEach((e, i) => er.push(...eventErrors(e, i)));
  return er;
}
function validateIndex(j) {
  const d = j && j.dates;
  return Array.isArray(d) && d.every((x, i) => /^\d{4}-\d{2}-\d{2}$/.test(x) && (!i || d[i - 1] < x)) ? [] : ['index.dates must be sorted unique YYYY-MM-DD'];
}
// data/history/YYYY-MM.json: past official values. Optional entry.released (YYYY-MM-DD) = release day; the file month is then the RELEASE month.
// Without 'released' the file month is the reference period's month (monthly group on the page).
function validateHistory(j) {
  if (!j || typeof j !== 'object') return ['not an object'];
  const er = [];
  if (!/^\d{4}-\d{2}$/.test(j.month)) er.push('month');
  if (j.source !== 'fred.stlouisfed.org') er.push('source');
  if (!isStr(j.generatedAt) || isNaN(Date.parse(j.generatedAt))) er.push('generatedAt');
  if (!Array.isArray(j.entries)) return er.concat('entries');
  j.entries.forEach((e, i) => {
    const p = 'entries[' + i + ']';
    if (!e || !isStr(e.title) || !e.title) er.push(p + '.title');
    else {
      const realDay = s => isStr(s) && /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
      if (e.released !== undefined) { if (!realDay(e.released) || e.released.slice(0, 7) !== j.month) er.push(p + '.released'); if (!/^\d{4}-\d{2}(-\d{2})?$/.test(e.period)) er.push(p + '.period'); } // file month = RELEASE month
      else if (!/^\d{4}-\d{2}(-\d{2})?$/.test(e.period) || e.period.slice(0, 7) !== j.month) er.push(p + '.period');
      if (!isStr(e.actual) || !e.actual) er.push(p + '.actual');
      if (!isNullStr(e.previous)) er.push(p + '.previous');
      if (e.impact !== undefined && !/^(High|Medium|Low)$/.test(e.impact)) er.push(p + '.impact');
    }
  });
  return er;
}
// data/history/index.json: the months that have a file, sorted unique YYYY-MM.
function validateHistoryIndex(j) {
  const m = j && j.months;
  return j && Array.isArray(m) && m.every((x, i) => /^\d{4}-(0[1-9]|1[0-2])$/.test(x) && (!i || m[i - 1] < x)) ? [] : ['index.months must be sorted unique YYYY-MM'];
}
module.exports = { validateBrief, validateArchive, validateIndex, validateHistory, validateHistoryIndex };

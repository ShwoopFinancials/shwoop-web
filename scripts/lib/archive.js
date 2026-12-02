'use strict';
// Daily archive: <outDir>/archive/YYYY-MM-DD.json (Central date) + archive/index.json (sorted list of dates).
// Created at the first run of the day; rewritten only when that day's events (e.g. an actual arrived) change. No-op otherwise.
const fs = require('fs'), path = require('path');
const { centralDate } = require('./common');
const { validateArchive } = require('./schema');

const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
function writeIfChanged(f, obj) {
  const s = JSON.stringify(obj) + '\n';
  if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === s) return false;
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); return true;
}
// Returns { file, changed }. Throws if the archive object would be invalid (nothing written).
function archiveDay(outDir, brief, now) {
  const date = centralDate(now), dir = process.env.BRIEF_ARCHIVE_DIR || path.join(outDir, 'archive'), f = path.join(dir, date + '.json');
  const events = brief.events.filter(e => centralDate(new Date(e.date)) === date);
  const prev = read(f);
  // Keep the original generatedAt unless the events changed, so a re-run with identical data is a byte-for-byte no-op.
  const same = prev && JSON.stringify(prev.events) === JSON.stringify(events);
  const obj = { date, generatedAt: same ? prev.generatedAt : brief.generatedAt, source: 'official', events };
  const errs = validateArchive(obj); if (errs.length) throw new Error('archive invalid: ' + errs.join('; '));
  let changed = writeIfChanged(f, obj);
  const ix = path.join(dir, 'index.json'), cur = read(ix), dates = new Set((cur && cur.dates) || []); dates.add(date);
  changed = writeIfChanged(ix, { dates: [...dates].sort() }) || changed;
  return { file: f, changed };
}
module.exports = { archiveDay };

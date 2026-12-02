'use strict';
// Build-time guard for dist/data/brief.json: must be byte-identical to the named source and contain only titles this pipeline can emit.
const fs = require('fs'), path = require('path');
const { isKnownTitle } = require('./sources');
function checkBrief(distFile, sourceFile) {
  if (!fs.existsSync(distFile)) throw new Error('BUILD CHECK FAILED: ' + distFile + ' missing');
  if (!fs.readFileSync(distFile).equals(fs.readFileSync(sourceFile))) throw new Error('BUILD CHECK FAILED: ' + distFile + ' is not byte-identical to ' + sourceFile);
  const j = JSON.parse(fs.readFileSync(distFile, 'utf8'));
  if (j.source !== 'official' || !Array.isArray(j.events)) throw new Error('BUILD CHECK FAILED: not an official-source brief');
  const bad = [...new Set(j.events.map(e => e && e.title).filter(t => typeof t !== 'string' || !isKnownTitle(t)))];
  if (bad.length) throw new Error('BUILD CHECK FAILED: titles the pipeline cannot emit: ' + JSON.stringify(bad));
  return j.events.length;
}
// A sample or fixture must never be the data source of a build.
function assertRealSource(file, root) {
  const rel = path.relative(root, path.resolve(file));
  if (/(^|[\\/])(tests|fixtures?)[\\/]|sample/i.test(rel) || /sample|fixture/i.test(path.basename(file))) throw new Error('BUILD CHECK FAILED: refusing sample/fixture data source ' + file);
}
module.exports = { checkBrief, assertRealSource };

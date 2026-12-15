// node test/parse.test.js — checks the parser on a saved schedule page of Victor Cup I (12.12.2026, Lenne).
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parseMatchList, ulsansClub } = require('../lib/parse');
const ms = parseMatchList(fs.readFileSync(path.join(__dirname, 'sample-victor-20261212.html'), 'utf8'));
assert.strictEqual(ms.length, 83);
const m = ms[0];
assert.deepStrictEqual([m.time, m.court, m.ev, m.league, m.round], ['10:00', '1', 'MD', 'II liiga', 'Round 3']);
assert.deepStrictEqual(m.a, ['Emil Tarbe', 'Kristjan Van De Runstraat']);
assert.deepStrictEqual(m.sets, [[21, 11], [21, 8]]);
assert.strictEqual(m.w, 1);
assert.ok(ms.every(x => x.time && x.court && x.w && x.sets.length && x.ev && x.league));
assert.strictEqual(ulsansClub(ms, require('../lib/roster.json')), 11);
console.log('ok', ms.length, 'matches');

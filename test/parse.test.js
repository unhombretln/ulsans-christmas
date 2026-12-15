// node test/parse.test.js — checks the parser on a hand-made page in the layout tournamentsoftware uses.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { parseMatchList } = require('../lib/parse');
const ms = parseMatchList(fs.readFileSync(path.join(__dirname, 'fixture-matches.html'), 'utf8'));
assert.strictEqual(ms.length, 3);
assert.deepStrictEqual(ms[0].a, ['Ivan Ivanov', 'Mart Tamm']);
assert.deepStrictEqual(ms[0].bid, [21, 22]);
assert.deepStrictEqual(ms[0].sets, [[21, 15], [18, 21], [21, 19]]);
assert.strictEqual(ms[0].w, 1);
assert.strictEqual(ms[0].ev, 'MD'); assert.strictEqual(ms[0].league, 'II liiga');
assert.strictEqual(ms[0].court, '3'); assert.strictEqual(ms[0].time, '09:00');
assert.strictEqual(ms[1].ev, 'XD'); assert.strictEqual(ms[1].league, 'Rahvaliiga'); assert.strictEqual(ms[1].w, 0);
assert.strictEqual(ms[2].league, 'Esiliiga'); assert.strictEqual(ms[2].court, null);
console.log('ok', JSON.stringify(ms[0]));

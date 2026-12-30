// node analysis.test.js
const assert = require('node:assert');
const { WINDOWS, makeCompoundsOf, score, byMonth } = require('./analysis.js');
const groupsOf = makeCompoundsOf(require('../../website/foods.json').foods);

const day = d => `2026-06-${String(d).padStart(2, '0')}T12:00`;
const meals = [], reactions = [];
for (let d = 1; d <= 20; d++) {
  const shrimp = d % 4 === 0;
  meals.push({ t: day(d), foods: shrimp ? ['rice', 'shrimp'] : ['rice', 'chicken'] });
  if (shrimp) reactions.push({ t: `2026-06-${String(d).padStart(2, '0')}T12:45` });
}
const now = +new Date('2026-07-01');

const { rows } = score(meals, reactions, WINDOWS.fast, undefined, now);
assert.strictEqual(rows[0].key, 'shrimp');
assert.strictEqual(rows[0].covered, 5);
assert(Math.abs(rows.find(r => r.key === 'rice').lift - 1) < 0.05, 'daily staple ~ baseline');
assert.strictEqual(rows.find(r => r.key === 'chicken').k, 0);

const g = score(meals, reactions, WINDOWS.fast, groupsOf, now).rows;
assert.strictEqual(g[0].key, 'Shellfish');

// delayed window must not count the 45-min reaction
assert.strictEqual(score(meals, reactions, WINDOWS.delayed, undefined, now).rows.find(r => r.key === 'shrimp')?.k ?? 0, 0);

// a meal whose window is still open is not a clean exposure yet
assert.strictEqual(score([{ t: day(1), foods: ['x'] }], [], WINDOWS.delayed, undefined, +new Date(day(1)) + 3600e3).rows.length, 0);

assert(groupsOf('eggplant').includes('Histamine-rich') && !groupsOf('eggplant').includes('Egg'));
assert(groupsOf('Eggs').includes('Egg'));
assert(groupsOf('green apples').includes('PR-10 (birch-pollen cross-reactive)'));
assert(groupsOf('fresh strawberries').includes('Salicylates'));
assert.deepStrictEqual(groupsOf('peaches'), groupsOf('peach'));
assert.strictEqual(byMonth(reactions)[5], 5);
console.log('ok');

const { parseIngredients } = require('./openfoodfacts.js');
assert.deepStrictEqual(
  parseIngredients('Wheat flour 60%, palm oil, salt (iodised), _soy_ sauce.', ['en:gluten', 'en:soybeans']),
  ['wheat flour', 'palm oil', 'salt', 'iodised', 'soy sauce', 'gluten', 'soybeans']);
assert.deepStrictEqual(parseIngredients(null), []);
const db = require('../../website/foods.json');
for (const [dish, ings] of Object.entries(db.dishes)) assert(ings.length && ings.every(i => typeof i === 'string'), dish);
assert(groupsOf('wheat noodles').includes('Wheat / gluten'));
console.log('ok openfoodfacts + dishes');

// longest keyword wins
const has = (food, g) => groupsOf(food).includes(g);
assert(!has('coconut milk', 'Milk'));
assert(!has('peanut butter', 'Milk') && has('peanut butter', 'Peanut'));
assert(!has('rice noodles', 'Wheat / gluten') && has('egg noodles', 'Wheat / gluten'));
assert(has('soy sauce', 'Wheat / gluten') && has('soy sauce', 'Soy'));
assert(!has('sweet potato', 'Nightshades') && has('potato', 'Nightshades'));
assert(!has('garam masala', 'Corn') && !has('graham cracker', 'Alpha-gal (red meat)'));
assert(has('parmesan cheese', 'Milk') && has('fish sauce', 'Fish') && has('oyster sauce', 'Molluscs'));
assert(!has('buffalo wings', 'Alpha-gal (red meat)'));
// cuisines list real dishes, every dish in exactly one cuisine
const listed = Object.values(db.cuisines).flat();
assert.strictEqual(listed.length, new Set(listed).size);
assert.deepStrictEqual([...listed].sort(), Object.keys(db.dishes).sort());
console.log(`ok matcher + ${listed.length} dishes in ${Object.keys(db.cuisines).length} cuisines`);

const { toCsv, cell } = require('./export.js');
assert.strictEqual(cell('a,b'), '"a,b"');
assert.strictEqual(cell('say "hi"'), '"say ""hi"""');
assert.strictEqual(cell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`); // no formula injection
assert.strictEqual(cell(null), '');
const csv = toCsv(
  [{ t: '2026-06-02T12:00:00.000Z', foods: ['shrimp', 'rice'] }],
  [{ t: '2026-06-02T12:45:00.000Z', severity: 3, symptoms: ['skin / hives'], note: 'itchy, red' }],
  groupsOf);
const lines = csv.replace('﻿', '').trim().split('\r\n');
assert.strictEqual(lines[0], 'type,date,time,timestamp_utc,foods,compounds,severity,symptoms,note');
assert(lines[1].startsWith('meal,') && lines[1].includes('shrimp; rice') && lines[1].includes('Shellfish'));
assert(lines[2].startsWith('reaction,') && lines[2].endsWith(',3,skin / hives,"itchy, red"'));
console.log('ok export');

const { toBackup, parseBackup } = require('./export.js');
const back = toBackup(
  [{ id: 1, t: '2026-06-02T12:00:00.000Z', foods: ['shrimp', 'rice'] }],
  [{ id: 2, t: '2026-06-02T12:45:00.000Z', severity: 3, symptoms: ['gut'], note: null }],
  { "mum's curry": ['chicken', 'onion'] }, 3);
const round = parseBackup(back);
assert.deepStrictEqual(round.meals, [{ t: '2026-06-02T12:00:00.000Z', foods: ['shrimp', 'rice'] }]);
assert.strictEqual(round.reactions[0].severity, 3);
assert.deepStrictEqual(round.dishes, { "mum's curry": ['chicken', 'onion'] });
assert.strictEqual(round.skipped, 0);
// hostile / broken input: bad rows skipped and counted, never imported
const bad = parseBackup(JSON.stringify({ app: 'nomnom',
  meals: [{ t: 'yesterday', foods: ['x'] }, { t: '2026-01-01T00:00:00Z', foods: [] }, { t: '2026-01-01T00:00:00Z', foods: [{}] }, null],
  reactions: [{ t: '2026-01-01T00:00:00Z', severity: 9, symptoms: [] }, { t: '2026-01-01T00:00:00Z', severity: 2, symptoms: 'gut' }],
  dishes: { '': ['a'], ok: 'nope' } }));
assert.deepStrictEqual([bad.meals.length, bad.reactions.length, Object.keys(bad.dishes).length, bad.skipped], [0, 0, 0, 8]);
assert.throws(() => parseBackup('not json'), /valid JSON/);
assert.throws(() => parseBackup('{"meals":[]}'), /isn't a nomnom backup/);
console.log('ok import parsing');

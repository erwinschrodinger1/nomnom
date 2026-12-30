import { openDatabaseSync } from 'expo-sqlite';

const db = openDatabaseSync('nomnom.db');
db.execSync(`
  CREATE TABLE IF NOT EXISTS meals (id INTEGER PRIMARY KEY, t TEXT NOT NULL, foods TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reactions (id INTEGER PRIMARY KEY, t TEXT NOT NULL, severity INTEGER NOT NULL, symptoms TEXT NOT NULL, note TEXT);
  CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS dishes (name TEXT PRIMARY KEY, ingredients TEXT NOT NULL);
`);

export const getMeals = () =>
  db.getAllSync('SELECT * FROM meals ORDER BY t DESC').map(m => ({ ...m, foods: JSON.parse(m.foods) }));

export const getReactions = () =>
  db.getAllSync('SELECT * FROM reactions ORDER BY t DESC').map(r => ({ ...r, symptoms: JSON.parse(r.symptoms) }));

// Same entry within this window = a double tap or a re-log, not a second meal/reaction.
const DUP_MS = 2 * 60e3;
const near = (table, t) =>
  db.getAllAsync(`SELECT * FROM ${table} WHERE t BETWEEN ? AND ?`, new Date(+t - DUP_MS).toISOString(), new Date(+t + DUP_MS).toISOString());
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// Returns false (and saves nothing) when it's a duplicate.
export async function addMeal(t, foods) {
  if ((await near('meals', t)).some(m => same(JSON.parse(m.foods), foods))) return false;
  await db.runAsync('INSERT INTO meals (t, foods) VALUES (?, ?)', t.toISOString(), JSON.stringify(foods));
  return true;
}

export async function addReaction(t, severity, symptoms, note) {
  if ((await near('reactions', t)).some(r => r.severity === severity && same(JSON.parse(r.symptoms), symptoms))) return false;
  await db.runAsync('INSERT INTO reactions (t, severity, symptoms, note) VALUES (?, ?, ?, ?)',
    t.toISOString(), severity, JSON.stringify(symptoms), note || null);
  return true;
}

export const deleteEntry = (table, id) =>
  db.runAsync(`DELETE FROM ${table === 'meals' ? 'meals' : 'reactions'} WHERE id = ?`, id);

export const getKv = k => db.getFirstSync('SELECT v FROM kv WHERE k = ?', k)?.v ?? null;
export const setKv = (k, v) => db.runSync('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', k, v);

// Custom dishes: yours, on the phone; never touched by database updates.
export const getDishes = () =>
  Object.fromEntries(db.getAllSync('SELECT * FROM dishes ORDER BY name').map(d => [d.name, JSON.parse(d.ingredients)]));
export const saveDish = (name, ingredients) =>
  db.runAsync('INSERT OR REPLACE INTO dishes (name, ingredients) VALUES (?, ?)', name, JSON.stringify(ingredients));

// Merge a parsed backup: adds what isn't here yet (same time + same foods/symptoms = already here), never deletes.
// One transaction, so a failure part-way leaves your history exactly as it was.
// onProgress({ stage, done, total }) is called as it goes, for the progress bar.
export async function importBackup({ meals, reactions, dishes }, onProgress = () => {}) {
  const n = { meals: 0, reactions: 0, dishes: 0, duplicates: 0 };
  const tick = (stage, done, total) => { if (done === total || done % 25 === 0) onProgress({ stage, done, total }); };
  await db.withTransactionAsync(async () => {
    for (const [i, m] of meals.entries()) {
      tick('meals', i + 1, meals.length);
      const here = await db.getAllAsync('SELECT foods FROM meals WHERE t = ?', m.t);
      if (here.some(h => same(JSON.parse(h.foods), m.foods))) { n.duplicates++; continue; }
      await db.runAsync('INSERT INTO meals (t, foods) VALUES (?, ?)', m.t, JSON.stringify(m.foods));
      n.meals++;
    }
    for (const [i, r] of reactions.entries()) {
      tick('reactions', i + 1, reactions.length);
      const here = await db.getAllAsync('SELECT severity, symptoms FROM reactions WHERE t = ?', r.t);
      if (here.some(h => h.severity === r.severity && same(JSON.parse(h.symptoms), r.symptoms))) { n.duplicates++; continue; }
      await db.runAsync('INSERT INTO reactions (t, severity, symptoms, note) VALUES (?, ?, ?, ?)', r.t, r.severity, JSON.stringify(r.symptoms), r.note);
      n.reactions++;
    }
    for (const [i, [name, ings]] of Object.entries(dishes).entries()) {
      tick('dishes', i + 1, Object.keys(dishes).length);
      // Your current version of a dish wins over the backup's.
      const { changes } = await db.runAsync('INSERT OR IGNORE INTO dishes (name, ingredients) VALUES (?, ?)', name, JSON.stringify(ings));
      n.dishes += changes;
    }
  });
  return n;
}

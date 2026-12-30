// History export: a CSV for spreadsheets (one row per meal/reaction) and a full JSON backup.

// Quote when needed; neutralise text a spreadsheet would run as a formula (=, +, -, @ — your notes are free text).
function cell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const pad = n => String(n).padStart(2, '0');
const localDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const HEADER = ['type', 'date', 'time', 'timestamp_utc', 'foods', 'compounds', 'severity', 'symptoms', 'note'];

// compoundsOf: food name -> [compound], from makeCompoundsOf(db.foods)
function toCsv(meals, reactions, compoundsOf = () => []) {
  const rows = [
    ...meals.map(m => ({ t: m.t, cells: ['meal', m.foods.join('; '), [...new Set(m.foods.flatMap(compoundsOf))].sort().join('; '), '', '', ''] })),
    ...reactions.map(r => ({ t: r.t, cells: ['reaction', '', '', r.severity, r.symptoms.join('; '), r.note || ''] })),
  ].sort((a, b) => a.t.localeCompare(b.t));
  const lines = rows.map(({ t, cells }) => {
    const d = new Date(t);
    return [cells[0], localDate(d), localTime(d), t, ...cells.slice(1)].map(cell).join(',');
  });
  // BOM so Excel opens UTF-8 (momo, crème fraîche…) correctly.
  return '\uFEFF' + [HEADER.join(','), ...lines].join('\r\n') + '\r\n';
}

function toBackup(meals, reactions, myDishes, dbVersion) {
  return JSON.stringify({ app: 'nomnom', exported: new Date().toISOString(), database: dbVersion, meals, reactions, dishes: myDishes }, null, 2);
}

// Reading a backup back in. The file may have been edited by hand or come from anywhere, so every row is checked
// and anything malformed is skipped (counted, never imported).
const MAX_BYTES = 20e6;
const str = (v, max) => typeof v === 'string' && v.trim() && v.length <= max;
const isoOk = t => typeof t === 'string' && !Number.isNaN(Date.parse(t)) && Date.parse(t) <= Date.now() + 864e5;
const strList = (xs, maxItems, maxLen) => Array.isArray(xs) && xs.length <= maxItems && xs.every(x => str(x, maxLen));

function parseBackup(text) {
  if (typeof text !== 'string' || text.length > MAX_BYTES) throw new Error('That file is too big to be a nomnom backup.');
  let d;
  try { d = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error("That file isn't valid JSON."); }
  if (!d || d.app !== 'nomnom') throw new Error("That isn't a nomnom backup (use the full backup · json export).");
  let skipped = 0;
  const keep = (rows, ok, shape) => (Array.isArray(rows) ? rows : []).flatMap(r => (ok(r) ? [shape(r)] : (skipped++, [])));
  const meals = keep(d.meals,
    m => m && isoOk(m.t) && strList(m.foods, 200, 100) && m.foods.length > 0,
    m => ({ t: new Date(m.t).toISOString(), foods: [...new Set(m.foods.map(f => f.trim().toLowerCase()))] }));
  const reactions = keep(d.reactions,
    r => r && isoOk(r.t) && Number.isInteger(r.severity) && r.severity >= 1 && r.severity <= 5 &&
      strList(r.symptoms ?? [], 20, 60) && (r.note == null || (typeof r.note === 'string' && r.note.length <= 2000)),
    r => ({ t: new Date(r.t).toISOString(), severity: r.severity, symptoms: r.symptoms ?? [], note: r.note?.trim() || null }));
  const dishes = {};
  for (const [name, ings] of Object.entries(d.dishes && typeof d.dishes === 'object' ? d.dishes : {})) {
    if (str(name, 100) && strList(ings, 100, 100) && ings.length) dishes[name.trim().toLowerCase()] = ings.map(i => i.trim().toLowerCase());
    else skipped++;
  }
  return { meals, reactions, dishes, skipped, exported: typeof d.exported === 'string' ? d.exported : null };
}

const fileStamp = (d = new Date()) => `${localDate(d)}-${pad(d.getHours())}${pad(d.getMinutes())}`;

if (typeof module !== 'undefined') module.exports = { toCsv, toBackup, parseBackup, fileStamp, cell };

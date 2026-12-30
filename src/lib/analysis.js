// Suspect scoring: which foods / compound groups show up before reactions more than they show up on clean stretches.
const H = 3600e3;

// [startHours, endHours]: fast = classic IgE (minutes-2h), delayed = intolerance-type (2-48h)
const WINDOWS = { fast: [0, 2], delayed: [2, 48] };

// shortcut: keyword match on food names ("peanut butter" also hits Milk via "butter"); upgrade to per-food user-editable tags or Open Food Facts ingredients.
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// foods: { keyword: [compound, ...] } from website/foods.json (bundled or downloaded)
// Longest keyword wins and uses up its words: "coconut milk" (no compounds) stops "milk" from matching dairy.
function makeCompoundsOf(foods) {
  const res = Object.entries(foods)
    .sort(([a], [b]) => b.length - a.length)
    .map(([kw, cs]) => [new RegExp(`\\b${esc(kw).replace(/y$/, '(y|ie)')}(s|es)?\\b`, 'gi'), cs]);
  const memo = new Map(); // the same food names repeat across hundreds of meals: match each one once
  return food => {
    if (memo.has(food)) return memo.get(food);
    let rest = food;
    const out = new Set();
    for (const [re, cs] of res) {
      re.lastIndex = 0;
      if (!re.test(rest)) continue;
      cs.forEach(c => out.add(c));
      rest = rest.replace(re, ' ');
    }
    const result = [...out];
    memo.set(food, result);
    return result;
  };
}

// Each meal's set of keys is one exposure; it "hits" if a reaction lands in the window after it.
function score(meals, reactions, [a, b], keyOf = f => [f], now = Date.now()) {
  const rt = reactions.map(r => +new Date(r.t));
  const stats = new Map();
  let n = 0, k = 0;
  for (const m of meals) {
    const t = +new Date(m.t);
    const hits = rt.filter(r => (a ? r - t > a * H : r >= t) && r - t <= b * H);
    if (!hits.length && now - t < b * H) continue; // window still open: not yet a clean exposure
    for (const key of new Set(m.foods.flatMap(keyOf))) {
      const s = stats.get(key) || { key, n: 0, k: 0, hit: new Set() };
      s.n++; n++;
      if (hits.length) { s.k++; k++; hits.forEach(r => s.hit.add(r)); }
      stats.set(key, s);
    }
  }
  const p0 = n ? k / n : 0, M = 2; // M = prior strength: pulls rarely-eaten foods toward baseline
  const rows = [...stats.values()].map(s => ({
    key: s.key, n: s.n, k: s.k, covered: s.hit.size,
    lift: p0 ? (s.k + M * p0) / (s.n + M) / p0 : 0,
  })).sort((x, y) => y.lift - x.lift || y.k - x.k);
  return { p0, rows };
}

function byMonth(reactions) {
  const counts = Array(12).fill(0);
  for (const r of reactions) counts[new Date(r.t).getMonth()]++;
  return counts;
}

if (typeof module !== 'undefined') module.exports = { WINDOWS, makeCompoundsOf, score, byMonth };

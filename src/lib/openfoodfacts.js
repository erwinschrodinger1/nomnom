// Barcode → product via Open Food Facts (free, public). https://openfoodfacts.github.io/openfoodfacts-server/api/
const FIELDS = 'product_name,product_name_en,ingredients_text_en,ingredients_text,allergens_tags,image_front_small_url';

// "Wheat flour 60%, palm oil, salt (iodised), _soy_ sauce" → ['wheat flour', 'palm oil', 'salt', 'iodised', 'soy sauce']
function parseIngredients(text, allergenTags = []) {
  const items = (text || '')
    .split(/[,;()[\]]/)
    .map(s => s.replace(/\d+([.,]\d+)?\s*%/g, '').replace(/[_*:.]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase())
    .filter(s => s.length > 1 && s.length <= 40);
  const allergens = allergenTags.map(t => t.replace(/^\w\w:/, '').replace(/-/g, ' ').toLowerCase());
  return [...new Set([...items, ...allergens])];
}

async function lookup(code) {
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, {
    headers: { 'User-Agent': 'nomnom/1.0 (nomnom.nirjalbhurtel.com.np)' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts: ${res.status}`);
  const { status, product: p } = await res.json();
  if (status !== 1 || !p) return null;
  return {
    code,
    name: (p.product_name_en || p.product_name || '').trim().toLowerCase() || `product ${code}`,
    image: p.image_front_small_url || null,
    ingredients: parseIngredients(p.ingredients_text_en || p.ingredients_text, p.allergens_tags),
  };
}

if (typeof module !== 'undefined') module.exports = { lookup, parseIngredients };

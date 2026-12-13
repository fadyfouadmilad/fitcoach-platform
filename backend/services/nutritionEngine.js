/**
 * Nutrition engine - the source of truth for every meal the platform suggests.
 *
 *  - Gram amounts are SOLVED from the food database so a meal hits its
 *    protein / carbs / fat targets (no relying on an LLM to do arithmetic).
 *  - When Gemini is available it chooses the foods and writes the recipe;
 *    when it is not, a rule-based builder composes a sensible meal instead.
 *    Every result says which one produced it (`source: 'ai' | 'engine'`).
 *  - Food swaps are computed from real database values.
 */
const pool = require('../config/database');
const gemini = require('./gemini');

const PREP_PREFIXES = ['Grilled', 'Boiled', 'Baked', 'Roasted', 'Fried', 'Smoked', 'Spicy', 'Zesty Garlic',
  'Herb Crusted', 'Traditional Style', 'Organic Pure', 'Low Sodium', 'Steamed', 'Salted', 'Unsalted',
  'Extra Virgin', 'Honey Glazed', 'Raw'];

// ---------------------------------------------------------------------------
// Food catalogue (cached)
// ---------------------------------------------------------------------------
let catalogue = null;
let catalogueAt = 0;

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[ً-ٟ]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();

async function getCatalogue() {
  if (catalogue && Date.now() - catalogueAt < 10 * 60 * 1000) return catalogue;
  const { rows } = await pool.query(
    `SELECT id, english_name, arabic_name, category, subcategory, protein, carbs, fat, calories, fiber
     FROM foods WHERE english_name NOT LIKE 'FitPack%' ORDER BY id`
  );
  const foods = rows.map((f) => ({
    ...f,
    prep: PREP_PREFIXES.find((p) => f.english_name.startsWith(p + ' ')) || null,
    key: norm(f.english_name),
    keyAr: norm(f.arabic_name)
  }));
  foods.forEach((f) => { f.base = f.prep ? f.english_name.slice(f.prep.length + 1) : f.english_name; });
  catalogue = { all: foods, base: foods.filter((f) => !f.prep) };
  catalogueAt = Date.now();
  return catalogue;
}

/** Find the best database match for a free-text food name (English or Arabic). */
function matchFood(name, foods) {
  const n = norm(name);
  if (!n) return null;
  return foods.find((f) => f.key === n || f.keyAr === n)
    || foods.find((f) => !f.prep && (f.key.includes(n) || n.includes(f.key)))
    || foods.find((f) => f.key.includes(n) || f.keyAr.includes(n))
    || foods.find((f) => n.includes(f.key) || (f.keyAr && n.includes(f.keyAr)))
    || null;
}

// ---------------------------------------------------------------------------
// Portion solver
// ---------------------------------------------------------------------------
const kcal = (p, c, f) => Math.round(p * 4 + c * 4 + f * 9);

function portionBounds(food) {
  if (food.subcategory === 'supplement') return [15, 60];
  if (food.subcategory === 'milk') return [100, 400];
  if (food.subcategory === 'nuts' && food.fat < 80) return [0, 40];
  if (food.category === 'veg') return [60, 200];
  if (food.category === 'fruit') return [40, 200];
  if (food.category === 'fat') return food.fat >= 80 ? [0, 25] : [0, 150]; // oils vs. avocado
  if (food.category === 'protein') return food.protein >= 20 ? [60, 320] : [80, 400];
  return [20, 450]; // carbs
}

/**
 * Projected-gradient least squares: choose grams for each food so the meal's
 * macros match the targets (relative error), within realistic portion bounds.
 */
function solvePortions(foods, target) {
  const T = [target.protein, target.carbs, target.fats].map((v) => Math.max(+v || 0, 0));
  // Scale errors by the target, but never by less than 8 g so a near-zero target
  // does not dominate the fit.
  const S = T.map((v) => Math.max(v, 8));
  const A = foods.map((f) => [f.protein / 100, f.carbs / 100, f.fat / 100]);
  const bounds = foods.map(portionBounds);
  let g = foods.map((f, i) => Math.min(bounds[i][1], Math.max(bounds[i][0], 100)));
  const macros = (gr) => [0, 1, 2].map((m) => gr.reduce((s, x, i) => s + A[i][m] * x, 0));
  let step = 400;
  for (let it = 0; it < 4000; it++) {
    const M = macros(g);
    const r = M.map((v, m) => (v - T[m]) / S[m]);
    const grad = g.map((_, i) => 2 * [0, 1, 2].reduce((s, m) => s + r[m] * A[i][m] / S[m], 0));
    const next = g.map((x, i) => Math.min(bounds[i][1], Math.max(bounds[i][0], x - step * grad[i])));
    const err = (gr) => macros(gr).reduce((s, v, m) => s + ((v - T[m]) / S[m]) ** 2, 0);
    if (err(next) <= err(g)) g = next; else step *= 0.7;
    if (step < 0.01) break;
  }
  // Round to kitchen-friendly amounts
  return g.map((x, i) => {
    const r = foods[i].category === 'fat' && foods[i].fat >= 80 ? Math.round(x) : Math.round(x / 5) * 5;
    return Math.min(bounds[i][1], Math.max(bounds[i][0], r));
  });
}

function describeIngredients(foods, grams) {
  const items = foods.map((f, i) => {
    const k = grams[i] / 100;
    return {
      food_id: f.id,
      name: f.english_name,
      name_ar: f.arabic_name,
      category: f.category,
      grams: grams[i],
      protein: +(f.protein * k).toFixed(1),
      carbs: +(f.carbs * k).toFixed(1),
      fats: +(f.fat * k).toFixed(1),
      calories: Math.round(kcal(f.protein, f.carbs, f.fat) * k)
    };
  }).filter((x) => x.grams > 0);
  const totals = items.reduce((t, x) => ({ protein: t.protein + x.protein, carbs: t.carbs + x.carbs, fats: t.fats + x.fats }), { protein: 0, carbs: 0, fats: 0 });
  totals.protein = Math.round(totals.protein);
  totals.carbs = Math.round(totals.carbs);
  totals.fats = Math.round(totals.fats);
  totals.calories = kcal(totals.protein, totals.carbs, totals.fats);
  return { items, totals };
}

/** 0-100 score of how close the totals are to the targets. */
function accuracy(totals, target) {
  const parts = [['protein', 'protein'], ['carbs', 'carbs'], ['fats', 'fats']].map(([a, b]) => {
    const t = Math.max(target[b], 1);
    return Math.max(0, 1 - Math.abs(totals[a] - target[b]) / Math.max(t, 8));
  });
  return Math.round((parts.reduce((s, x) => s + x, 0) / 3) * 100);
}

// ---------------------------------------------------------------------------
// Rule-based meal builder (used when AI is off / unavailable)
// ---------------------------------------------------------------------------
const TEMPLATES = {
  breakfast: { protein: ['Eggs', 'Egg Whites', 'Greek Yogurt', 'Cottage Cheese'], carb: ['Oats', 'Toast', 'Arabic Bread', 'Foul'], fat: ['Peanut Butter', 'Avocado'], extra: ['Banana', 'Dates'] },
  lunch: { protein: ['Chicken Breast', 'Beef Tenderloin', 'Turkey Breast', 'Salmon', 'Tilapia', 'Tuna'], carb: ['Rice', 'Brown Rice', 'Potatoes', 'Sweet Potatoes', 'Pasta'], fat: ['Olive Oil', 'Avocado'], extra: ['Broccoli'] },
  dinner: { protein: ['Salmon', 'Chicken Breast', 'Tilapia', 'Turkey Breast', 'Beef Tenderloin', 'Tuna'], carb: ['Sweet Potatoes', 'Potatoes', 'Brown Rice', 'Lentils', 'Rice'], fat: ['Olive Oil', 'Avocado'], extra: ['Broccoli'] },
  snack: { protein: ['Greek Yogurt', 'Cottage Cheese', 'Egg Whites', 'Tuna'], carb: ['Banana', 'Oats', 'Dates', 'Toast'], fat: ['Peanut Butter'], extra: [] }
};
const COOK = { poultry: ['Grilled', 'Baked', 'Roasted'], beef: ['Grilled', 'Roasted'], fish: ['Grilled', 'Baked'] };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function ruleBasedFoods(cat, mealType, exclude, t) {
  const tpl = TEMPLATES[mealType] || TEMPLATES.lunch;
  const ok = (name) => !exclude.some((x) => norm(name).includes(norm(x)) || norm(x).includes(norm(name)));
  const byName = (name) => cat.base.find((f) => f.english_name === name);
  // Prefer the meal-type template; if the allowed list rules all of those out,
  // fall back to any allowed food of the same group.
  const choose = (names, category) => {
    let pool = names.filter(ok).map(byName).filter(Boolean);
    if (!pool.length && category) pool = cat.base.filter((f) => f.category === category && ok(f.english_name));
    return pool.length ? pick(pool) : null;
  };
  const want = { protein: t.protein >= 8, carb: t.carbs >= 8, fat: t.fats >= 5 };
  let protein = want.protein ? choose(tpl.protein, 'protein') : null;
  if (protein && COOK[protein.subcategory]) {
    const prep = pick(COOK[protein.subcategory]);
    protein = cat.all.find((f) => f.english_name === `${prep} ${protein.english_name}`) || protein;
  }
  const chosen = [];
  [protein, want.carb ? choose(tpl.carb, 'carb') : null, want.fat ? choose(tpl.fat, 'fat') : null,
    tpl.extra.length && (want.protein || want.carb) ? choose(tpl.extra) : null]
    .forEach((f) => { if (f && !chosen.includes(f)) chosen.push(f); });
  // A target made of a single macro still needs at least one food.
  if (!chosen.length) {
    const any = choose(tpl.carb, 'carb') || choose(tpl.protein, 'protein') || choose(tpl.fat, 'fat');
    if (any) chosen.push(any);
  }
  return chosen;
}

function ruleBasedRecipe(foods, language) {
  const ar = language === 'ar';
  const n = (f) => (ar ? f.arabic_name : f.english_name);
  const protein = foods.find((f) => f.category === 'protein');
  const carb = foods.find((f) => f.category === 'carb');
  const veg = foods.find((f) => f.category === 'veg');
  const fat = foods.find((f) => f.category === 'fat');
  const fruit = foods.find((f) => f.category === 'fruit');
  const name = ar
    ? [protein && n(protein), carb && (protein ? `مع ${n(carb)}` : n(carb)), veg && `و${n(veg)}`].filter(Boolean).join(' ')
    : [protein && n(protein), carb && (protein ? `with ${n(carb)}` : n(carb)), veg && `& ${n(veg)}`].filter(Boolean).join(' ');
  const steps = [];
  if (protein) steps.push(ar ? `حضّر ${n(protein)} وتبّله بالملح والفلفل والثوم، ثم اطهه حتى ينضج تماماً.` : `Season the ${n(protein)} with salt, pepper and garlic, then cook it through.`);
  if (carb) steps.push(ar ? `اطهِ ${n(carb)} حسب الطريقة المناسبة (سلق / خَبز) ثم صفّه.` : `Prepare the ${n(carb)} (boil, bake or toast as appropriate).`);
  if (veg) steps.push(ar ? `اطهِ ${n(veg)} على البخار لمدة 4–5 دقائق ليبقى مقرمشاً.` : `Steam the ${n(veg)} for 4–5 minutes so it stays crisp.`);
  if (fruit) steps.push(ar ? `قطّع ${n(fruit)} وأضفه للطبق.` : `Slice the ${n(fruit)} and add it on top.`);
  if (fat) steps.push(ar ? `أضف ${n(fat)} في النهاية ووزّعه على الطبق.` : `Finish with the ${n(fat)}.`);
  steps.push(ar ? 'زِن المكونات بالكميات الموضحة لتحقيق أهدافك بدقة.' : 'Weigh each ingredient to the amounts shown to hit your targets precisely.');
  return {
    meal_name: name || foods.map(n).join(ar ? ' و' : ' & ') || (ar ? 'وجبة متوازنة' : 'Balanced Meal'),
    description: ar ? 'وجبة متوازنة محسوبة بدقة من قاعدة بيانات الأطعمة.' : 'A balanced meal calculated precisely from the food database.',
    instructions: steps,
    prep_minutes: 20,
    coach_tip: ar ? 'حضّر كمية لثلاثة أيام واحفظها في الثلاجة لتسهيل الالتزام.' : 'Batch-cook this for 3 days to make sticking to your plan effortless.'
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Build a meal that hits the given macro targets.
 * @param {{protein:number,carbs:number,fats:number}} target
 * @param {{mealType?:string, exclude?:string[], style?:string, language?:string, useAi?:boolean, allowedFoods?:string[]}} opts
 */
async function buildMeal(target, opts = {}) {
  const { mealType = 'lunch', exclude = [], style = '', language = 'en', useAi = true, allowedFoods = null } = opts;
  const cat = await getCatalogue();
  const t = {
    protein: Math.max(0, Math.round(+target.protein || 0)),
    carbs: Math.max(0, Math.round(+target.carbs || 0)),
    fats: Math.max(0, Math.round(+target.fats || 0))
  };
  t.calories = kcal(t.protein, t.carbs, t.fats);

  const excluded = (f) => exclude.some((x) => x && (f.key.includes(norm(x)) || norm(x).includes(f.base.toLowerCase())));
  let candidates = cat.all.filter((f) => !excluded(f));
  if (allowedFoods && allowedFoods.length) {
    const allowed = allowedFoods.map((a) => matchFood(a, cat.all)).filter(Boolean).map((f) => f.base);
    const restricted = candidates.filter((f) => allowed.includes(f.base));
    if (restricted.length >= 2) candidates = restricted;
  }

  let source = 'engine';
  let aiError = null;
  let recipe = null;
  let foods = [];

  if (useAi && gemini.isConfigured()) {
    try {
      const design = await gemini.designMeal({
        targets: t,
        candidates: candidates.map((f) => ({ name: f.english_name, category: f.category })),
        mealType, preferences: { exclude, style }, language
      });
      foods = [...new Set((design.ingredients || []).map((n) => matchFood(n, candidates)).filter(Boolean))];
      if (foods.some((f) => f.category === 'protein') && foods.length >= 2) {
        recipe = design;
        source = 'ai';
      } else {
        aiError = 'AI suggestion did not match the food database';
      }
    } catch (e) {
      aiError = e.reason || e.message;
    }
  }

  if (!recipe) {
    foods = ruleBasedFoods({ ...cat, base: cat.base.filter((f) => candidates.includes(f)) }, mealType, exclude, t);
    if (!foods.length) throw Object.assign(new Error('No foods available with these exclusions'), { statusCode: 422 });
    recipe = ruleBasedRecipe(foods, language);
  }

  // Make sure there is something to carry fat if needed
  if (t.fats > 8 && !foods.some((f) => f.fat > 10)) {
    const oil = candidates.find((f) => f.english_name === 'Olive Oil');
    if (oil) foods.push(oil);
  }

  const grams = solvePortions(foods, t);
  const { items, totals } = describeIngredients(foods, grams);
  return {
    source,
    aiError,
    meal_name: recipe.meal_name,
    description: recipe.description || '',
    instructions: (recipe.instructions || []).filter(Boolean),
    prep_minutes: recipe.prep_minutes || null,
    coach_tip: recipe.coach_tip || '',
    ingredients: items,
    target: t,
    totals,
    accuracy: accuracy(totals, t)
  };
}

/**
 * Food swaps from the database: same category, similar macro profile,
 * portion scaled to match calories.
 */
async function findSwaps(foodName, grams, { limit = 6 } = {}) {
  const cat = await getCatalogue();
  const original = matchFood(foodName, cat.all);
  if (!original) throw Object.assign(new Error(`"${foodName}" was not found in the food database`), { statusCode: 404 });
  const g = Math.max(1, +grams || 100);
  const origKcal = kcal(original.protein, original.carbs, original.fat) * g / 100;
  const share = (f) => {
    const c = Math.max(1, kcal(f.protein, f.carbs, f.fat));
    return [f.protein * 4 / c, f.carbs * 4 / c, f.fat * 9 / c];
  };
  const so = share(original);
  const seen = new Set([original.base]);
  const options = [];
  for (const f of cat.all
    .filter((f) => !f.prep && f.category === original.category && f.base !== original.base)
    .map((f) => ({ f, d: share(f).reduce((s, v, i) => s + (v - so[i]) ** 2, 0) }))
    .sort((a, b) => a.d - b.d)) {
    if (seen.has(f.f.base)) continue; // one entry per base food
    seen.add(f.f.base);
    const k = kcal(f.f.protein, f.f.carbs, f.f.fat);
    if (!k) continue;
    const gr = Math.round((origKcal / k) * 100 / 5) * 5;
    if (gr <= 0) continue;
    const r = gr / 100;
    options.push({
      food_id: f.f.id,
      name: f.f.english_name,
      name_ar: f.f.arabic_name,
      grams: gr,
      protein: +(f.f.protein * r).toFixed(1),
      carbs: +(f.f.carbs * r).toFixed(1),
      fats: +(f.f.fat * r).toFixed(1),
      calories: Math.round(k * r),
      match: Math.max(0, Math.round((1 - Math.sqrt(f.d)) * 100))
    });
    if (options.length >= limit) break;
  }
  const r = g / 100;
  return {
    original: {
      food_id: original.id, name: original.english_name, name_ar: original.arabic_name, grams: g,
      protein: +(original.protein * r).toFixed(1), carbs: +(original.carbs * r).toFixed(1),
      fats: +(original.fat * r).toFixed(1), calories: Math.round(origKcal)
    },
    alternatives: options
  };
}

/** Autocomplete for the food search box. */
async function searchFoods(q, limit = 8) {
  const cat = await getCatalogue();
  const n = norm(q);
  if (!n) return cat.base.slice(0, limit).map(publicFood);
  const scored = cat.all
    .map((f) => ({ f, s: f.key.startsWith(n) || f.keyAr.startsWith(n) ? 0 : (f.key.includes(n) || f.keyAr.includes(n)) ? 1 : 9 }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || (a.f.prep ? 1 : 0) - (b.f.prep ? 1 : 0) || a.f.english_name.length - b.f.english_name.length);
  return scored.slice(0, limit).map((x) => publicFood(x.f));
}
const publicFood = (f) => ({ id: f.id, name: f.english_name, name_ar: f.arabic_name, category: f.category, protein: f.protein, carbs: f.carbs, fats: f.fat, calories: kcal(f.protein, f.carbs, f.fat) });

module.exports = { buildMeal, findSwaps, searchFoods, solvePortions, matchFood, getCatalogue, kcal };

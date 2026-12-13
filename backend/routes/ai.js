/**
 * AI Nutrition Coach routes  (/api/ai)
 *
 * How it works
 *  - services/nutritionEngine.js is the source of truth: every meal's gram amounts
 *    are solved from the food database, so macros are always exact.
 *  - When Gemini is configured and reachable it picks the foods and writes the
 *    recipe (source: 'ai'); otherwise the rule-based builder is used (source: 'engine').
 *    The response always says which one produced the meal.
 *  - Daily credits (MAX_AI_REQUESTS_PER_DAY) are only spent on real Gemini calls.
 *  - The coach can switch AI tools off per client (users.ai_features_enabled).
 *
 * Client:  GET  /status            GET /foods?q=         POST /generate-recipe
 *          POST /alternative-ingredients                 GET  /requests-remaining
 *          GET  /my-recipes   POST /my-recipes   DELETE /my-recipes/:id
 * Coach:   GET  /coach/overview   PUT /coach/clients/:id/toggle
 */
const express = require('express');
const router = express.Router();
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const pool = require('../config/database');
const gemini = require('../services/gemini');
const engine = require('../services/nutritionEngine');
const dietService = require('../services/dietService');

const MAX_PER_DAY = () => Math.max(0, parseInt(process.env.MAX_AI_REQUESTS_PER_DAY || '5', 10) || 0);
const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : NaN;
};
const isCoach = (req) =>
  String(req.user?.email || '').toLowerCase() === (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();

async function aiUsageToday(userId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*) AS n FROM ai_requests
     WHERE user_id = $1 AND DATE(created_at) = CURRENT_DATE AND request_type LIKE '%:ai'`,
    [userId]
  );
  return parseInt(rows[0]?.n || 0, 10);
}

async function logRequest(userId, type) {
  try {
    await pool.query('INSERT INTO ai_requests (user_id, request_type) VALUES ($1, $2)', [userId, type]);
  } catch (e) {
    console.warn('Failed to log AI request:', e.message);
  }
}

/** Blocks clients whose coach has switched AI tools off. The coach is never blocked. */
async function requireAiEnabled(req, res, next) {
  try {
    if (isCoach(req)) return next();
    const { rows } = await pool.query('SELECT ai_features_enabled FROM users WHERE id = $1', [req.user.id]);
    if (rows[0] && rows[0].ai_features_enabled === false) {
      return res.status(403).json({
        success: false,
        code: 'ai_disabled',
        message: 'AI tools are turned off for your account. Ask your coach to enable them.'
      });
    }
    next();
  } catch (e) {
    console.error('AI access check failed:', e);
    res.status(500).json({ success: false, message: 'Failed to verify AI access' });
  }
}

const mealTypeFromName = (name, index, count) => {
  const n = String(name || '').toLowerCase();
  if (/breakfast|فطار|إفطار|افطار/.test(n)) return 'breakfast';
  if (/lunch|غداء|غدا/.test(n)) return 'lunch';
  if (/dinner|supper|عشاء|عشا/.test(n)) return 'dinner';
  if (/snack|سناك|وجبة خفيفة/.test(n)) return 'snack';
  if (index === 0) return 'breakfast';
  if (index === count - 1) return 'dinner';
  return 'lunch';
};

/** Macro targets of each meal in the client's active diet plan. */
async function planMealTargets(clientId) {
  const plan = await pool.query(
    `SELECT id, title_ar, total_calories, protein_percentage, carbs_percentage, fat_percentage
     FROM diet_plans WHERE client_id = $1 AND status = 'active' ORDER BY id DESC LIMIT 1`,
    [clientId]
  );
  if (!plan.rows.length) return { plan: null, meals: [] };
  const p = plan.rows[0];
  const meals = await pool.query(
    `SELECT id, meal_number, meal_name_ar, ingredients_ar, calories
     FROM diet_meals WHERE diet_plan_id = $1 ORDER BY meal_number`,
    [p.id]
  );
  const out = [];
  for (const [i, m] of meals.rows.entries()) {
    let protein, carbs, fats;
    let parsed = null;
    try {
      parsed = m.ingredients_ar ? await dietService.calculateMealNutrition({ ingredientsText: m.ingredients_ar }) : null;
    } catch {
      parsed = null;
    }
    if (parsed && parsed.total_calories > 0) {
      ({ total_protein: protein, total_carbs: carbs, total_fats: fats } = parsed);
    } else if (m.calories) {
      const pp = p.protein_percentage || 30, cp = p.carbs_percentage || 40, fp = p.fat_percentage || 30;
      protein = Math.round((m.calories * pp) / 400);
      carbs = Math.round((m.calories * cp) / 400);
      fats = Math.round((m.calories * fp) / 900);
    } else continue;
    out.push({
      id: m.id,
      number: m.meal_number,
      name: m.meal_name_ar,
      ingredients: m.ingredients_ar,
      meal_type: mealTypeFromName(m.meal_name_ar, i, meals.rows.length),
      protein, carbs, fats,
      calories: engine.kcal(protein, carbs, fats)
    });
  }
  return { plan: { id: p.id, title: p.title_ar, total_calories: p.total_calories }, meals: out };
}

// ---------------------------------------------------------------------------
// Client endpoints
// ---------------------------------------------------------------------------

/** GET /api/ai/status - everything the AI screen needs in one call. */
router.get('/status', authMiddleware, async (req, res) => {
  try {
    const [status, userRes, used, targets] = await Promise.all([
      gemini.getStatus(),
      pool.query('SELECT ai_features_enabled FROM users WHERE id = $1', [req.user.id]),
      aiUsageToday(req.user.id),
      planMealTargets(req.user.id)
    ]);
    const max = MAX_PER_DAY();
    res.json({
      success: true,
      ai: {
        available: status.available,
        configured: status.configured,
        model: status.model,
        reason: status.reason || null
      },
      enabled: isCoach(req) ? true : userRes.rows[0]?.ai_features_enabled !== false,
      credits: { used, max, remaining: Math.max(0, max - used) },
      plan: targets.plan,
      meals: targets.meals
    });
  } catch (e) {
    console.error('AI status failed:', e);
    res.status(500).json({ success: false, message: 'Failed to load AI status' });
  }
});

/** GET /api/ai/foods?q=chick - food autocomplete for the swap tool. */
router.get('/foods', authMiddleware, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 60);
    const foods = q.length < 2 ? [] : await engine.searchFoods(q, 8);
    res.json({ success: true, foods });
  } catch (e) {
    console.error('Food search failed:', e);
    res.status(500).json({ success: false, message: 'Food search failed' });
  }
});

/**
 * POST /api/ai/generate-recipe
 * body: { protein, carbs, fats, mealType?, exclude?: string[], style?, language? }
 */
router.post('/generate-recipe', [authMiddleware, requireAiEnabled], async (req, res) => {
  try {
    const protein = num(req.body.protein);
    const carbs = num(req.body.carbs);
    const fats = num(req.body.fats);
    if ([protein, carbs, fats].some((v) => !Number.isFinite(v) || v < 0 || v > 300) || protein + carbs + fats < 10) {
      return res.status(400).json({
        success: false,
        message: 'Enter protein, carbs and fat in grams (0-300 each, at least 10 g in total).'
      });
    }
    const mealType = MEAL_TYPES.includes(req.body.mealType) ? req.body.mealType : 'lunch';
    const exclude = (Array.isArray(req.body.exclude) ? req.body.exclude : String(req.body.exclude || '').split(','))
      .map((s) => String(s).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);
    const style = String(req.body.style || '').trim().slice(0, 60);
    const language = req.body.language === 'ar' ? 'ar' : 'en';

    const max = MAX_PER_DAY();
    const used = await aiUsageToday(req.user.id);
    const useAi = used < max;

    const meal = await engine.buildMeal({ protein, carbs, fats }, { mealType, exclude, style, language, useAi });
    if (!meal.ingredients.length) {
      return res.status(422).json({ success: false, message: 'Could not build a meal for these targets. Try different macros or fewer exclusions.' });
    }
    await logRequest(req.user.id, `recipe:${meal.source}`);
    const usedNow = used + (meal.source === 'ai' ? 1 : 0);

    res.json({
      success: true,
      data: {
        ...meal,
        meal_type: mealType,
        notice: !useAi ? 'credits_exhausted' : meal.aiError || null
      },
      credits: { used: usedNow, max, remaining: Math.max(0, max - usedNow) }
    });
  } catch (e) {
    console.error('Recipe generation failed:', e);
    res.status(500).json({ success: false, message: 'Failed to generate the meal. Please try again.' });
  }
});

/**
 * POST /api/ai/alternative-ingredients
 * body: { ingredient, amount }  - calorie-matched swaps from the same food group.
 */
router.post('/alternative-ingredients', [authMiddleware, requireAiEnabled], async (req, res) => {
  try {
    const ingredient = String(req.body.ingredient || '').trim().slice(0, 80);
    const amount = num(req.body.amount);
    if (!ingredient || !Number.isFinite(amount) || amount <= 0 || amount > 2000) {
      return res.status(400).json({ success: false, message: 'Enter a food and an amount in grams (1-2000).' });
    }
    const result = await engine.findSwaps(ingredient, amount, { limit: 6 });
    await logRequest(req.user.id, 'swap:engine');
    res.json({ success: true, data: result });
  } catch (e) {
    if (e.statusCode === 404) {
      return res.status(404).json({ success: false, code: 'food_not_found', message: `"${String(req.body.ingredient).slice(0, 80)}" is not in the food database. Pick a food from the suggestions.` });
    }
    console.error('Swap lookup failed:', e);
    res.status(500).json({ success: false, message: 'Failed to find alternatives' });
  }
});

/** GET /api/ai/requests-remaining (kept for older clients) */
router.get('/requests-remaining', authMiddleware, async (req, res) => {
  try {
    const used = await aiUsageToday(req.user.id);
    const max = MAX_PER_DAY();
    res.json({ success: true, requestsUsed: used, requestsRemaining: Math.max(0, max - used), maxRequests: max });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to check requests' });
  }
});

const recipeRow = (r) => {
  let details = r.details;
  if (typeof details === 'string') {
    try { details = JSON.parse(details); } catch { details = null; }
  }
  return {
    id: r.id,
    meal_name: r.meal_name,
    meal_type: r.meal_type,
    source: r.source,
    protein: parseFloat(r.protein) || 0,
    carbs: parseFloat(r.carbs) || 0,
    fats: parseFloat(r.fats) || 0,
    calories: r.calories ?? engine.kcal(parseFloat(r.protein) || 0, parseFloat(r.carbs) || 0, parseFloat(r.fats) || 0),
    // Older rows only have text; newer rows carry the structured recipe.
    ingredients: details?.ingredients || String(r.ingredients || '').split('\n').filter(Boolean).map((line) => ({ name: line })),
    instructions: details?.instructions || String(r.instructions || '').split('\n').filter(Boolean),
    description: details?.description || '',
    coach_tip: details?.coach_tip || '',
    prep_minutes: details?.prep_minutes || null,
    created_at: r.created_at
  };
};

/** GET /api/ai/my-recipes */
router.get('/my-recipes', authMiddleware, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM client_recipes WHERE client_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100`,
      [req.user.id]
    );
    res.json({ success: true, recipes: rows.map(recipeRow) });
  } catch (e) {
    console.error('Failed to load recipes:', e);
    res.status(500).json({ success: false, message: 'Failed to retrieve recipes' });
  }
});

/** POST /api/ai/my-recipes - save a generated meal. Macros are recomputed from the database. */
router.post('/my-recipes', [authMiddleware, requireAiEnabled], async (req, res) => {
  try {
    const r = req.body?.recipe || req.body || {};
    const cat = await engine.getCatalogue();
    const byId = new Map(cat.all.map((f) => [f.id, f]));
    const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : [])
      .slice(0, 12)
      .map((i) => {
        const f = byId.get(parseInt(i.food_id, 10));
        const grams = Math.round(num(i.grams));
        if (!f || !Number.isFinite(grams) || grams <= 0 || grams > 2000) return null;
        const k = grams / 100;
        const p = +(f.protein * k).toFixed(1), c = +(f.carbs * k).toFixed(1), fa = +(f.fat * k).toFixed(1);
        return { food_id: f.id, name: f.english_name, name_ar: f.arabic_name, category: f.category, grams, protein: p, carbs: c, fats: fa, calories: engine.kcal(p, c, fa) };
      })
      .filter(Boolean);
    if (!ingredients.length) return res.status(400).json({ success: false, message: 'Nothing to save' });

    const totals = ingredients.reduce((t, i) => ({ protein: t.protein + i.protein, carbs: t.carbs + i.carbs, fats: t.fats + i.fats }), { protein: 0, carbs: 0, fats: 0 });
    const clip = (s, n) => String(s || '').slice(0, n);
    const details = {
      ingredients,
      instructions: (Array.isArray(r.instructions) ? r.instructions : []).slice(0, 12).map((s) => clip(s, 400)),
      description: clip(r.description, 500),
      coach_tip: clip(r.coach_tip, 400),
      prep_minutes: parseInt(r.prep_minutes, 10) || null
    };
    const name = clip(r.meal_name, 120) || 'My meal';
    const { rows } = await pool.query(
      `INSERT INTO client_recipes (client_id, meal_name, ingredients, instructions, protein, carbs, fats, calories, meal_type, source, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        req.user.id,
        name,
        ingredients.map((i) => `${i.grams}g ${i.name}`).join('\n'),
        details.instructions.join('\n'),
        Math.round(totals.protein), Math.round(totals.carbs), Math.round(totals.fats),
        engine.kcal(totals.protein, totals.carbs, totals.fats),
        MEAL_TYPES.includes(r.meal_type) ? r.meal_type : null,
        r.source === 'ai' ? 'ai' : 'engine',
        details
      ]
    );
    res.status(201).json({ success: true, recipe: recipeRow(rows[0]) });
  } catch (e) {
    console.error('Failed to save recipe:', e);
    res.status(500).json({ success: false, message: 'Failed to save recipe' });
  }
});

/** DELETE /api/ai/my-recipes/:id */
router.delete('/my-recipes/:id', authMiddleware, async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM client_recipes WHERE id = $1 AND client_id = $2', [parseInt(req.params.id, 10) || 0, req.user.id]);
    if (!rowCount) return res.status(404).json({ success: false, message: 'Recipe not found' });
    res.json({ success: true });
  } catch (e) {
    console.error('Failed to delete recipe:', e);
    res.status(500).json({ success: false, message: 'Failed to delete recipe' });
  }
});

// ---------------------------------------------------------------------------
// Coach endpoints
// ---------------------------------------------------------------------------

/** GET /api/ai/coach/overview - AI health, usage and per-client access. */
router.get('/coach/overview', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const force = req.query.refresh === '1';
    const [status, clients, daily, kinds, recent] = await Promise.all([
      gemini.getStatus({ force }),
      pool.query(
        `SELECT u.id, u.name, u.first_name, u.last_name, u.email, u.account_status, u.ai_features_enabled,
                (SELECT COUNT(*) FROM ai_requests a WHERE a.user_id = u.id AND DATE(a.created_at) = CURRENT_DATE) AS today,
                (SELECT COUNT(*) FROM ai_requests a WHERE a.user_id = u.id AND a.created_at >= NOW() - INTERVAL 7 DAY) AS week,
                (SELECT COUNT(*) FROM client_recipes r WHERE r.client_id = u.id) AS saved,
                (SELECT MAX(a.created_at) FROM ai_requests a WHERE a.user_id = u.id) AS last_used
         FROM users u
         WHERE u.role <> 'coach'
         ORDER BY week DESC, u.id DESC`
      ),
      pool.query(
        `SELECT DATE(created_at) AS day, COUNT(*) AS n FROM ai_requests
         WHERE created_at >= CURRENT_DATE - INTERVAL 6 DAY GROUP BY DATE(created_at)`
      ),
      pool.query(
        `SELECT request_type, COUNT(*) AS n FROM ai_requests
         WHERE created_at >= NOW() - INTERVAL 30 DAY GROUP BY request_type`
      ),
      pool.query(
        `SELECT r.id, r.meal_name, r.calories, r.protein, r.carbs, r.fats, r.source, r.created_at,
                u.first_name, u.last_name, u.name, u.email
         FROM client_recipes r JOIN users u ON u.id = r.client_id
         ORDER BY r.created_at DESC, r.id DESC LIMIT 8`
      )
    ]);

    const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const counts = new Map(daily.rows.map((d) => [localDay(new Date(d.day)), parseInt(d.n, 10)]));
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({ date: localDay(d), count: counts.get(localDay(d)) || 0 });
    }
    const byKind = { recipes: 0, swaps: 0, ai: 0 };
    for (const k of kinds.rows) {
      const n = parseInt(k.n, 10);
      if (String(k.request_type).startsWith('swap')) byKind.swaps += n;
      else byKind.recipes += n;
      if (String(k.request_type).endsWith(':ai')) byKind.ai += n;
    }
    const displayName = (u) => u.name || [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email;

    res.json({
      success: true,
      ai: { available: status.available, configured: status.configured, model: status.model, reason: status.reason || null, message: status.message || null },
      limits: { perClientPerDay: MAX_PER_DAY() },
      usage: { last7Days: days, last30Days: byKind },
      clients: clients.rows.map((c) => ({
        id: c.id,
        name: displayName(c),
        email: c.email,
        account_status: c.account_status,
        ai_enabled: c.ai_features_enabled !== false,
        today: parseInt(c.today, 10),
        week: parseInt(c.week, 10),
        saved: parseInt(c.saved, 10),
        last_used: c.last_used
      })),
      recentRecipes: recent.rows.map((r) => ({
        id: r.id,
        meal_name: r.meal_name,
        calories: r.calories,
        protein: parseFloat(r.protein) || 0,
        carbs: parseFloat(r.carbs) || 0,
        fats: parseFloat(r.fats) || 0,
        source: r.source,
        created_at: r.created_at,
        client: displayName(r)
      }))
    });
  } catch (e) {
    console.error('AI overview failed:', e);
    res.status(500).json({ success: false, message: 'Failed to load AI overview' });
  }
});

/** PUT /api/ai/coach/clients/:id/toggle  body: { enabled: boolean } */
router.put('/coach/clients/:id/toggle', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (typeof req.body.enabled !== 'boolean') {
      return res.status(400).json({ success: false, message: '"enabled" must be true or false' });
    }
    const { rowCount } = await pool.query(
      `UPDATE users SET ai_features_enabled = $1, updated_at = NOW() WHERE id = $2 AND role <> 'coach'`,
      [req.body.enabled, id]
    );
    if (!rowCount) return res.status(404).json({ success: false, message: 'Client not found' });
    res.json({ success: true, enabled: req.body.enabled });
  } catch (e) {
    console.error('AI toggle failed:', e);
    res.status(500).json({ success: false, message: 'Failed to update AI access' });
  }
});

module.exports = router;
module.exports.requireAiEnabled = requireAiEnabled;
module.exports.helpers = { aiUsageToday, logRequest, planMealTargets, MAX_PER_DAY, isCoach };

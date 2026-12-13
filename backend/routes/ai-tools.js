/**
 * More AI / nutrition tools for clients (mounted under /api/ai):
 *   GET  /api/ai/shopping-list?days=7      weekly groceries from the diet plan (no AI needed)
 *   POST /api/ai/eating-out                { menu, mealId? | protein/carbs/fats, restaurant?, language }
 *   POST /api/ai/meal-photo                multipart "photo" (+ mealId?, language) -> estimated macros (AI only)
 */
const express = require('express');
const router = express.Router();
const multer = require('multer');
const pool = require('../config/database');
const { authMiddleware } = require('../middleware/roleAuth');
const gemini = require('../services/gemini');
const dietService = require('../services/dietService');
const engine = require('../services/nutritionEngine');
const ai = require('./ai');
const { sendError, httpError } = require('../utils/coaching');

const { requireAiEnabled } = ai;
const { aiUsageToday, logRequest, planMealTargets, MAX_PER_DAY, isCoach } = ai.helpers;

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, f, cb) => (/^image\/(jpeg|png|webp|heic|heif)$/.test(f.mimetype) ? cb(null, true) : cb(Object.assign(new Error('Upload a JPG, PNG or WebP photo'), { statusCode: 400 })))
});

const round = (x) => Math.round(x || 0);
const kcal = (p, c, f) => Math.round(p * 4 + c * 4 + f * 9);

const hasCredit = async (req) => isCoach(req) || (await aiUsageToday(req.user.id)) < MAX_PER_DAY();

/** Targets from a plan meal (mealId) or explicit macros. */
const resolveTargets = async (req, b) => {
  if (b.mealId) {
    const { meals } = await planMealTargets(req.user.id);
    const m = meals.find((x) => String(x.id) === String(b.mealId));
    if (!m) throw httpError(404, 'Meal not found in your plan', 'meal_not_found');
    return { protein: m.protein, carbs: m.carbs, fats: m.fats, calories: m.calories, mealName: m.name };
  }
  const p = parseFloat(b.protein);
  const c = parseFloat(b.carbs);
  const f = parseFloat(b.fats);
  if ([p, c, f].some((x) => !(x >= 0 && x <= 300))) return null;
  return { protein: p, carbs: c, fats: f, calories: kcal(p, c, f), mealName: null };
};

// ---------------------------------------------------------------------------
// Shopping list
// ---------------------------------------------------------------------------
const CATEGORY_ORDER = ['protein', 'dairy', 'carb', 'veg', 'fruit', 'fat', 'other'];
const PREP_WORDS = /^(grilled|boiled|baked|roasted|fried|smoked|spicy|steamed|zesty garlic|herb crusted|traditional style|organic pure|low sodium)\s+/i;

router.get('/shopping-list', authMiddleware, async (req, res) => {
  try {
    const days = Math.min(14, Math.max(1, parseInt(req.query.days, 10) || 7));
    const plan = await pool.query("SELECT id, title_ar FROM diet_plans WHERE client_id = $1 AND status = 'active' ORDER BY id DESC LIMIT 1", [req.user.id]);
    if (!plan.rows[0]) return res.json({ success: true, days, plan: null, groups: [], unmatched: [] });
    const meals = await pool.query('SELECT meal_name_ar, ingredients_ar FROM diet_meals WHERE diet_plan_id = $1 ORDER BY meal_number', [plan.rows[0].id]);
    const totals = {};
    const unmatched = [];
    for (const m of meals.rows) {
      if (!m.ingredients_ar) continue;
      let parsed = null;
      try {
        parsed = await dietService.calculateMealNutrition({ ingredientsText: m.ingredients_ar });
      } catch {
        parsed = null;
      }
      const matchedNames = (parsed?.ingredients || []).map((i) => i.food_name.toLowerCase());
      for (const it of parsed?.ingredients || []) {
        // buy the raw food: "Boiled Rice" -> "Rice"
        const base = it.food_name.replace(PREP_WORDS, '');
        const key = base.toLowerCase();
        const t = (totals[key] ||= { name_en: base, name_ar: String(it.food_name_ar || base).replace(/^(مشوي|مسلوق|مخبوز|محمر|مقلي)\s+/, ''), category: it.category || 'other', grams: 0, meals: new Set() });
        t.grams += it.weight_grams * days;
        t.meals.add(m.meal_name_ar);
      }
      // ingredients the parser couldn't match are listed as written
      const parts = m.ingredients_ar.split(/,|،|\n|\+/).map((x) => x.trim()).filter(Boolean);
      if (parts.length > matchedNames.length) {
        for (const p of parts) {
          const low = p.toLowerCase();
          if (!matchedNames.some((n) => low.includes(n.replace(PREP_WORDS, '').toLowerCase().split(' ')[0]))) unmatched.push({ text: p, meal: m.meal_name_ar });
        }
      }
    }
    const display = (t) => {
      const g = Math.round(t.grams);
      if (/egg white/i.test(t.name_en)) return { amount: Math.ceil(g / 33), unit: 'egg_whites' };
      if (/^eggs?$/i.test(t.name_en)) return { amount: Math.ceil(g / 50), unit: 'eggs' };
      if (/milk/i.test(t.name_en)) return { amount: Math.round(g / 100) / 10, unit: 'l' };
      if (g >= 1000) return { amount: Math.round(g / 100) / 10, unit: 'kg' };
      return { amount: Math.round(g / 10) * 10 || g, unit: 'g' };
    };
    const groups = CATEGORY_ORDER.map((cat) => ({
      category: cat,
      items: Object.values(totals).filter((t) => (CATEGORY_ORDER.includes(t.category) ? t.category : 'other') === cat)
        .sort((a, b) => b.grams - a.grams)
        .map((t) => ({ name_en: t.name_en, name_ar: t.name_ar, grams: Math.round(t.grams), ...display(t), meals: [...t.meals] }))
    })).filter((g) => g.items.length);
    res.json({ success: true, days, plan: { id: plan.rows[0].id, title: plan.rows[0].title_ar }, groups, unmatched: unmatched.slice(0, 20) });
  } catch (e) {
    sendError(res, e, 'Failed to build shopping list');
  }
});

// ---------------------------------------------------------------------------
// Eating out
// ---------------------------------------------------------------------------
const TIPS_EN = [
  'Choose grilled, baked or boiled over fried or "crispy".',
  'Ask for sauces and dressings on the side; use a spoonful.',
  'Double the vegetables or salad instead of fries.',
  'Pick one carb (rice, bread or potatoes), not all three.',
  'Start with your protein; stop at comfortably full.'
];
const TIPS_AR = [
  'اختار المشوي أو المسلوق بدل المقلي أو "الكرسبي".',
  'اطلب الصوصات والتتبيلة على جنب واستخدم معلقة بس.',
  'ضاعف السلطة أو الخضار بدل البطاطس المقلية.',
  'اختار نوع كربوهيدرات واحد (رز أو عيش أو بطاطس) مش التلاتة.',
  'ابدأ بالبروتين ووقف لما تشبع براحة.'
];
const RESTAURANT_PORTION = { protein: 150, carb: 180, veg: 120, fruit: 120, dairy: 100, fat: 15 };
// Everyday / Egyptian words -> names used in the foods table
const COLLOQUIAL = [
  [/fries|chips/gi, 'potatoes'], [/فراخ|فرخة|دجاج/g, 'chicken'], [/رز|ارز|أرز/g, 'rice'], [/لحمة|لحم|كفتة/g, 'beef'],
  [/عيش|خبز/g, 'bread'], [/مكرونة|باستا/g, 'pasta'], [/بطاطس|بطاطا/g, 'potatoes'], [/سلطة/g, 'salad'], [/سمك|بلطي/g, 'tilapia'],
  [/تونة/g, 'tuna'], [/بيض/g, 'eggs'], [/جبنة/g, 'cheese'], [/shawarma|شاورما/gi, 'chicken'], [/burger|برجر/gi, 'beef'], [/steak|ستيك/gi, 'beef']
];
const colloquial = (text) => {
  const mapped = COLLOQUIAL.reduce((t, [rx, to]) => t.replace(rx, ` ${to} `), text);
  // once a food was recognised, drop leftover Arabic words ("مشوية") that would block the match
  const out = /[a-z]/i.test(mapped) && /[؀-ۿ]/.test(text) ? mapped.replace(/[؀-ۿ]+/g, ' ') : mapped;
  return out.replace(/\s+/g, ' ').trim();
};
const FRIED = /fried|crispy|breaded|tempura|nuggets|مقلي|كرسبي|بانيه|محمر/i;
const CREAMY = /cream|alfredo|cheese sauce|mayo|كريمة|مايونيز|صوص جبن/i;

/** No-AI fallback: match foods in each menu line, estimate a standard portion, rank by fit. */
const engineEatingOut = async (menu, t, lang) => {
  const lines = menu.split(/\n|;|•|•/).map((l) => l.replace(/^[-*\d.)\s]+/, '').trim()).filter((l) => l.length > 2).slice(0, 40);
  const options = [];
  const cat = await engine.getCatalogue();
  for (const line of lines) {
    // each part of a dish ('grilled chicken with rice and salad') gets a typical restaurant portion
    const parts = line.split(/\bwith\b|\band\b|&|\+|,|\(|\)|\s(?:مع|و)\s/i).map((x) => x.trim()).filter(Boolean);
    let p = 0;
    let c = 0;
    let f = 0;
    let found = 0;
    for (const part of parts) {
      const q = colloquial(part);
      const food = engine.matchFood(q, cat.base) || engine.matchFood(q, cat.all);
      if (!food) continue;
      found += 1;
      const g = RESTAURANT_PORTION[food.category] ?? 120;
      p += (food.protein * g) / 100;
      c += (food.carbs * g) / 100;
      f += (food.fat * g) / 100;
    }
    if (!found) continue;
    f += 8; // restaurant cooking oil
    if (FRIED.test(line)) f += 15;
    if (CREAMY.test(line)) f += 12;
    const cal = kcal(p, c, f);
    const score = t
      ? Math.abs(p - t.protein) * 2 + Math.abs(c - t.carbs) + Math.abs(f - t.fats) * 1.5 + (FRIED.test(line) || CREAMY.test(line) ? 40 : 0)
      : -(p * 4 / Math.max(cal, 1)) * 100; // no targets: rank by protein density
    const mods = [];
    if (FRIED.test(line)) mods.push(lang === 'ar' ? 'اطلبه مشوي بدل مقلي' : 'Ask for it grilled instead of fried');
    if (CREAMY.test(line)) mods.push(lang === 'ar' ? 'الصوص على جنب' : 'Sauce on the side');
    if (t && c > t.carbs + 20) mods.push(lang === 'ar' ? 'كل نص كمية النشويات' : 'Eat about half the carbs');
    if (t && p < t.protein - 15) mods.push(lang === 'ar' ? 'أضف مصدر بروتين (فراخ مشوية/بيض)' : 'Add a protein side (grilled chicken/eggs)');
    options.push({ item: line, protein: round(p), carbs: round(c), fats: round(f), calories: cal, score, modifications: mods });
  }
  options.sort((a, b) => a.score - b.score);
  return {
    source: 'engine',
    best: options.slice(0, 3).map(({ score, ...o }, i) => ({
      ...o,
      fit: !t ? null : i === 0 && score < 40 ? 'great' : score < 80 ? 'good' : 'ok',
      why: lang === 'ar' ? 'أقرب اختيار لأهداف وجبتك حسب قاعدة بيانات الأطعمة.' : 'Closest to your meal targets based on our food database.'
    })),
    avoid: lines.filter((l) => FRIED.test(l) || CREAMY.test(l)).slice(0, 3),
    tips: lang === 'ar' ? TIPS_AR : TIPS_EN,
    recognised: options.length,
    total: lines.length
  };
};

router.post('/eating-out', [authMiddleware, requireAiEnabled], async (req, res) => {
  try {
    const b = req.body || {};
    const lang = b.language === 'ar' ? 'ar' : 'en';
    const menu = String(b.menu || '').trim().slice(0, 4000);
    if (menu.length < 3) throw httpError(400, 'Paste the menu or type what the restaurant offers', 'menu_required');
    const t = await resolveTargets(req, b);
    const restaurant = String(b.restaurant || '').trim().slice(0, 100);
    let notice = null;
    if (await hasCredit(req)) {
      try {
        const out = await gemini.generateJson({
          system: 'You are a sports nutritionist helping a coaching client order at a restaurant. Estimate macros of typical restaurant portions realistically (restaurants use more oil than home cooking). Only recommend items that appear in the menu text. Never invent menu items.',
          prompt: [
            `Write all text in ${lang === 'ar' ? 'Arabic (Egyptian-friendly)' : 'English'}.`,
            restaurant ? `Restaurant: ${restaurant}` : '',
            t ? `Meal targets: ${round(t.protein)} g protein, ${round(t.carbs)} g carbs, ${round(t.fats)} g fat (~${t.calories} kcal).` : 'No exact targets: prefer high-protein, moderate-calorie options.',
            'Menu:', menu,
            'Return the 3 best choices (best first) with estimated macros, a fit rating, a one-line reason and practical modifications to order; up to 3 items to avoid; and 3-5 short tips for this restaurant.'
          ].filter(Boolean).join('\n'),
          schema: {
            type: 'OBJECT',
            properties: {
              best: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    item: { type: 'STRING' }, protein: { type: 'NUMBER' }, carbs: { type: 'NUMBER' }, fats: { type: 'NUMBER' }, calories: { type: 'NUMBER' },
                    fit: { type: 'STRING', enum: ['great', 'good', 'ok'] }, why: { type: 'STRING' }, modifications: { type: 'ARRAY', items: { type: 'STRING' } }
                  },
                  required: ['item', 'protein', 'carbs', 'fats', 'calories', 'fit', 'why', 'modifications']
                }
              },
              avoid: { type: 'ARRAY', items: { type: 'STRING' } },
              tips: { type: 'ARRAY', items: { type: 'STRING' } }
            },
            required: ['best', 'avoid', 'tips']
          },
          temperature: 0.4
        });
        await logRequest(req.user.id, 'eatout:ai');
        const best = (out.best || []).slice(0, 3).map((o) => ({ ...o, protein: round(o.protein), carbs: round(o.carbs), fats: round(o.fats), calories: round(o.calories) }));
        return res.json({ success: true, targets: t, result: { source: 'ai', best, avoid: out.avoid || [], tips: out.tips || [] } });
      } catch (e) {
        if (!(e instanceof gemini.AiUnavailableError)) throw e;
        notice = e.reason;
      }
    } else {
      notice = 'credits_exhausted';
    }
    const result = await engineEatingOut(menu, t, lang);
    await logRequest(req.user.id, 'eatout:engine');
    res.json({ success: true, targets: t, result, notice });
  } catch (e) {
    sendError(res, e, 'Failed to analyse the menu');
  }
});

// ---------------------------------------------------------------------------
// Meal photo
// ---------------------------------------------------------------------------
router.post('/meal-photo', [authMiddleware, requireAiEnabled, (req, res, next) => photoUpload.single('photo')(req, res, (err) => {
  if (!err) return next();
  res.status(400).json({ success: false, code: err.code === 'LIMIT_FILE_SIZE' ? 'file_too_large' : 'bad_file', message: err.code === 'LIMIT_FILE_SIZE' ? 'Photo is too large (max 10 MB)' : err.message });
})], async (req, res) => {
  try {
    if (!req.file) throw httpError(400, 'Take or choose a photo of your meal', 'photo_required');
    const lang = req.body.language === 'ar' ? 'ar' : 'en';
    const status = await gemini.getStatus();
    if (!status.available) throw httpError(503, 'Photo analysis needs the AI service, which is offline right now.', 'ai_unavailable');
    if (!(await hasCredit(req))) throw httpError(429, 'You used all your AI requests for today. Try again tomorrow.', 'credits_exhausted');
    const t = req.body.mealId ? await resolveTargets(req, { mealId: req.body.mealId }) : null;

    let jpeg;
    try {
      const sharp = require('sharp');
      jpeg = await sharp(req.file.buffer).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    } catch {
      throw httpError(400, 'Could not read the photo', 'bad_file');
    }
    let out;
    try {
      out = await gemini.generateJson({
        system: 'You are a sports nutritionist estimating the contents of a meal from a photo for a coaching client. Identify each visible food, estimate its weight in grams from visual cues (plate size ~26 cm, cutlery), and estimate macros. Be honest about uncertainty. If the photo does not show food, return an empty items list and say so in notes.',
        prompt: [
          `Write names and notes in ${lang === 'ar' ? 'Arabic' : 'English'}.`,
          t ? `The client planned this meal: ${round(t.protein)} g protein, ${round(t.carbs)} g carbs, ${round(t.fats)} g fat (~${t.calories} kcal). Compare briefly in notes.` : '',
          'Return the meal name, the items with grams and macros, a confidence level and 1-3 short notes (e.g. hidden oil, sauce).'
        ].filter(Boolean).join('\n'),
        images: [{ mimeType: 'image/jpeg', data: jpeg.toString('base64') }],
        schema: {
          type: 'OBJECT',
          properties: {
            meal_name: { type: 'STRING' },
            is_food: { type: 'BOOLEAN' },
            items: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: { name: { type: 'STRING' }, grams: { type: 'NUMBER' }, protein: { type: 'NUMBER' }, carbs: { type: 'NUMBER' }, fats: { type: 'NUMBER' }, calories: { type: 'NUMBER' } },
                required: ['name', 'grams', 'protein', 'carbs', 'fats', 'calories']
              }
            },
            confidence: { type: 'STRING', enum: ['low', 'medium', 'high'] },
            notes: { type: 'ARRAY', items: { type: 'STRING' } }
          },
          required: ['meal_name', 'is_food', 'items', 'confidence', 'notes']
        },
        temperature: 0.2
      });
    } catch (e) {
      if (e instanceof gemini.AiUnavailableError) throw httpError(503, 'Photo analysis is unavailable right now. Please try again later.', 'ai_unavailable');
      throw e;
    }
    await logRequest(req.user.id, 'photo:ai');
    const items = (out.items || []).map((i) => ({ name: i.name, grams: round(i.grams), protein: round(i.protein), carbs: round(i.carbs), fats: round(i.fats), calories: round(i.calories) }));
    const total = items.reduce((s, i) => ({ protein: s.protein + i.protein, carbs: s.carbs + i.carbs, fats: s.fats + i.fats, calories: s.calories + i.calories }), { protein: 0, carbs: 0, fats: 0, calories: 0 });
    res.json({ success: true, result: { source: 'ai', meal_name: out.meal_name, is_food: out.is_food !== false && items.length > 0, items, total, confidence: out.confidence, notes: out.notes || [] }, targets: t });
  } catch (e) {
    sendError(res, e, 'Failed to analyse the photo');
  }
});

module.exports = router;

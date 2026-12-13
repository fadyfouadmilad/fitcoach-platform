const pool = require('../config/database');
const nutritionEngine = require('./nutritionEngine');

// Helper to normalize Arabic/English strings for parser matching
function normalizeText(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .trim()
    .replace(/[ةأإآ]/g, 'ا')
    .replace(/[ىي]/g, 'ي')
    .replace(/[\u064B-\u065F]/g, ''); // Remove Arabic short vowels (diacritics/harakat)
}

// Typical weight of one piece / household measure, used when a coach writes
// "3 eggs" or "1 banana" instead of grams.
const PIECE_GRAMS = [
  [/egg white|بياض/, 33],
  [/egg|بيض/, 50],
  [/banana|موز/, 120],
  [/apple|تفاح/, 180],
  [/orange|برتقال/, 150],
  [/date|تمر/, 8],
  [/potato|بطاطس|بطاطا/, 170],
  [/bread|toast|عيش|خبز/, 35],
  [/tortilla|wrap/, 45],
  [/whey|scoop|سكوب|بروتين/, 30],
  [/rice cake/, 9]
];
const MEASURE_GRAMS = [
  [/\b(tbsp|tablespoons?)\b|ملعق[ةه] كبير/, 15],
  [/\b(tsp|teaspoons?)\b|ملعق[ةه] صغير/, 5],
  [/\bcups?\b|كوب/, 150],
  [/\bscoops?\b|سكوب/, 30],
  [/\bslices?\b|شريح/, 35]
];

function parseQuantityGrams(text, food) {
  const num = text.match(/(\d+(?:\.\d+)?)\s*(kg|كيلو|g\b|gm|grams?|gr\b|جم|جرام|غ|ml|مل)?/i);
  if (!num) return 100; // no quantity written - assume a standard 100 g portion
  const value = parseFloat(num[1]);
  const unit = (num[2] || '').toLowerCase();
  if (unit === 'kg' || unit === 'كيلو') return value * 1000;
  if (unit) return value; // grams or ml (treated as grams)
  for (const [rx, g] of MEASURE_GRAMS) if (rx.test(text)) return value * g;
  const name = normalizeText(food.english_name) + ' ' + normalizeText(food.arabic_name) + ' ' + text;
  for (const [rx, g] of PIECE_GRAMS) if (rx.test(name)) return value * g;
  return value > 10 ? value : value * 100; // "2 chicken" -> 200 g, "150 rice" -> 150 g
}

// Parse ingredient text to extract food weights and match against DB foods
async function parseMealIngredients(ingredientsText, allFoods) {
  if (!ingredientsText) return null;
  const items = ingredientsText.split(/,|،|\n|\r|\+|\band\b|(?:^|\s)(?:مع|و)(?=\s)/i).map(x => x.trim()).filter(Boolean);
  const parsedItems = [];
  const sortedFoods = [...allFoods].sort((a, b) => b.english_name.length - a.english_name.length);
  
  for (const item of items) {
    const normalizedItem = normalizeText(item);
    let matchedFood = null;
    for (const food of sortedFoods) {
      const normNameEn = normalizeText(food.english_name);
      const normNameAr = normalizeText(food.arabic_name);
      if (normalizedItem.includes(normNameEn) || normalizedItem.includes(normNameAr)) {
        matchedFood = food;
        break;
      }
    }
    
    if (matchedFood) {
      const weight = parseQuantityGrams(normalizedItem, matchedFood);
      const factor = weight / 100;
      parsedItems.push({
        food_id: matchedFood.id,
        food_name: matchedFood.english_name,
        food_name_ar: matchedFood.arabic_name,
        category: matchedFood.category,
        weight_grams: weight,
        protein: parseFloat((matchedFood.protein * factor).toFixed(1)),
        carbs: parseFloat((matchedFood.carbs * factor).toFixed(1)),
        fats: parseFloat((matchedFood.fat * factor).toFixed(1)),
        calories: parseFloat((matchedFood.calories * factor).toFixed(1)),
        fiber: parseFloat((matchedFood.fiber * factor).toFixed(1)),
        sugar: parseFloat((matchedFood.sugar * factor).toFixed(1)),
        sodium: parseFloat((matchedFood.sodium * factor).toFixed(1)),
        potassium: parseFloat((matchedFood.potassium * factor).toFixed(1)),
        calcium: parseFloat((matchedFood.calcium * factor).toFixed(1)),
        iron: parseFloat((matchedFood.iron * factor).toFixed(1)),
        magnesium: parseFloat((matchedFood.magnesium * factor).toFixed(1)),
        phosphorus: parseFloat((matchedFood.phosphorus * factor).toFixed(1)),
        zinc: parseFloat((matchedFood.zinc * factor).toFixed(1)),
        vitamin_a: parseFloat((matchedFood.vitamin_a * factor).toFixed(1)),
        vitamin_b1: parseFloat((matchedFood.vitamin_b1 * factor).toFixed(1)),
        vitamin_b2: parseFloat((matchedFood.vitamin_b2 * factor).toFixed(1)),
        vitamin_b3: parseFloat((matchedFood.vitamin_b3 * factor).toFixed(1)),
        vitamin_b6: parseFloat((matchedFood.vitamin_b6 * factor).toFixed(1)),
        vitamin_b12: parseFloat((matchedFood.vitamin_b12 * factor).toFixed(1)),
        vitamin_c: parseFloat((matchedFood.vitamin_c * factor).toFixed(1)),
        vitamin_d: parseFloat((matchedFood.vitamin_d * factor).toFixed(1)),
        vitamin_e: parseFloat((matchedFood.vitamin_e * factor).toFixed(1)),
        vitamin_k: parseFloat((matchedFood.vitamin_k * factor).toFixed(1)),
        omega3: parseFloat((matchedFood.omega3 * factor).toFixed(1)),
        omega6: parseFloat((matchedFood.omega6 * factor).toFixed(1)),
        cholesterol: parseFloat((matchedFood.cholesterol * factor).toFixed(1)),
        water: parseFloat((matchedFood.water * factor).toFixed(1)),
        glycemic_index: matchedFood.glycemic_index,
        glycemic_load: parseFloat((matchedFood.glycemic_load * factor).toFixed(1))
      });
    }
  }
  
  if (parsedItems.length === 0) return null;
  
  const total = parsedItems.reduce((acc, curr) => {
    acc.protein += curr.protein;
    acc.carbs += curr.carbs;
    acc.fats += curr.fats;
    acc.calories += curr.calories;
    acc.fiber += curr.fiber;
    acc.sodium += curr.sodium;
    acc.potassium += curr.potassium;
    acc.calcium += curr.calcium;
    acc.iron += curr.iron;
    acc.magnesium += curr.magnesium;
    acc.phosphorus += curr.phosphorus;
    acc.zinc += curr.zinc;
    acc.vitamin_a += curr.vitamin_a;
    acc.vitamin_b1 += curr.vitamin_b1;
    acc.vitamin_b2 += curr.vitamin_b2;
    acc.vitamin_b3 += curr.vitamin_b3;
    acc.vitamin_b6 += curr.vitamin_b6;
    acc.vitamin_b12 += curr.vitamin_b12;
    acc.vitamin_c += curr.vitamin_c;
    acc.vitamin_d += curr.vitamin_d;
    acc.vitamin_e += curr.vitamin_e;
    acc.vitamin_k += curr.vitamin_k;
    acc.omega3 += curr.omega3;
    acc.omega6 += curr.omega6;
    acc.cholesterol += curr.cholesterol;
    acc.water += curr.water;
    return acc;
  }, {
    protein: 0, carbs: 0, fats: 0, calories: 0, fiber: 0, sodium: 0, potassium: 0,
    calcium: 0, iron: 0, magnesium: 0, phosphorus: 0, zinc: 0, vitamin_a: 0,
    vitamin_b1: 0, vitamin_b2: 0, vitamin_b3: 0, vitamin_b6: 0, vitamin_b12: 0,
    vitamin_c: 0, vitamin_d: 0, vitamin_e: 0, vitamin_k: 0, omega3: 0, omega6: 0,
    cholesterol: 0, water: 0
  });

  // Round values
  Object.keys(total).forEach(k => {
    total[k] = parseFloat(total[k].toFixed(1));
  });
  
  return {
    ingredients: parsedItems,
    total_protein: Math.round(total.protein),
    total_carbs: Math.round(total.carbs),
    total_fats: Math.round(total.fats),
    total_calories: Math.round(total.calories),
    totals: total
  };
}

const getClientDiet = async (clientId) => {
  // Get active diet plan
  let result = await pool.query(
    `SELECT * FROM diet_plans 
     WHERE client_id = $1 AND status = 'active'
     ORDER BY created_at DESC LIMIT 1`,
    [clientId]
  );

  if (result.rows.length === 0) {
    const subRes = await pool.query(
      `SELECT * FROM subscriptions WHERE client_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    if (subRes.rows.length > 0) {
      const subscription = subRes.rows[0];
      result = await pool.query(
        `SELECT * FROM diet_plans 
         WHERE (subscription_id = $1 OR id = $2) AND status = 'active'
         ORDER BY created_at DESC LIMIT 1`,
        [subscription.id, subscription.diet_plan_id]
      );
    }
  }

  if (result.rows.length === 0) {
    return null;
  }

  const plan = result.rows[0];

  const mealsResult = await pool.query(
    `SELECT * FROM diet_meals 
     WHERE diet_plan_id = $1 AND client_id = $2
     ORDER BY meal_number`,
    [plan.id, clientId]
  );

  // Macro grams per meal, read from the coach's ingredient list (e.g. "200g chicken breast").
  // Falls back to the plan's percentage split of the meal's calories.
  const foodsResult = await pool.query(
    `SELECT id, english_name, arabic_name, category, protein, carbs, fat, calories, fiber, sugar, sodium, potassium,
            calcium, iron, magnesium, phosphorus, zinc, vitamin_a, vitamin_b1, vitamin_b2, vitamin_b3, vitamin_b6,
            vitamin_b12, vitamin_c, vitamin_d, vitamin_e, vitamin_k, omega3, omega6, cholesterol, water,
            glycemic_index, glycemic_load
     FROM foods WHERE english_name NOT LIKE 'FitPack%'`
  );
  const meals = [];
  for (const m of mealsResult.rows) {
    let macros = null;
    const parsed = m.ingredients_ar ? await parseMealIngredients(m.ingredients_ar, foodsResult.rows) : null;
    if (parsed && parsed.total_calories > 0) {
      macros = { protein: parsed.total_protein, carbs: parsed.total_carbs, fats: parsed.total_fats, calories: parsed.total_calories };
    } else if (m.calories && plan.protein_percentage && plan.carbs_percentage && plan.fat_percentage) {
      macros = {
        protein: Math.round((m.calories * plan.protein_percentage) / 400),
        carbs: Math.round((m.calories * plan.carbs_percentage) / 400),
        fats: Math.round((m.calories * plan.fat_percentage) / 900),
        calories: m.calories
      };
    }
    meals.push({
      id: m.id,
      number: m.meal_number,
      name: m.meal_name_ar,
      description: m.description_ar,
      ingredients: m.ingredients_ar,
      calories: m.calories,
      macros
    });
  }

  const withMacros = meals.filter((m) => m.macros);
  const macroTotals = withMacros.length
    ? withMacros.reduce((t, m) => ({ protein: t.protein + m.macros.protein, carbs: t.carbs + m.macros.carbs, fats: t.fats + m.macros.fats }), { protein: 0, carbs: 0, fats: 0 })
    : null;
  const totalKcal = plan.total_calories || meals.reduce((s, m) => s + (m.calories || 0), 0) || null;
  // Percentages the coach set win; otherwise derive them from the meals.
  const derivedKcal = macroTotals ? macroTotals.protein * 4 + macroTotals.carbs * 4 + macroTotals.fats * 9 : 0;
  const pct = (g, k) => (derivedKcal ? Math.round((g * k * 100) / derivedKcal) : null);

  return {
    id: plan.id,
    title: plan.title_ar,
    description: plan.description_ar,
    notes: plan.notes_ar,
    total_calories: totalKcal,
    carbs_percentage: plan.carbs_percentage ?? (macroTotals ? pct(macroTotals.carbs, 4) : null),
    protein_percentage: plan.protein_percentage ?? (macroTotals ? pct(macroTotals.protein, 4) : null),
    fat_percentage: plan.fat_percentage ?? (macroTotals ? pct(macroTotals.fats, 9) : null),
    macro_grams: macroTotals,
    status: plan.status,
    meals
  };
};

const createDietForClient = async ({ coachId, clientId, title, description, totalCalories, carbsPercentage, proteinPercentage, fatPercentage, meals }) => {
  let subscriptionId = null;

  const subRes = await pool.query(
    `SELECT id FROM subscriptions WHERE client_id = $1 AND status = 'active' LIMIT 1`,
    [clientId]
  );

  if (subRes.rows.length > 0) {
    subscriptionId = subRes.rows[0].id;
  } else {
    const existingSubRes = await pool.query(
      `SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    if (existingSubRes.rows.length > 0) {
      const sub = existingSubRes.rows[0];
      let endDate = new Date(sub.end_date);
      if (endDate < new Date()) {
        endDate = new Date(Date.now() + 90*24*60*60*1000);
      }
      await pool.query(
        `UPDATE subscriptions SET status = 'active', end_date = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [endDate, sub.id]
      );
      await pool.query(
        `UPDATE users SET subscription_status = 'active', subscription_end = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [endDate, clientId]
      );
      subscriptionId = sub.id;
    } else {
      let finalCoachId = coachId;
      if (!finalCoachId) {
        const assignRes = await pool.query(
          `SELECT coach_id FROM coach_assignments WHERE player_id = $1 AND status = 'active' LIMIT 1`,
          [clientId]
        );
        if (assignRes.rows.length > 0) {
          finalCoachId = assignRes.rows[0].coach_id;
        }
      }
      
      if (!finalCoachId) {
        const anyCoachRes = await pool.query(
          `SELECT id FROM users WHERE user_type = 'coach' LIMIT 1`
        );
        if (anyCoachRes.rows.length > 0) {
          finalCoachId = anyCoachRes.rows[0].id;
        }
      }

      if (!finalCoachId) {
        throw { statusCode: 400, message: 'Client does not have an active subscription and no coach could be identified to create one.' };
      }

      const newSubRes = await pool.query(
        `INSERT INTO subscriptions (client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [clientId, finalCoachId, 'custom', 0.0, 90, new Date(), new Date(Date.now() + 90*24*60*60*1000), 'active']
      );
      await pool.query(
        `UPDATE users SET subscription_status = 'active', subscription_start = CURRENT_TIMESTAMP, subscription_end = $1, subscription_cycle = 'custom', updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [new Date(Date.now() + 90*24*60*60*1000), clientId]
      );
      subscriptionId = newSubRes.rows[0].id;
    }
  }

  const planResult = await pool.query(
    `INSERT INTO diet_plans (subscription_id, client_id, coach_id, title_ar, description_ar, total_calories, carbs_percentage, protein_percentage, fat_percentage, number_of_meals, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'active') RETURNING *`,
    [subscriptionId, clientId, coachId, title || 'خطة غذائية', description || null, totalCalories, carbsPercentage, proteinPercentage, fatPercentage, Array.isArray(meals) ? meals.length : 0]
  );

  const plan = planResult.rows[0];

  try {
    await pool.query('UPDATE subscriptions SET diet_plan_id = $1 WHERE id = $2', [plan.id, subscriptionId]);
  } catch (e) {}

  const insertedMeals = [];
  if (Array.isArray(meals) && meals.length > 0) {
    for (let i = 0; i < meals.length; i++) {
      const m = meals[i];
      const mResult = await pool.query(
        `INSERT INTO diet_meals (diet_plan_id, client_id, meal_number, meal_name_ar, description_ar, ingredients_ar, calories)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [plan.id, clientId, i + 1, m.name || m.meal_name_ar || `وجبة ${i + 1}`, m.description || m.description_ar || null, m.ingredients || m.ingredients_ar || null, m.calories ? parseInt(m.calories) : null]
      );
      insertedMeals.push(mResult.rows[0]);
    }
  }

  return { plan, meals: insertedMeals };
};

/**
 * Enhanced macro calculator parsing text for Coach dashboard view
 */
const calculateMealNutrition = async ({ ingredientsText }) => {
  const foodsResult = await pool.query('SELECT * FROM foods');
  const allFoods = foodsResult.rows;

  const parsed = await parseMealIngredients(ingredientsText, allFoods);
  if (!parsed) {
    throw { statusCode: 400, message: 'Could not parse any foods from ingredients list.' };
  }

  return parsed;
};

/**
 * AI-powered meal replacement engine
 */
const generateMealReplacements = async ({ clientId, mealId, ingredientsText, caloriesTarget, allowedFoods, language = 'en', forceFresh = false }) => {
  console.log('[DEBUG] Backend received request: generateMealReplacements for client:', clientId, 'with target calories:', caloriesTarget);
  const foodsResult = await pool.query('SELECT * FROM foods');
  const allFoods = foodsResult.rows;

  let targets = null;
  let mealType = 'lunch';

  // 1. Resolve target macros
  if (mealId) {
    // A client may only use meals from their own plan.
    const mealRes = clientId
      ? await pool.query('SELECT * FROM diet_meals WHERE id = $1 AND (client_id = $2 OR client_id IS NULL)', [mealId, clientId])
      : await pool.query('SELECT * FROM diet_meals WHERE id = $1', [mealId]);
    if (mealRes.rows.length > 0) {
      const meal = mealRes.rows[0];
      const label = String(meal.meal_name_ar || '').toLowerCase();
      if (/breakfast|فطار|إفطار|افطار/.test(label)) mealType = 'breakfast';
      else if (/dinner|عشاء|عشا/.test(label)) mealType = 'dinner';
      else if (/snack|سناك|خفيفة/.test(label)) mealType = 'snack';
      targets = await parseMealIngredients(meal.ingredients_ar, allFoods);
      
      if (!targets && meal.calories) {
        const planRes = await pool.query('SELECT * FROM diet_plans WHERE id = $1', [meal.diet_plan_id]);
        const plan = planRes.rows[0] || {};
        const pPct = plan.protein_percentage || 30;
        const cPct = plan.carbs_percentage || 40;
        const fPct = plan.fat_percentage || 30;

        targets = {
          ingredients: [],
          total_protein: Math.round((meal.calories * (pPct / 100)) / 4),
          total_carbs: Math.round((meal.calories * (cPct / 100)) / 4),
          total_fats: Math.round((meal.calories * (fPct / 100)) / 9),
          total_calories: meal.calories,
          totals: {}
        };
      }
    }
  }

  if (!targets && ingredientsText) {
    targets = await parseMealIngredients(ingredientsText, allFoods);
  }

  if (!targets && caloriesTarget) {
    targets = {
      ingredients: [],
      total_protein: Math.round((caloriesTarget * 0.3) / 4),
      total_carbs: Math.round((caloriesTarget * 0.4) / 4),
      total_fats: Math.round((caloriesTarget * 0.3) / 9),
      total_calories: parseInt(caloriesTarget),
      totals: {}
    };
  }

  if (!targets) {
    throw { statusCode: 400, message: 'Could not resolve target macros.' };
  }

  const { total_protein: targetP, total_carbs: targetC, total_fats: targetF, total_calories: targetCal } = targets;

  // 2. Resolve allowed foods list
  let finalAllowedFoods = allowedFoods;
  if (!finalAllowedFoods || finalAllowedFoods.length === 0) {
    // Deduce from original ingredients + their database substitutions
    const ingredientNames = targets.ingredients.map(i => i.food_name);
    const resolvedIds = targets.ingredients.map(i => i.food_id);
    
    const substitutesRes = await pool.query(
      `SELECT DISTINCT f.english_name 
       FROM foods f
       JOIN food_substitutions fs ON f.id = fs.substitute_food_id
       WHERE fs.food_id MEMBER OF (CAST($1 AS JSON))`,
      [resolvedIds.filter(id => id != null).map(Number)]
    );
    
    const substitutions = substitutesRes.rows.map(r => r.english_name);
    finalAllowedFoods = Array.from(new Set([...ingredientNames, ...substitutions]));
  }

  // Ensure allowed foods lists are not empty
  if (finalAllowedFoods.length === 0) {
    // Default fallback to common bodybuilding options
    finalAllowedFoods = ['Chicken Breast', 'Rice', 'Sweet Potatoes', 'Oats', 'Eggs', 'Egg Whites', 'Greek Yogurt', 'Olive Oil', 'Avocado', 'Broccoli'];
  }

  // 3. Search Cache first (unless forceFresh is active)
  if (!forceFresh) {
    // Try to find matching targets in cache (within 5% range)
    const cacheRes = await pool.query(
      `SELECT * FROM generated_recipes 
       WHERE language = $1 
         AND abs(protein_target - $2) <= $2 * 0.05
         AND abs(carbs_target - $3) <= $3 * 0.05
         AND abs(fat_target - $4) <= $4 * 0.05
       ORDER BY created_at DESC LIMIT 1`,
      [language, targetP, targetC, targetF]
    );

    if (cacheRes.rows.length > 0) {
      const cached = cacheRes.rows[0];
      // Check if allowed foods filter is respected by the cached recipe ingredients
      const recipeData = typeof cached.recipe_data === 'string' ? JSON.parse(cached.recipe_data) : cached.recipe_data;
      const recipeFoods = (recipeData?.ingredients || []).map(i => String(i.food_name || i.name || '').toLowerCase());
      const allowedLower = finalAllowedFoods.map(f => f.toLowerCase());
      
      const isAllowed = recipeFoods.every(rf => allowedLower.some(al => al.includes(rf) || rf.includes(al)));
      if (isAllowed) {
        console.log('⚡ Cache Hit! Returning cached AI recipe.');
        return {
          originalTargets: targets,
          allowedFoods: finalAllowedFoods,
          recipe: recipeData,
          cached: true
        };
      }
    }
  }

  // 4. Build the meal. Portions are solved against the food database, so the
  //    macros are exact; Gemini (when configured) only chooses foods + writes text.
  const built = await nutritionEngine.buildMeal(
    { protein: targetP, carbs: targetC, fats: targetF },
    { mealType, language, allowedFoods: finalAllowedFoods }
  );
  if (!built.ingredients.length) {
    throw { statusCode: 422, message: 'Could not build a meal for these targets.' };
  }
  const byId = new Map(allFoods.map((f) => [f.id, f]));
  const matchedIngredients = built.ingredients.map((ing) => {
    const food = byId.get(ing.food_id) || {};
    const factor = ing.grams / 100;
    const r1 = (v) => parseFloat(((parseFloat(v) || 0) * factor).toFixed(1));
    return {
      food_id: ing.food_id,
      food_name: ing.name,
      food_name_ar: ing.name_ar,
      category: ing.category,
      weight_grams: ing.grams,
      protein: ing.protein,
      carbs: ing.carbs,
      fats: ing.fats,
      calories: ing.calories,
      fiber: r1(food.fiber),
      sodium: r1(food.sodium),
      potassium: r1(food.potassium),
      calcium: r1(food.calcium),
      iron: r1(food.iron),
      magnesium: r1(food.magnesium),
      zinc: r1(food.zinc),
      vitamins: { a: r1(food.vitamin_a), c: r1(food.vitamin_c), d: r1(food.vitamin_d) }
    };
  });
  const generatedRecipe = {
    meal_name: built.meal_name,
    description: built.description,
    ingredients: matchedIngredients,
    instructions: built.instructions,
    coach_tip: built.coach_tip,
    prep_minutes: built.prep_minutes,
    source: built.source,
    accuracy: built.accuracy,
    total_protein: built.totals.protein,
    total_carbs: built.totals.carbs,
    total_fats: built.totals.fats,
    total_calories: built.totals.calories
  };

  // 6. Cache successful recipe
  const cacheInsert = await pool.query(
    `INSERT INTO generated_recipes (protein_target, carbs_target, fat_target, calories_target, allowed_foods, recipe_data, language)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [targetP, targetC, targetF, targetCal, JSON.stringify(finalAllowedFoods), JSON.stringify(generatedRecipe), language]
  );

  // 7. Log in replacement history
  if (clientId) {
    try {
      await pool.query(
        `INSERT INTO meal_history (user_id, meal_name, action, original_macros, new_macros, details)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          clientId,
          generatedRecipe.meal_name,
          'replaced',
          JSON.stringify({ protein: targetP, carbs: targetC, fat: targetF, calories: targetCal }),
          JSON.stringify({ protein: generatedRecipe.total_protein, carbs: generatedRecipe.total_carbs, fat: generatedRecipe.total_fats, calories: generatedRecipe.total_calories }),
          JSON.stringify({ generated_recipe_id: cacheInsert.rows[0].id })
        ]
      );
    } catch (historyErr) {
      console.warn('Failed to log replacement history:', historyErr);
    }
  }

  return {
    originalTargets: targets,
    allowedFoods: finalAllowedFoods,
    recipe: generatedRecipe,
    cached: false
  };
};

/**
 * Smart single substitute weight calculator
 */
const generateSingleSubstitute = async ({ foodName, weightGrams }) => {
  const foodsResult = await pool.query('SELECT * FROM foods');
  const allFoods = foodsResult.rows;

  const normalizedInput = normalizeText(foodName);
  const originalFood = allFoods.find(f => 
    normalizeText(f.english_name) === normalizedInput || 
    normalizeText(f.arabic_name) === normalizedInput
  );

  if (!originalFood) {
    throw { statusCode: 404, message: 'Ingredient not recognized' };
  }

  const weight = parseFloat(weightGrams);
  const factor = weight / 100;
  const targetP = originalFood.protein * factor;
  const targetC = originalFood.carbs * factor;
  const targetF = originalFood.fat * factor;
  const targetCal = originalFood.calories * factor;

  const categoryFoods = allFoods.filter(f => f.category === originalFood.category && f.id !== originalFood.id);
  const substitutes = [];

  for (const alt of categoryFoods) {
    let scaleFactor = 1;
    if (alt.category === 'protein' && alt.protein > 0) {
      scaleFactor = targetP / alt.protein;
    } else if (alt.category === 'carb' && alt.carbs > 0) {
      scaleFactor = targetC / alt.carbs;
    } else if (alt.category === 'fat' && alt.fat > 0) {
      scaleFactor = targetF / alt.fat;
    } else {
      scaleFactor = targetCal / alt.calories;
    }

    const calculatedWeight = Math.round(scaleFactor * 100);

    if (calculatedWeight >= 10 && calculatedWeight <= 600) {
      substitutes.push({
        food_name: alt.english_name,
        food_name_ar: alt.arabic_name,
        weight_grams: calculatedWeight,
        protein: Math.round(alt.protein * scaleFactor),
        carbs: Math.round(alt.carbs * scaleFactor),
        fats: Math.round(alt.fat * scaleFactor),
        calories: Math.round(alt.calories * scaleFactor)
      });
    }
  }

  return {
    original: {
      food_name: originalFood.english_name,
      food_name_ar: originalFood.arabic_name,
      weight_grams: weight,
      protein: Math.round(targetP),
      carbs: Math.round(targetC),
      fats: Math.round(targetF),
      calories: Math.round(targetCal)
    },
    substitutes
  };
};

/**
 * Save custom recipe or generated recipe to user favorites
 */
const saveFavoriteMeal = async ({ clientId, recipeId, generatedRecipeId, customRecipeData }) => {
  const result = await pool.query(
    `INSERT INTO favorite_recipes (user_id, recipe_id, generated_recipe_id, custom_recipe_data)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [clientId, recipeId || null, generatedRecipeId || null, customRecipeData ? JSON.stringify(customRecipeData) : null]
  );
  return result.rows[0];
};

/**
 * Fetch user favorite recipes
 */
const getFavoriteMeals = async (clientId) => {
  const result = await pool.query(
    `SELECT fr.*, gr.recipe_data as cached_recipe, r.meal_name as original_meal_name
     FROM favorite_recipes fr
     LEFT JOIN generated_recipes gr ON fr.generated_recipe_id = gr.id
     LEFT JOIN recipes r ON fr.recipe_id = r.id
     WHERE fr.user_id = $1 ORDER BY fr.created_at DESC`,
    [clientId]
  );
  
  return result.rows.map(row => {
    let mealName = '';
    let mealNameAr = '';
    let ingredients = [];
    let instructions = '';
    let calories = 0, protein = 0, carbs = 0, fats = 0;

    if (row.cached_recipe) {
      mealName = row.cached_recipe.meal_name;
      ingredients = row.cached_recipe.ingredients;
      instructions = row.cached_recipe.instructions;
      calories = row.cached_recipe.total_calories;
      protein = row.cached_recipe.total_protein;
      carbs = row.cached_recipe.total_carbs;
      fats = row.cached_recipe.total_fats;
    } else if (row.custom_recipe_data) {
      mealName = row.custom_recipe_data.meal_name;
      mealNameAr = row.custom_recipe_data.meal_name_ar;
      ingredients = row.custom_recipe_data.ingredients;
      instructions = row.custom_recipe_data.instructions || '';
      calories = row.custom_recipe_data.total_calories;
      protein = row.custom_recipe_data.total_protein;
      carbs = row.custom_recipe_data.total_carbs;
      fats = row.custom_recipe_data.total_fats;
    }

    return {
      id: row.id,
      recipe_id: row.recipe_id,
      generated_recipe_id: row.generated_recipe_id,
      meal_name: mealName,
      meal_name_ar: mealNameAr || mealName,
      ingredients,
      instructions,
      total_calories: calories,
      total_protein: protein,
      total_carbs: carbs,
      total_fats: fats,
      created_at: row.created_at
    };
  });
};

/**
 * Delete a user favorite recipe
 */
const deleteFavoriteMeal = async (id, clientId) => {
  const result = await pool.query(
    'DELETE FROM favorite_recipes WHERE id = $1 AND user_id = $2 RETURNING *',
    [id, clientId]
  );
  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'Favorite meal not found.' };
  }
  return true;
};

/**
 * Get user meal swap logs
 */
const getReplacementHistory = async (clientId) => {
  const result = await pool.query(
    `SELECT mh.*, gr.recipe_data 
     FROM meal_history mh
     LEFT JOIN generated_recipes gr ON CAST(mh.details->>'$.generated_recipe_id' AS UNSIGNED) = gr.id
     WHERE mh.user_id = $1 AND mh.action = 'replaced'
     ORDER BY mh.created_at DESC LIMIT 50`,
    [clientId]
  );
  return result.rows.map(row => {
    const data = row.recipe_data || {};
    return {
      id: row.id,
      created_at: row.created_at,
      original_meal_name: row.meal_name,
      replaced_meal_name: data.meal_name || row.meal_name,
      ingredients: data.ingredients || [],
      total_protein: row.new_macros?.protein || 0,
      total_carbs: row.new_macros?.carbs || 0,
      total_fats: row.new_macros?.fat || 0,
      total_calories: row.new_macros?.calories || 0
    };
  });
};

module.exports = {
  getClientDiet,
  createDietForClient,
  calculateMealNutrition,
  generateMealReplacements,
  generateSingleSubstitute,
  saveFavoriteMeal,
  getFavoriteMeals,
  deleteFavoriteMeal,
  getReplacementHistory
};

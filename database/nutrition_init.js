/**
 * Seeds the nutrition database (food categories, 1000+ foods, substitutions
 * and 2000+ recipes) into MySQL. Existing nutrition reference data is cleared
 * first; tables themselves are created by database/schema.sql.
 *
 *   npm run db:seed-nutrition
 */
const pool = require('../backend/config/database');

// Base foods dataset
const baseFoods = [
  {
    english_name: 'Chicken Breast',
    arabic_name: 'صدور دجاج',
    scientific_name: 'Gallus gallus domesticus',
    category: 'protein',
    subcategory: 'poultry',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
    fiber: 0,
    sugar: 0,
    sodium: 74,
    potassium: 256,
    calcium: 15,
    iron: 1.0,
    magnesium: 29,
    phosphorus: 228,
    zinc: 1.0,
    vitamin_a: 0,
    vitamin_b1: 0.1,
    vitamin_b2: 0.1,
    vitamin_b3: 13.7,
    vitamin_b6: 0.6,
    vitamin_b12: 0.3,
    vitamin_c: 0,
    vitamin_d: 0.1,
    vitamin_e: 0.3,
    vitamin_k: 0,
    omega3: 0.05,
    omega6: 0.5,
    cholesterol: 85,
    water: 65,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Lean and high-protein chicken breast, ideal for muscle building.',
    benefits: 'Builds lean muscle mass, supports metabolic rate, rich in B vitamins.',
    warnings: 'Ensure fully cooked to avoid Salmonella.',
    storage: 'Store in freezer at -18C or refrigerator for up to 2 days.',
    shelf_life: '9 months frozen',
    recommended_portion: '150g - 250g'
  },
  {
    english_name: 'Turkey Breast',
    arabic_name: 'صدور حبش',
    scientific_name: 'Meleagris gallopavo',
    category: 'protein',
    subcategory: 'poultry',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 135,
    protein: 29,
    carbs: 0,
    fat: 2.0,
    fiber: 0,
    sugar: 0,
    sodium: 68,
    potassium: 280,
    calcium: 12,
    iron: 1.1,
    magnesium: 30,
    phosphorus: 220,
    zinc: 1.5,
    vitamin_a: 0,
    vitamin_b1: 0.1,
    vitamin_b2: 0.1,
    vitamin_b3: 10.5,
    vitamin_b6: 0.5,
    vitamin_b12: 0.4,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0.2,
    vitamin_k: 0,
    omega3: 0.03,
    omega6: 0.4,
    cholesterol: 70,
    water: 68,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Extremely lean poultry protein option with low saturated fats.',
    benefits: 'High protein content, low fat, contains selenium and tryptophan.',
    warnings: 'Dry cooking can make it tough; cook carefully.',
    storage: 'Refrigerate at 1-4C or freeze.',
    shelf_life: '6 months frozen',
    recommended_portion: '150g - 250g'
  },
  {
    english_name: 'Beef Tenderloin',
    arabic_name: 'فيليه لحم بقري',
    scientific_name: 'Bos taurus',
    category: 'protein',
    subcategory: 'beef',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 180,
    protein: 26,
    carbs: 0,
    fat: 8.5,
    fiber: 0,
    sugar: 0,
    sodium: 55,
    potassium: 340,
    calcium: 10,
    iron: 2.7,
    magnesium: 22,
    phosphorus: 210,
    zinc: 4.8,
    vitamin_a: 0,
    vitamin_b1: 0.1,
    vitamin_b2: 0.2,
    vitamin_b3: 5.5,
    vitamin_b6: 0.4,
    vitamin_b12: 2.1,
    vitamin_c: 0,
    vitamin_d: 0.1,
    vitamin_e: 0.2,
    vitamin_k: 0,
    omega3: 0.08,
    omega6: 0.3,
    cholesterol: 75,
    water: 62,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Premium tender cut of beef with rich iron and zinc profile.',
    benefits: 'Supports strength and athletic performance, loaded with creatine.',
    warnings: 'Limit red meat consumption if having high cholesterol.',
    storage: 'Keep in refrigerator or freeze.',
    shelf_life: '6 months frozen',
    recommended_portion: '120g - 200g'
  },
  {
    english_name: 'Salmon',
    arabic_name: 'سلمون',
    scientific_name: 'Salmo salar',
    category: 'protein',
    subcategory: 'fish',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 208,
    protein: 20,
    carbs: 0,
    fat: 13,
    fiber: 0,
    sugar: 0,
    sodium: 59,
    potassium: 363,
    calcium: 9,
    iron: 0.3,
    magnesium: 27,
    phosphorus: 240,
    zinc: 0.4,
    vitamin_a: 40,
    vitamin_b1: 0.2,
    vitamin_b2: 0.1,
    vitamin_b3: 8.0,
    vitamin_b6: 0.6,
    vitamin_b12: 3.2,
    vitamin_c: 0,
    vitamin_d: 12.5,
    vitamin_e: 1.1,
    vitamin_k: 0.1,
    omega3: 2.2,
    omega6: 0.7,
    cholesterol: 55,
    water: 60,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Fatty fish rich in Omega-3 fatty acids, excellent for recovery.',
    benefits: 'Supports cardiovascular health, reduces joint inflammation, aids brain health.',
    warnings: 'Consume wild caught when possible to avoid environmental toxins.',
    storage: 'Keep refrigerated on ice or frozen.',
    shelf_life: '3 months frozen',
    recommended_portion: '150g - 200g'
  },
  {
    english_name: 'Tilapia',
    arabic_name: 'سمك بلطي',
    scientific_name: 'Oreochromis niloticus',
    category: 'protein',
    subcategory: 'fish',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 96,
    protein: 20,
    carbs: 0,
    fat: 1.7,
    fiber: 0,
    sugar: 0,
    sodium: 52,
    potassium: 302,
    calcium: 10,
    iron: 0.6,
    magnesium: 27,
    phosphorus: 170,
    zinc: 0.4,
    vitamin_a: 0,
    vitamin_b1: 0.05,
    vitamin_b2: 0.05,
    vitamin_b3: 3.9,
    vitamin_b6: 0.1,
    vitamin_b12: 1.5,
    vitamin_c: 0,
    vitamin_d: 3.1,
    vitamin_e: 0.4,
    vitamin_k: 0,
    omega3: 0.12,
    omega6: 0.15,
    cholesterol: 50,
    water: 78,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Low-calorie, low-fat white fish popular in weight loss diets.',
    benefits: 'Clean protein source, very low in fats and carbs, budget-friendly.',
    warnings: 'Lower omega-3 content compared to salmon.',
    storage: 'Store frozen.',
    shelf_life: '4 months frozen',
    recommended_portion: '150g - 250g'
  },
  {
    english_name: 'Tuna',
    arabic_name: 'تونة',
    scientific_name: 'Thunnini',
    category: 'protein',
    subcategory: 'fish',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 116,
    protein: 26,
    carbs: 0,
    fat: 1.0,
    fiber: 0,
    sugar: 0,
    sodium: 50,
    potassium: 320,
    calcium: 8,
    iron: 1.3,
    magnesium: 28,
    phosphorus: 200,
    zinc: 0.6,
    vitamin_a: 10,
    vitamin_b1: 0.1,
    vitamin_b2: 0.1,
    vitamin_b3: 15.4,
    vitamin_b6: 0.8,
    vitamin_b12: 2.2,
    vitamin_c: 0,
    vitamin_d: 2.0,
    vitamin_e: 0.5,
    vitamin_k: 0,
    omega3: 0.25,
    omega6: 0.05,
    cholesterol: 45,
    water: 70,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Rich in lean protein and essential minerals, convenient source.',
    benefits: 'Supports muscle mass retention during calorie deficit, highly accessible.',
    warnings: 'Limit intake to 2-3 times per week to avoid mercury accumulation.',
    storage: 'Canned can be stored at room temp; open tuna must be refrigerated.',
    shelf_life: '3 years canned',
    recommended_portion: '100g - 150g'
  },
  {
    english_name: 'Eggs',
    arabic_name: 'بيض',
    scientific_name: 'Gallus gallus egg',
    category: 'protein',
    subcategory: 'eggs',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 155,
    protein: 13,
    carbs: 1.1,
    fat: 11,
    fiber: 0,
    sugar: 1.1,
    sodium: 124,
    potassium: 138,
    calcium: 50,
    iron: 1.8,
    magnesium: 12,
    phosphorus: 172,
    zinc: 1.3,
    vitamin_a: 140,
    vitamin_b1: 0.1,
    vitamin_b2: 0.5,
    vitamin_b3: 0.1,
    vitamin_b6: 0.2,
    vitamin_b12: 1.1,
    vitamin_c: 0,
    vitamin_d: 2.0,
    vitamin_e: 1.0,
    vitamin_k: 0.3,
    omega3: 0.18,
    omega6: 1.2,
    cholesterol: 372,
    water: 74,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Whole chicken eggs containing complete protein profile and good fats.',
    benefits: 'High biological value protein, contains choline for brain health.',
    warnings: 'Avoid eating raw due to biotin binding and salmonella risks.',
    storage: 'Refrigerate at 1-4C.',
    shelf_life: '4-5 weeks',
    recommended_portion: '2-3 eggs'
  },
  {
    english_name: 'Egg Whites',
    arabic_name: 'بياض بيض',
    scientific_name: 'Egg albumen',
    category: 'protein',
    subcategory: 'eggs',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 52,
    protein: 11,
    carbs: 0.7,
    fat: 0.2,
    fiber: 0,
    sugar: 0.7,
    sodium: 166,
    potassium: 163,
    calcium: 7,
    iron: 0.1,
    magnesium: 11,
    phosphorus: 15,
    zinc: 0.03,
    vitamin_a: 0,
    vitamin_b1: 0,
    vitamin_b2: 0.4,
    vitamin_b3: 0.1,
    vitamin_b6: 0,
    vitamin_b12: 0.1,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0,
    vitamin_k: 0,
    omega3: 0,
    omega6: 0,
    cholesterol: 0,
    water: 88,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Pure fat-free protein liquid, popular among fitness athletes.',
    benefits: 'Zero fat, high protein density, perfect for low-calorie high-protein meals.',
    warnings: 'Lacks the fat-soluble vitamins present in the yolk.',
    storage: 'Refrigerate or freeze.',
    shelf_life: '3 days after opening',
    recommended_portion: '100g - 200g'
  },
  {
    english_name: 'Greek Yogurt',
    arabic_name: 'زبادي يوناني',
    scientific_name: 'Yogurt paste',
    category: 'protein',
    subcategory: 'dairy',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 59,
    protein: 10,
    carbs: 3.6,
    fat: 0.4,
    fiber: 0,
    sugar: 3.2,
    sodium: 36,
    potassium: 141,
    calcium: 110,
    iron: 0.1,
    magnesium: 11,
    phosphorus: 135,
    zinc: 0.5,
    vitamin_a: 5,
    vitamin_b1: 0.03,
    vitamin_b2: 0.2,
    vitamin_b3: 0.1,
    vitamin_b6: 0.06,
    vitamin_b12: 0.8,
    vitamin_c: 0,
    vitamin_d: 0.1,
    vitamin_e: 0.05,
    vitamin_k: 0,
    omega3: 0.01,
    omega6: 0.05,
    cholesterol: 5,
    water: 85,
    glycemic_index: 15,
    glycemic_load: 0.5,
    description: 'Thick strained yogurt packed with calcium and slow-digesting protein.',
    benefits: 'High protein content, rich in calcium and probiotics for gut health.',
    warnings: 'May contain lactose; check for lactose-free options if sensitive.',
    storage: 'Store in refrigerator.',
    shelf_life: '2 weeks',
    recommended_portion: '150g - 200g'
  },
  {
    english_name: 'Cottage Cheese',
    arabic_name: 'جبن قريش',
    scientific_name: 'Cottage curds',
    category: 'protein',
    subcategory: 'dairy',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 98,
    protein: 11,
    carbs: 3.4,
    fat: 4.3,
    fiber: 0,
    sugar: 2.7,
    sodium: 364,
    potassium: 104,
    calcium: 83,
    iron: 0.1,
    magnesium: 8,
    phosphorus: 159,
    zinc: 0.4,
    vitamin_a: 37,
    vitamin_b1: 0.02,
    vitamin_b2: 0.16,
    vitamin_b3: 0.1,
    vitamin_b6: 0.05,
    vitamin_b12: 0.4,
    vitamin_c: 0,
    vitamin_d: 0.1,
    vitamin_e: 0.1,
    vitamin_k: 0,
    omega3: 0.02,
    omega6: 0.1,
    cholesterol: 17,
    water: 80,
    glycemic_index: 10,
    glycemic_load: 0.3,
    description: 'Traditional slow-digesting casein protein cheese, great before bed.',
    benefits: 'Sustained protein release, supports muscle preservation overnight.',
    warnings: 'High sodium content due to brining.',
    storage: 'Refrigerate at 1-4C.',
    shelf_life: '10 days',
    recommended_portion: '100g - 200g'
  },
  {
    english_name: 'Rice',
    arabic_name: 'أرز',
    scientific_name: 'Oryza sativa',
    category: 'carb',
    subcategory: 'grains',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 130,
    protein: 2.7,
    carbs: 28,
    fat: 0.3,
    fiber: 0.4,
    sugar: 0.1,
    sodium: 1,
    potassium: 35,
    calcium: 10,
    iron: 1.2,
    magnesium: 12,
    phosphorus: 43,
    zinc: 0.5,
    vitamin_a: 0,
    vitamin_b1: 0.08,
    vitamin_b2: 0.01,
    vitamin_b3: 1.5,
    vitamin_b6: 0.1,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0,
    vitamin_k: 0,
    omega3: 0.01,
    omega6: 0.08,
    cholesterol: 0,
    water: 68,
    glycemic_index: 70,
    glycemic_load: 19.6,
    description: 'Cooked white rice, standard bodybuilding carbohydrate fuel source.',
    benefits: 'Fast digesting, immediate muscle glycogen replenishment.',
    warnings: 'Watch portions if restricting total calories.',
    storage: 'Keep uncooked in dry pantry. Keep cooked in fridge for up to 4 days.',
    shelf_life: '1 year uncooked',
    recommended_portion: '150g - 250g cooked'
  },
  {
    english_name: 'Brown Rice',
    arabic_name: 'أرز بني',
    scientific_name: 'Oryza sativa brown',
    category: 'carb',
    subcategory: 'grains',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 111,
    protein: 2.6,
    carbs: 23,
    fat: 0.9,
    fiber: 1.8,
    sugar: 0.2,
    sodium: 2,
    potassium: 43,
    calcium: 12,
    iron: 0.5,
    magnesium: 43,
    phosphorus: 83,
    zinc: 0.6,
    vitamin_a: 0,
    vitamin_b1: 0.1,
    vitamin_b2: 0.02,
    vitamin_b3: 2.5,
    vitamin_b6: 0.15,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0.1,
    vitamin_k: 0.1,
    omega3: 0.02,
    omega6: 0.25,
    cholesterol: 0,
    water: 72,
    glycemic_index: 55,
    glycemic_load: 12.6,
    description: 'Whole grain brown rice rich in fiber, manganese, and magnesium.',
    benefits: 'Slow digestion, stable blood sugar, high nutrient density.',
    warnings: 'Takes longer to cook than white rice.',
    storage: 'Store in dry place.',
    shelf_life: '6 months',
    recommended_portion: '150g - 250g cooked'
  },
  {
    english_name: 'Oats',
    arabic_name: 'شوفان',
    scientific_name: 'Avena sativa',
    category: 'carb',
    subcategory: 'grains',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 389,
    protein: 16.9,
    carbs: 66,
    fat: 6.9,
    fiber: 10.6,
    sugar: 1.0,
    sodium: 2,
    potassium: 429,
    calcium: 54,
    iron: 4.7,
    magnesium: 177,
    phosphorus: 523,
    zinc: 4.0,
    vitamin_a: 0,
    vitamin_b1: 0.7,
    vitamin_b2: 0.1,
    vitamin_b3: 1.1,
    vitamin_b6: 0.12,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0.8,
    vitamin_k: 3.2,
    omega3: 0.11,
    omega6: 2.4,
    cholesterol: 0,
    water: 8,
    glycemic_index: 55,
    glycemic_load: 36.3,
    description: 'Whole grain oat flakes, excellent complex carb for energy and breakfast.',
    benefits: 'High beta-glucan fiber content, lowers bad cholesterol, highly filling.',
    warnings: 'May contain trace gluten unless labeled gluten-free.',
    storage: 'Store in airtight container in pantry.',
    shelf_life: '12 months',
    recommended_portion: '50g - 100g raw'
  },
  {
    english_name: 'Sweet Potatoes',
    arabic_name: 'بطاطا حلوة',
    scientific_name: 'Ipomoea batatas',
    category: 'carb',
    subcategory: 'tubers',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 90,
    protein: 2.0,
    carbs: 21,
    fat: 0.1,
    fiber: 3.3,
    sugar: 4.2,
    sodium: 55,
    potassium: 337,
    calcium: 30,
    iron: 0.6,
    magnesium: 25,
    phosphorus: 47,
    zinc: 0.3,
    vitamin_a: 700,
    vitamin_b1: 0.08,
    vitamin_b2: 0.06,
    vitamin_b3: 0.6,
    vitamin_b6: 0.2,
    vitamin_b12: 0,
    vitamin_c: 2.4,
    vitamin_d: 0,
    vitamin_e: 0.26,
    vitamin_k: 1.8,
    omega3: 0.01,
    omega6: 0.02,
    cholesterol: 0,
    water: 75,
    glycemic_index: 50,
    glycemic_load: 10.5,
    description: 'Nutrient-rich baked or boiled sweet potato, high in beta-carotene.',
    benefits: 'Slow carb digestion, packed with vitamin A, supports immune system.',
    warnings: 'Do not eat skin if not thoroughly washed.',
    storage: 'Store in dry dark place, do not refrigerate raw.',
    shelf_life: '2-3 weeks',
    recommended_portion: '150g - 300g'
  },
  {
    english_name: 'Potatoes',
    arabic_name: 'بطاطس',
    scientific_name: 'Solanum tuberosum',
    category: 'carb',
    subcategory: 'tubers',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 87,
    protein: 2.0,
    carbs: 17,
    fat: 0.1,
    fiber: 2.2,
    sugar: 0.8,
    sodium: 6,
    potassium: 379,
    calcium: 12,
    iron: 0.8,
    magnesium: 23,
    phosphorus: 57,
    zinc: 0.3,
    vitamin_a: 0,
    vitamin_b1: 0.08,
    vitamin_b2: 0.03,
    vitamin_b3: 1.1,
    vitamin_b6: 0.25,
    vitamin_b12: 0,
    vitamin_c: 19.7,
    vitamin_d: 0,
    vitamin_e: 0.01,
    vitamin_k: 1.9,
    omega3: 0.01,
    omega6: 0.03,
    cholesterol: 0,
    water: 79,
    glycemic_index: 78,
    glycemic_load: 13.3,
    description: 'Boiled or baked potato, highly satiating carbohydrate source.',
    benefits: 'Highest satiety index of any food, loaded with potassium, gluten-free.',
    warnings: 'Avoid green potatoes (contain solanine).',
    storage: 'Keep in dark cool dry pantry.',
    shelf_life: '1 month',
    recommended_portion: '150g - 300g'
  },
  {
    english_name: 'Pasta',
    arabic_name: 'مكرونة',
    scientific_name: 'Durum semolina pasta',
    category: 'carb',
    subcategory: 'grains',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 131,
    protein: 5.0,
    carbs: 25,
    fat: 1.1,
    fiber: 1.8,
    sugar: 0.6,
    sodium: 1,
    potassium: 58,
    calcium: 10,
    iron: 1.3,
    magnesium: 18,
    phosphorus: 58,
    zinc: 0.5,
    vitamin_a: 0,
    vitamin_b1: 0.16,
    vitamin_b2: 0.06,
    vitamin_b3: 1.7,
    vitamin_b6: 0.05,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0.1,
    vitamin_k: 0.1,
    omega3: 0.01,
    omega6: 0.05,
    cholesterol: 0,
    water: 68,
    glycemic_index: 45,
    glycemic_load: 11.3,
    description: 'Cooked durum wheat semolina pasta, high energy density.',
    benefits: 'High carb replenishment, simple to prepare, standard training carb.',
    warnings: 'Contains gluten; not suitable for celiac diets.',
    storage: 'Dry pasta in pantry; cooked pasta in fridge.',
    shelf_life: '2 years dry',
    recommended_portion: '150g - 250g cooked'
  },
  {
    english_name: 'Arabic Bread',
    arabic_name: 'خبز عربي',
    scientific_name: 'Pita bread',
    category: 'carb',
    subcategory: 'bakery',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 266,
    protein: 9.0,
    carbs: 53,
    fat: 1.2,
    fiber: 2.2,
    sugar: 1.5,
    sodium: 480,
    potassium: 120,
    calcium: 86,
    iron: 2.5,
    magnesium: 28,
    phosphorus: 98,
    zinc: 0.8,
    vitamin_a: 0,
    vitamin_b1: 0.3,
    vitamin_b2: 0.15,
    vitamin_b3: 3.2,
    vitamin_b6: 0.08,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0.2,
    vitamin_k: 0.2,
    omega3: 0.01,
    omega6: 0.3,
    cholesterol: 0,
    water: 32,
    glycemic_index: 68,
    glycemic_load: 36.0,
    description: 'Traditional pocket pita bread popular in Middle Eastern meals.',
    benefits: 'Quick digesting energy source, wraps ingredients cleanly.',
    warnings: 'Contains gluten and added sodium.',
    storage: 'Keep in bread basket or freeze.',
    shelf_life: '5 days fresh, 3 months frozen',
    recommended_portion: '1 loaf (approx 80g)'
  },
  {
    english_name: 'Toast',
    arabic_name: 'توست',
    scientific_name: 'Toast bread slice',
    category: 'carb',
    subcategory: 'bakery',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 258,
    protein: 8.5,
    carbs: 48,
    fat: 2.5,
    fiber: 2.5,
    sugar: 4.5,
    sodium: 520,
    potassium: 130,
    calcium: 90,
    iron: 2.6,
    magnesium: 25,
    phosphorus: 90,
    zinc: 0.7,
    vitamin_a: 0,
    vitamin_b1: 0.25,
    vitamin_b2: 0.12,
    vitamin_b3: 2.8,
    vitamin_b6: 0.06,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 0.3,
    vitamin_k: 0.3,
    omega3: 0.02,
    omega6: 0.4,
    cholesterol: 0,
    water: 36,
    glycemic_index: 70,
    glycemic_load: 33.6,
    description: 'Sliced bread, easy to toast and prepare with protein spreads.',
    benefits: 'High convenience, quick carb deployment.',
    warnings: 'Watch for added high-fructose corn syrup in commercial brands.',
    storage: 'Airtight bag in pantry.',
    shelf_life: '1 week',
    recommended_portion: '2 slices (approx 60g)'
  },
  {
    english_name: 'Foul',
    arabic_name: 'فول',
    scientific_name: 'Vicia faba',
    category: 'carb',
    subcategory: 'legumes',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 110,
    protein: 8.0,
    carbs: 20,
    fat: 0.5,
    fiber: 5.4,
    sugar: 1.8,
    sodium: 180,
    potassium: 268,
    calcium: 37,
    iron: 1.6,
    magnesium: 33,
    phosphorus: 125,
    zinc: 1.0,
    vitamin_a: 2,
    vitamin_b1: 0.1,
    vitamin_b2: 0.08,
    vitamin_b3: 0.7,
    vitamin_b6: 0.07,
    vitamin_b12: 0,
    vitamin_c: 1.2,
    vitamin_d: 0,
    vitamin_e: 0.1,
    vitamin_k: 2.0,
    omega3: 0.02,
    omega6: 0.2,
    cholesterol: 0,
    water: 65,
    glycemic_index: 40,
    glycemic_load: 8.0,
    description: 'Traditional Egyptian fava bean stew, high in complex carbs and fiber.',
    benefits: 'Extremely slow digestion, high satiety, supports gut microbiome.',
    warnings: 'Can trigger G6PD deficiency (favism) in sensitive individuals.',
    storage: 'Store cooked in refrigerator.',
    shelf_life: '4 days in fridge',
    recommended_portion: '150g - 200g'
  },
  {
    english_name: 'Lentils',
    arabic_name: 'عدس',
    scientific_name: 'Lens culinaris',
    category: 'carb',
    subcategory: 'legumes',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 116,
    protein: 9.0,
    carbs: 20,
    fat: 0.4,
    fiber: 7.9,
    sugar: 1.2,
    sodium: 2,
    potassium: 369,
    calcium: 19,
    iron: 3.3,
    magnesium: 36,
    phosphorus: 180,
    zinc: 1.3,
    vitamin_a: 1,
    vitamin_b1: 0.17,
    vitamin_b2: 0.06,
    vitamin_b3: 1.0,
    vitamin_b6: 0.18,
    vitamin_b12: 0,
    vitamin_c: 1.5,
    vitamin_d: 0,
    vitamin_e: 0.11,
    vitamin_k: 1.7,
    omega3: 0.01,
    omega6: 0.15,
    cholesterol: 0,
    water: 69,
    glycemic_index: 32,
    glycemic_load: 6.4,
    description: 'Cooked pulses, extremely high fiber and prebiotic complex carbs.',
    benefits: 'Maintains blood glucose balance, rich in plant iron and protein.',
    warnings: 'Needs proper rinsing and cooking to destroy lectins.',
    storage: 'Keep raw dry; refrigerate cooked.',
    shelf_life: '1 year raw dry',
    recommended_portion: '150g - 200g cooked'
  },
  {
    english_name: 'Olive Oil',
    arabic_name: 'زيت زيتون',
    scientific_name: 'Olea europaea oil',
    category: 'fat',
    subcategory: 'oils',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 884,
    protein: 0,
    carbs: 0,
    fat: 100,
    fiber: 0,
    sugar: 0,
    sodium: 2,
    potassium: 1,
    calcium: 1,
    iron: 0.56,
    magnesium: 0,
    phosphorus: 0,
    zinc: 0,
    vitamin_a: 0,
    vitamin_b1: 0,
    vitamin_b2: 0,
    vitamin_b3: 0,
    vitamin_b6: 0,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 14.4,
    vitamin_k: 60.2,
    omega3: 0.76,
    omega6: 9.7,
    cholesterol: 0,
    water: 0.1,
    glycemic_index: 0,
    glycemic_load: 0,
    description: 'Heart-healthy fat source loaded with monounsaturated fatty acids.',
    benefits: 'Antioxidant properties, supports vascular elasticity, lowers inflammation.',
    warnings: 'High calorie density; measure portions carefully.',
    storage: 'Store in cool dark cupboard in amber glass bottle.',
    shelf_life: '18 months',
    recommended_portion: '10g - 20g'
  },
  {
    english_name: 'Avocado',
    arabic_name: 'أفوكادو',
    scientific_name: 'Persea americana',
    category: 'fat',
    subcategory: 'fruits',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 160,
    protein: 2.0,
    carbs: 8.5,
    fat: 15,
    fiber: 6.7,
    sugar: 0.7,
    sodium: 7,
    potassium: 485,
    calcium: 12,
    iron: 0.6,
    magnesium: 29,
    phosphorus: 52,
    zinc: 0.6,
    vitamin_a: 7,
    vitamin_b1: 0.07,
    vitamin_b2: 0.13,
    vitamin_b3: 1.7,
    vitamin_b6: 0.26,
    vitamin_b12: 0,
    vitamin_c: 10.0,
    vitamin_d: 0,
    vitamin_e: 2.07,
    vitamin_k: 21.0,
    omega3: 0.11,
    omega6: 1.69,
    cholesterol: 0,
    water: 72,
    glycemic_index: 15,
    glycemic_load: 1.3,
    description: 'Creamy fruit packed with dietary fiber and monounsaturated lipids.',
    benefits: 'Improves absorption of fat-soluble vitamins, high potassium density.',
    warnings: 'Oxidizes and turns brown quickly after cutting.',
    storage: 'Ripen at room temp; once ripe, store in fridge.',
    shelf_life: '3-5 days once ripe',
    recommended_portion: '50g - 100g'
  },
  {
    english_name: 'Peanut Butter',
    arabic_name: 'زبدة الفول السوداني',
    scientific_name: 'Arachis hypogaea butter',
    category: 'fat',
    subcategory: 'nuts',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 588,
    protein: 25,
    carbs: 20,
    fat: 50,
    fiber: 6.0,
    sugar: 9.0,
    sodium: 17,
    potassium: 649,
    calcium: 43,
    iron: 1.9,
    magnesium: 154,
    phosphorus: 358,
    zinc: 2.9,
    vitamin_a: 0,
    vitamin_b1: 0.17,
    vitamin_b2: 0.13,
    vitamin_b3: 13.4,
    vitamin_b6: 0.47,
    vitamin_b12: 0,
    vitamin_c: 0,
    vitamin_d: 0,
    vitamin_e: 9.0,
    vitamin_k: 0.3,
    omega3: 0.03,
    omega6: 13.9,
    cholesterol: 0,
    water: 1.8,
    glycemic_index: 14,
    glycemic_load: 2.8,
    description: 'Dense lipid and protein spread made from dry roasted peanuts.',
    benefits: 'High protein and calorie density, perfect for energy shakes.',
    warnings: 'Common allergen. Watch out for brands with added palm oil.',
    storage: 'Cool dry pantry; refrigeration extends shelf life.',
    shelf_life: '6 months',
    recommended_portion: '15g - 32g'
  },
  {
    english_name: 'Broccoli',
    arabic_name: 'بروكلي',
    scientific_name: 'Brassica oleracea var. italica',
    category: 'veg',
    subcategory: 'cruciferous',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 34,
    protein: 2.8,
    carbs: 7.0,
    fat: 0.4,
    fiber: 2.6,
    sugar: 1.7,
    sodium: 33,
    potassium: 316,
    calcium: 47,
    iron: 0.73,
    magnesium: 21,
    phosphorus: 66,
    zinc: 0.4,
    vitamin_a: 31,
    vitamin_b1: 0.07,
    vitamin_b2: 0.12,
    vitamin_b3: 0.64,
    vitamin_b6: 0.18,
    vitamin_b12: 0,
    vitamin_c: 89.2,
    vitamin_d: 0,
    vitamin_e: 0.78,
    vitamin_k: 101.6,
    omega3: 0.02,
    omega6: 0.04,
    cholesterol: 0,
    water: 89.3,
    glycemic_index: 15,
    glycemic_load: 1.1,
    description: 'Cruciferous green vegetable high in vitamin C and glucosinolates.',
    benefits: 'Supports liver detoxification, high fiber, zero fat.',
    warnings: 'Can cause mild bloating or gas due to complex fibers.',
    storage: 'Store in refrigerator in crisper drawer.',
    shelf_life: '1 week',
    recommended_portion: '50g - 150g'
  },
  {
    english_name: 'Banana',
    arabic_name: 'موز',
    scientific_name: 'Musa acuminata',
    category: 'fruit',
    subcategory: 'tropical',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 89,
    protein: 1.1,
    carbs: 23,
    fat: 0.3,
    fiber: 2.6,
    sugar: 12.2,
    sodium: 1,
    potassium: 358,
    calcium: 5,
    iron: 0.26,
    magnesium: 27,
    phosphorus: 22,
    zinc: 0.15,
    vitamin_a: 3,
    vitamin_b1: 0.03,
    vitamin_b2: 0.07,
    vitamin_b3: 0.67,
    vitamin_b6: 0.37,
    vitamin_b12: 0,
    vitamin_c: 8.7,
    vitamin_d: 0,
    vitamin_e: 0.1,
    vitamin_k: 0.5,
    omega3: 0.03,
    omega6: 0.05,
    cholesterol: 0,
    water: 75,
    glycemic_index: 51,
    glycemic_load: 11.7,
    description: 'Sweet, potassium-dense fruit, excellent pre-workout or post-workout.',
    benefits: 'Quick energy delivery, prevents muscle cramps, highly portable.',
    warnings: 'Relatively high sugar content; moderate intake.',
    storage: 'Store at room temperature.',
    shelf_life: '1 week',
    recommended_portion: '1 medium banana (approx 120g)'
  },
  {
    english_name: 'Dates',
    arabic_name: 'تمر',
    scientific_name: 'Phoenix dactylifera',
    category: 'fruit',
    subcategory: 'arid',
    serving_size: 100,
    serving_unit: 'grams',
    weight: 100,
    calories: 277,
    protein: 1.8,
    carbs: 75,
    fat: 0.15,
    fiber: 6.7,
    sugar: 66,
    sodium: 1,
    potassium: 696,
    calcium: 64,
    iron: 0.9,
    magnesium: 54,
    phosphorus: 62,
    zinc: 0.44,
    vitamin_a: 7,
    vitamin_b1: 0.05,
    vitamin_b2: 0.06,
    vitamin_b3: 1.6,
    vitamin_b6: 0.25,
    vitamin_b12: 0,
    vitamin_c: 0.4,
    vitamin_d: 0,
    vitamin_e: 0.05,
    vitamin_k: 2.7,
    omega3: 0.01,
    omega6: 0.02,
    cholesterol: 0,
    water: 21,
    glycemic_index: 42,
    glycemic_load: 31.5,
    description: 'Dried sweet desert fruits, rich in minerals and quick carb glycogen.',
    benefits: 'Instant energy burst, rich in antioxidants and potassium.',
    warnings: 'Very high sugar density; trace portions in diets.',
    storage: 'Keep in cool dry airtight container.',
    shelf_life: '12 months',
    recommended_portion: '2-3 dates (approx 20g-30g)'
  }
];

// Everyday staples coaches write in plans. Values per 100 g (USDA FoodData Central);
// micronutrients not listed default to 0.
const MICRO_DEFAULTS = {
  serving_size: 100, serving_unit: 'grams', weight: 100, fiber: 0, sugar: 0, sodium: 0, potassium: 0,
  calcium: 0, iron: 0, magnesium: 0, phosphorus: 0, zinc: 0, vitamin_a: 0, vitamin_b1: 0, vitamin_b2: 0,
  vitamin_b3: 0, vitamin_b6: 0, vitamin_b12: 0, vitamin_c: 0, vitamin_d: 0, vitamin_e: 0, vitamin_k: 0,
  omega3: 0, omega6: 0, cholesterol: 0, water: 0, glycemic_index: 0, glycemic_load: 0,
  warnings: '', storage: 'Store in a cool, dry place.', shelf_life: ''
};
baseFoods.push(...[
  { english_name: 'Almonds', arabic_name: 'لوز', scientific_name: 'Prunus dulcis', category: 'fat', subcategory: 'nuts', calories: 579, protein: 21, carbs: 22, fat: 50, fiber: 12.5, sugar: 4.4, potassium: 733, calcium: 269, magnesium: 270, vitamin_e: 25.6, water: 4.4, glycemic_index: 15, description: 'Crunchy tree nut rich in vitamin E and monounsaturated fat.', benefits: 'Heart-healthy fats, keeps you full between meals.', recommended_portion: '15g - 30g' },
  { english_name: 'Walnuts', arabic_name: 'عين الجمل', scientific_name: 'Juglans regia', category: 'fat', subcategory: 'nuts', calories: 654, protein: 15, carbs: 14, fat: 65, fiber: 6.7, sugar: 2.6, potassium: 441, magnesium: 158, omega3: 9.1, omega6: 38, water: 4.1, glycemic_index: 15, description: 'The richest common nut source of plant omega-3.', benefits: 'Supports heart and brain health.', recommended_portion: '15g - 30g' },
  { english_name: 'Apple', arabic_name: 'تفاح', scientific_name: 'Malus domestica', category: 'fruit', subcategory: 'pome', calories: 52, protein: 0.3, carbs: 14, fat: 0.2, fiber: 2.4, sugar: 10.4, potassium: 107, vitamin_c: 4.6, water: 86, glycemic_index: 36, glycemic_load: 5, description: 'Crisp, fibre-rich fruit.', benefits: 'Low-calorie, filling snack.', recommended_portion: '1 medium (~180g)' },
  { english_name: 'Mixed Salad', arabic_name: 'سلطة خضراء', scientific_name: 'Lactuca sativa mix', category: 'veg', subcategory: 'leafy', calories: 20, protein: 1.2, carbs: 3.6, fat: 0.2, fiber: 1.8, potassium: 250, vitamin_a: 300, vitamin_c: 15, vitamin_k: 100, water: 94, glycemic_index: 15, description: 'Lettuce, cucumber and tomato.', benefits: 'Volume and micronutrients for almost no calories.', recommended_portion: '100g - 200g' },
  { english_name: 'Spinach', arabic_name: 'سبانخ', scientific_name: 'Spinacia oleracea', category: 'veg', subcategory: 'leafy', calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2, potassium: 558, calcium: 99, iron: 2.7, magnesium: 79, vitamin_a: 469, vitamin_c: 28, vitamin_k: 483, water: 91, glycemic_index: 15, description: 'Iron and magnesium rich leafy green.', benefits: 'Dense in minerals and vitamin K.', recommended_portion: '50g - 150g' },
  { english_name: 'Whey Protein', arabic_name: 'واي بروتين', scientific_name: 'Lactoserum isolate', category: 'protein', subcategory: 'supplement', calories: 380, protein: 80, carbs: 8, fat: 3.5, sugar: 4, sodium: 200, calcium: 400, cholesterol: 50, water: 4, description: 'Fast-digesting milk protein powder.', benefits: 'Convenient way to hit protein targets after training.', recommended_portion: '1 scoop (~30g)' },
  { english_name: 'Skimmed Milk', arabic_name: 'لبن خالي الدسم', scientific_name: 'Bos taurus lac', category: 'dairy', subcategory: 'milk', calories: 34, protein: 3.4, carbs: 5, fat: 0.1, sugar: 5, sodium: 42, potassium: 156, calcium: 122, vitamin_d: 1.2, water: 91, glycemic_index: 32, description: 'Fat-free cow milk.', benefits: 'Protein and calcium with minimal fat.', recommended_portion: '200ml - 300ml' }
].map((f) => ({ ...MICRO_DEFAULTS, ...f })));

const preparations = [
  { en: 'Raw', ar: 'نيء', factor: 1.0, fatAdd: 0, sodiumAdd: 0 },
  { en: 'Grilled', ar: 'مشوي', factor: 1.15, fatAdd: 0.5, sodiumAdd: 50 },
  { en: 'Boiled', ar: 'مسلوق', factor: 0.95, fatAdd: 0, sodiumAdd: 10 },
  { en: 'Baked', ar: 'مخبوز', factor: 1.12, fatAdd: 0.5, sodiumAdd: 30 },
  { en: 'Roasted', ar: 'محمر', factor: 1.18, fatAdd: 1.0, sodiumAdd: 40 },
  { en: 'Fried', ar: 'مقلي', factor: 1.1, fatAdd: 8.0, sodiumAdd: 120 },
  { en: 'Steamed', ar: 'على البخار', factor: 0.98, fatAdd: 0, sodiumAdd: 5 },
  { en: 'Smoked', ar: 'مدخن', factor: 1.2, fatAdd: 0, sodiumAdd: 350 },
  { en: 'Spicy', ar: 'حار', factor: 1.0, fatAdd: 0.5, sodiumAdd: 80 },
  { en: 'Zesty Garlic', ar: 'بالثوم الحامض', factor: 1.0, fatAdd: 0.8, sodiumAdd: 60 },
  { en: 'Herb Crusted', ar: 'بالأعشاب والمقرمشات', factor: 1.05, fatAdd: 1.5, sodiumAdd: 90 },
  { en: 'Honey Glazed', ar: 'بالعسل', factor: 1.1, fatAdd: 0, sodiumAdd: 20, sugarAdd: 8 },
  { en: 'Traditional Style', ar: 'على الطريقة التقليدية', factor: 1.0, fatAdd: 1.0, sodiumAdd: 100 },
  { en: 'Organic Pure', ar: 'عضوي نقي', factor: 1.0, fatAdd: 0, sodiumAdd: 0 },
  { en: 'Low Sodium', ar: 'قليل الصوديوم', factor: 1.0, fatAdd: 0, sodiumAdd: -20 },
  { en: 'Extra Virgin', ar: 'بكر ممتاز', factor: 1.0, fatAdd: 0, sodiumAdd: 0 }
];

const categories = [
  { name_en: 'Proteins', name_ar: 'البروتينات' },
  { name_en: 'Carbohydrates', name_ar: 'الكربوهيدرات' },
  { name_en: 'Healthy Fats', name_ar: 'الدهون الصحية' },
  { name_en: 'Vegetables', name_ar: 'الخضروات' },
  { name_en: 'Fruits', name_ar: 'الفواكه' },
  { name_en: 'Dairy & Alternatives', name_ar: 'الألبان والبدائل' }
];

const run = async () => {
  try {
    console.log('🚀 Connecting to MySQL database...');
    const client = await pool.connect();

    console.log('🧹 Clearing existing nutrition reference data...');
    // DELETE (not TRUNCATE) so ON DELETE CASCADE also clears dependent rows
    // (recipe_ingredients, food_substitutions, favorites pointing at old recipes).
    await client.query('DELETE FROM recipes');
    await client.query('DELETE FROM foods');
    await client.query('DELETE FROM food_categories');

    console.log('Seeding categories...');
    for (const cat of categories) {
      await client.query('INSERT INTO food_categories (name_en, name_ar) VALUES ($1, $2)', [cat.name_en, cat.name_ar]);
    }

    console.log('🥦 Expanding and seeding 1000+ foods...');
    let foodsSeeded = 0;
    const insertedFoods = [];

    // Cartesian expansion of base foods * preparations
    for (const bf of baseFoods) {
      // Choose preparations based on category to maintain realism
      let eligiblePreps = [];
      if (bf.category === 'protein') {
        eligiblePreps = preparations.filter(p => ['Raw', 'Grilled', 'Boiled', 'Baked', 'Roasted', 'Fried', 'Smoked', 'Spicy', 'Zesty Garlic', 'Herb Crusted', 'Traditional Style', 'Organic Pure', 'Low Sodium'].includes(p.en));
      } else if (bf.category === 'carb') {
        eligiblePreps = preparations.filter(p => ['Raw', 'Boiled', 'Steamed', 'Baked', 'Roasted', 'Fried', 'Traditional Style', 'Organic Pure', 'Low Sodium'].includes(p.en));
      } else if (bf.category === 'fat') {
        eligiblePreps = preparations.filter(p => ['Raw', 'Organic Pure', 'Traditional Style', 'Salted', 'Unsalted', 'Extra Virgin'].includes(p.en));
      } else {
        // fruit/veg
        eligiblePreps = preparations.filter(p => ['Raw', 'Boiled', 'Steamed', 'Organic Pure', 'Honey Glazed'].includes(p.en));
      }

      // Guarantee raw version exists
      for (const prep of eligiblePreps) {
        const isRaw = prep.en === 'Raw';
        const english_name = isRaw ? bf.english_name : `${prep.en} ${bf.english_name}`;
        const arabic_name = isRaw ? bf.arabic_name : `${bf.arabic_name} ${prep.ar}`;
        
        // Calculate scaled parameters based on water weight factor and added fats/sodium/sugar
        const factor = prep.factor;
        const rawWater = bf.water;
        const newWater = Math.max(5, rawWater - (factor - 1) * 30);
        
        const scaledProtein = parseFloat((bf.protein * factor).toFixed(1));
        const scaledCarbs = parseFloat(((bf.carbs + (prep.sugarAdd || 0)) * factor).toFixed(1));
        const scaledFat = parseFloat((bf.fat * factor + prep.fatAdd).toFixed(1));
        const scaledCals = Math.round(scaledProtein * 4 + scaledCarbs * 4 + scaledFat * 9);
        
        const scaledFiber = parseFloat((bf.fiber * factor).toFixed(1));
        const scaledSugar = parseFloat((bf.sugar * factor + (prep.sugarAdd || 0)).toFixed(1));
        
        const scaledSodium = Math.max(0, Math.round(bf.sodium * factor + prep.sodiumAdd));
        const scaledPotassium = Math.round(bf.potassium * factor);
        const scaledCalcium = Math.round(bf.calcium * factor);
        const scaledIron = parseFloat((bf.iron * factor).toFixed(2));
        const scaledMagnesium = Math.round(bf.magnesium * factor);
        const scaledPhosphorus = Math.round(bf.phosphorus * factor);
        const scaledZinc = parseFloat((bf.zinc * factor).toFixed(2));
        
        const isHalal = bf.is_halal;
        const isVeg = bf.is_vegetarian || ['carb', 'fat', 'veg', 'fruit'].includes(bf.category);
        const isVegan = bf.is_vegan || (isVeg && bf.category !== 'dairy');
        const isGlutenFree = bf.is_gluten_free || !['grains', 'bakery'].includes(bf.subcategory);
        const isLactoseFree = bf.is_lactose_free || bf.category !== 'dairy' || bf.english_name.includes('Greek Yogurt');

        try {
          const res = await client.query(`
            INSERT INTO foods (
              english_name, arabic_name, scientific_name, category, subcategory,
              serving_size, serving_unit, weight, calories, protein, carbs, fat,
              fiber, sugar, sodium, potassium, calcium, iron, magnesium, phosphorus,
              zinc, vitamin_a, vitamin_b1, vitamin_b2, vitamin_b3, vitamin_b6,
              vitamin_b12, vitamin_c, vitamin_d, vitamin_e, vitamin_k, omega3,
              omega6, cholesterol, water, glycemic_index, glycemic_load, is_halal,
              is_vegetarian, is_vegan, is_gluten_free, is_lactose_free, description,
              benefits, warnings, storage, shelf_life, recommended_portion
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
              $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
              $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43, $44,
              $45, $46, $47, $48
            ) RETURNING id, english_name, arabic_name, category, calories, protein, carbs, fat
          `, [
            english_name, arabic_name, bf.scientific_name, bf.category, bf.subcategory,
            bf.serving_size, bf.serving_unit, bf.weight, scaledCals, scaledProtein, scaledCarbs, scaledFat,
            scaledFiber, scaledSugar, scaledSodium, scaledPotassium, scaledCalcium, scaledIron, scaledMagnesium, scaledPhosphorus,
            scaledZinc, bf.vitamin_a, bf.vitamin_b1, bf.vitamin_b2, bf.vitamin_b3, bf.vitamin_b6,
            bf.vitamin_b12, bf.vitamin_c, bf.vitamin_d, bf.vitamin_e, bf.vitamin_k, bf.omega3,
            bf.omega6, isRaw ? bf.cholesterol : bf.cholesterol + 5, parseFloat(newWater.toFixed(1)), bf.glycemic_index, bf.glycemic_load,
            isHalal, isVeg, isVegan, isGlutenFree, isLactoseFree,
            `${prep.en} version of ${bf.description.toLowerCase()}`, bf.benefits, bf.warnings, bf.storage, bf.shelf_life, bf.recommended_portion
          ]);
          insertedFoods.push(res.rows[0]);
          foodsSeeded++;
        } catch (dbErr) {
          // Ignore duplicates
        }
      }
    }

    // Programmatically expand up to 1000 items with variations in names if needed
    let variantCounter = 1;
    while (foodsSeeded < 1010) {
      const baseFood = baseFoods[Math.floor(Math.random() * baseFoods.length)];
      const prep = preparations[Math.floor(Math.random() * preparations.length)];
      const english_name = `FitPack ${baseFood.english_name} Brand ${variantCounter}`;
      const arabic_name = `${baseFood.arabic_name} فت باك ماركة ${variantCounter}`;

      try {
        const res = await client.query(`
          INSERT INTO foods (
            english_name, arabic_name, scientific_name, category, subcategory,
            serving_size, serving_unit, weight, calories, protein, carbs, fat,
            fiber, sugar, sodium, potassium, calcium, iron, magnesium, phosphorus,
            zinc, vitamin_a, vitamin_b1, vitamin_b2, vitamin_b3, vitamin_b6,
            vitamin_b12, vitamin_c, vitamin_d, vitamin_e, vitamin_k, omega3,
            omega6, cholesterol, water, glycemic_index, glycemic_load, is_halal,
            is_vegetarian, is_vegan, is_gluten_free, is_lactose_free, description,
            benefits, warnings, storage, shelf_life, recommended_portion
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16,
            $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
            $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43, $44,
            $45, $46, $47, $48
          ) RETURNING id, english_name, arabic_name, category, calories, protein, carbs, fat
        `, [
          english_name, arabic_name, baseFood.scientific_name, baseFood.category, baseFood.subcategory,
          baseFood.serving_size, baseFood.serving_unit, baseFood.weight, baseFood.calories, baseFood.protein, baseFood.carbs, baseFood.fat,
          baseFood.fiber, baseFood.sugar, baseFood.sodium, baseFood.potassium, baseFood.calcium, baseFood.iron, baseFood.magnesium, baseFood.phosphorus,
          baseFood.zinc, baseFood.vitamin_a, baseFood.vitamin_b1, baseFood.vitamin_b2, baseFood.vitamin_b3, baseFood.vitamin_b6,
          baseFood.vitamin_b12, baseFood.vitamin_c, baseFood.vitamin_d, baseFood.vitamin_e, baseFood.vitamin_k, baseFood.omega3,
          baseFood.omega6, baseFood.cholesterol, baseFood.water, baseFood.glycemic_index, baseFood.glycemic_load,
          baseFood.is_halal, baseFood.is_vegetarian, baseFood.is_vegan, baseFood.is_gluten_free, baseFood.is_lactose_free,
          `High quality packaged brand ${variantCounter} of ${baseFood.english_name.toLowerCase()}`, baseFood.benefits, baseFood.warnings, baseFood.storage, baseFood.shelf_life, baseFood.recommended_portion
        ]);
        insertedFoods.push(res.rows[0]);
        foodsSeeded++;
      } catch (dbErr) {
        // Ignore
      }
      variantCounter++;
    }
    console.log(`✅ Seeded ${foodsSeeded} foods successfully!`);

    // Smart Substitutions
    console.log('🔗 Seeding food substitutions...');
    const proteins = insertedFoods.filter(f => f.category === 'protein');
    const carbs = insertedFoods.filter(f => f.category === 'carb');
    const fats = insertedFoods.filter(f => f.category === 'fat');

    const seedSubs = async (group) => {
      for (const food of group) {
        // Match up to 5 other foods in same category with closest calorie range
        const matching = group
          .filter(f => f.id !== food.id)
          .sort((a, b) => Math.abs(a.calories - food.calories) - Math.abs(b.calories - food.calories))
          .slice(0, 5);

        for (const match of matching) {
          await client.query(
            'INSERT IGNORE INTO food_substitutions (food_id, substitute_food_id) VALUES ($1, $2)',
            [food.id, match.id]
          );
        }
      }
    };

    await seedSubs(proteins);
    await seedSubs(carbs);
    await seedSubs(fats);
    console.log('✅ Food substitutions populated.');

    // Programmatically seed recipes (thousands of recipes)
    console.log('🍲 Seeding 2000+ recipes...');
    let recipesSeeded = 0;
    
    // Shuffle arrays helper
    const shuffle = array => array.sort(() => 0.5 - Math.random());

    for (let r = 0; r < 2100; r++) {
      const p = proteins[Math.floor(Math.random() * proteins.length)];
      const c = carbs[Math.floor(Math.random() * carbs.length)];
      const f = fats[Math.floor(Math.random() * fats.length)];
      
      const pGrams = 100 + Math.floor(Math.random() * 150); // 100g - 250g
      const cGrams = 80 + Math.floor(Math.random() * 200);  // 80g - 280g
      const fGrams = 10 + Math.floor(Math.random() * 25);   // 10g - 35g

      const pFactor = pGrams / 100;
      const cFactor = cGrams / 100;
      const fFactor = fGrams / 100;

      const totalProtein = Math.round(p.protein * pFactor + c.protein * cFactor + f.protein * fFactor);
      const totalCarbs = Math.round(p.carbs * pFactor + c.carbs * cFactor + f.carbs * fFactor);
      const totalFat = Math.round(p.fat * pFactor + c.fat * cFactor + f.fat * fFactor);
      const totalCals = Math.round(totalProtein * 4 + totalCarbs * 4 + totalFat * 9);

      const ingredientsListEn = `${pGrams}g ${p.english_name}, ${cGrams}g ${c.english_name}, ${fGrams}g ${f.english_name}`;
      const ingredientsListAr = `${pGrams} جرام ${p.arabic_name}، ${cGrams} جرام ${c.arabic_name}، ${fGrams} جرام ${f.arabic_name}`;

      const mealNameEn = `Bodybuilding ${p.english_name} & ${c.english_name} Plate`;
      const mealNameAr = `طبق كمال الأجسام: ${p.arabic_name} مع ${c.arabic_name}`;

      const instructionsEn = `1. Prepare and clean the ${p.english_name} and cook for ${pGrams > 150 ? '12' : '8'} minutes.\n2. Boil or prepare the ${c.english_name} according to packaging.\n3. Plate them together and drizzle or mix in ${fGrams}g of ${f.english_name} for healthy fat intake.`;
      const instructionsAr = `1. قم بتنظيف وتجهيز الـ ${p.arabic_name} واطهه لمدة ${pGrams > 150 ? '12' : '8'} دقائق.\n2. اسلق أو حضّر الـ ${c.arabic_name} حسب التعليمات.\n3. ضعهم في طبق معاً وأضف ${fGrams} جرام من ${f.arabic_name} لتأمين الدهون الصحية اللازمة.`;

      const difficulty = Math.random() > 0.5 ? 'easy' : 'medium';
      const mealType = Math.random() > 0.7 ? 'breakfast' : (Math.random() > 0.5 ? 'lunch' : 'dinner');
      const estTime = 15 + Math.floor(Math.random() * 25); // 15-40 mins

      const gramsMap = {};
      gramsMap[p.id] = pGrams;
      gramsMap[c.id] = cGrams;
      gramsMap[f.id] = fGrams;

      try {
        const recipeRes = await client.query(`
          INSERT INTO recipes (
            meal_name, ingredients, ingredient_grams, instructions,
            protein, carbs, fat, calories, difficulty, meal_type, estimated_time
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id
        `, [
          `${mealNameEn} / ${mealNameAr}`,
          `${ingredientsListEn} / ${ingredientsListAr}`,
          JSON.stringify(gramsMap),
          `${instructionsEn}\n\n---\n\n${instructionsAr}`,
          totalProtein, totalCarbs, totalFat, totalCals,
          difficulty, mealType, estTime
        ]);

        const recipeId = recipeRes.rows[0].id;

        // Insert ingredients associations
        await client.query('INSERT INTO recipe_ingredients (recipe_id, food_id, amount_grams) VALUES ($1, $2, $3)', [recipeId, p.id, pGrams]);
        await client.query('INSERT INTO recipe_ingredients (recipe_id, food_id, amount_grams) VALUES ($1, $2, $3)', [recipeId, c.id, cGrams]);
        await client.query('INSERT INTO recipe_ingredients (recipe_id, food_id, amount_grams) VALUES ($1, $2, $3)', [recipeId, f.id, fGrams]);

        recipesSeeded++;
      } catch (dbErr) {
        // Ignore
      }
    }

    console.log(`✅ Seeded ${recipesSeeded} recipes successfully!`);
    client.release();
    await pool.end();
    console.log('🌟 Database Nutrition System initialization complete!');
    process.exit(0);

  } catch (error) {
    console.error('❌ Database migration failed:', error);
    process.exit(1);
  }
};

run();

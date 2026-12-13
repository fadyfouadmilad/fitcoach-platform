const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/roleAuth');
const dietService = require('../services/dietService');
const { requireAiEnabled } = require('./ai');

/**
 * POST /api/meal-replacement/generate
 * Maps to the AI generation service
 */
router.post('/generate', [authMiddleware, requireAiEnabled], async (req, res) => {
  try {
    const clientId = req.user.id;
    const { mealId, mealName, ingredientsText, caloriesTarget, allowedFoods, forceFresh } = req.body;
    const language = req.headers['x-language'] || req.headers['accept-language'] || 'en';

    const data = await dietService.generateMealReplacements({
      clientId,
      mealId,
      ingredientsText: ingredientsText || mealName,
      caloriesTarget,
      allowedFoods,
      language,
      forceFresh
    });

    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Error generating meal replacements:', error);
    res.status(error.statusCode || 500).json({ 
      success: false, 
      message: error.message || 'Failed to generate meal replacements' 
    });
  }
});

/**
 * POST /api/meal-replacement/generate-single
 */
router.post('/generate-single', [authMiddleware, requireAiEnabled], async (req, res) => {
  try {
    const { foodName, weightGrams } = req.body;
    const data = await dietService.generateSingleSubstitute({ foodName, weightGrams });
    res.json({
      success: true,
      data
    });
  } catch (error) {
    console.error('Error generating single substitute:', error);
    res.status(error.statusCode || 500).json({ 
      success: false, 
      message: error.message || 'Failed to generate single substitute' 
    });
  }
});

/**
 * POST /api/meal-replacement/favorites
 */
router.post('/favorites', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const { recipeId, generatedRecipeId, customRecipeData, mealName, mealNameAr, ingredients, totalCalories, totalProtein, totalCarbs, totalFats } = req.body;

    let payload = { clientId, recipeId, generatedRecipeId, customRecipeData };

    if (!recipeId && !generatedRecipeId && !customRecipeData && mealName) {
      payload.customRecipeData = {
        meal_name: mealName,
        meal_name_ar: mealNameAr,
        ingredients,
        total_calories: totalCalories,
        total_protein: totalProtein,
        total_carbs: totalCarbs,
        total_fats: totalFats
      };
    }

    const data = await dietService.saveFavoriteMeal(payload);
    res.status(201).json({
      success: true,
      message: 'Meal saved to favorites',
      data
    });
  } catch (error) {
    console.error('Error saving favorite meal:', error);
    res.status(500).json({ success: false, message: 'Failed to save favorite meal' });
  }
});

/**
 * GET /api/meal-replacement/favorites
 */
router.get('/favorites', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const data = await dietService.getFavoriteMeals(clientId);
    res.json({
      success: true,
      data: { favorites: data }
    });
  } catch (error) {
    console.error('Error fetching favorites:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch favorites' });
  }
});

/**
 * DELETE /api/meal-replacement/favorites/:id
 */
router.delete('/favorites/:id', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const { id } = req.params;
    await dietService.deleteFavoriteMeal(id, clientId);
    res.json({ success: true, message: 'Favorite meal deleted successfully' });
  } catch (error) {
    console.error('Error deleting favorite meal:', error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || 'Server error' });
  }
});

/**
 * GET /api/meal-replacement/history
 */
router.get('/history', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const data = await dietService.getReplacementHistory(clientId);
    res.json({
      success: true,
      data: { history: data }
    });
  } catch (error) {
    console.error('Error fetching history:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch history' });
  }
});

module.exports = router;

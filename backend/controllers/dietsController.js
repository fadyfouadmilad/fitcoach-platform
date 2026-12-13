const dietService = require('../services/dietService');
const { sendSuccess, sendError } = require('../utils/response');

const getMyDiet = async (req, res) => {
  try {
    const clientId = req.user.id;
    const plan = await dietService.getClientDiet(clientId);
    return sendSuccess(res, plan, 'Diet plan retrieved successfully');
  } catch (error) {
    console.error('Controller getMyDiet error:', error);
    return sendError(res, 'Failed to retrieve diet plan', 500);
  }
};

const getClientDiet = async (req, res) => {
  try {
    const { clientId } = req.params;
    const plan = await dietService.getClientDiet(clientId);
    return sendSuccess(res, plan, 'Client diet plan retrieved successfully');
  } catch (error) {
    console.error('Controller getClientDiet error:', error);
    return sendError(res, 'Failed to fetch client diet plan', 500);
  }
};

const createDietForClient = async (req, res) => {
  try {
    const coachId = req.user.id;
    const { clientId } = req.params;
    const { 
      title, title_ar,
      description, description_ar,
      totalCalories, total_calories,
      carbsPercentage, carbs_percentage,
      proteinPercentage, protein_percentage,
      fatPercentage, fat_percentage,
      meals 
    } = req.body;

    const data = await dietService.createDietForClient({
      coachId,
      clientId,
      title: title || title_ar,
      description: description || description_ar,
      totalCalories: totalCalories || total_calories,
      carbsPercentage: carbsPercentage || carbs_percentage,
      proteinPercentage: proteinPercentage || protein_percentage,
      fatPercentage: fatPercentage || fat_percentage,
      meals
    });

    return sendSuccess(res, data, 'Diet plan assigned successfully', 201);
  } catch (error) {
    console.error('Controller createDietForClient error:', error);
    return sendError(res, error.message || 'Failed to assign diet plan', error.statusCode || 500);
  }
};

const generateMealReplacements = async (req, res) => {
  try {
    const clientId = req.user.id;
    const { mealId, ingredientsText, caloriesTarget, allowedFoods, forceFresh } = req.body;
    const language = req.headers['x-language'] || req.headers['accept-language'] || 'en';

    const data = await dietService.generateMealReplacements({
      clientId,
      mealId,
      ingredientsText,
      caloriesTarget,
      allowedFoods,
      language,
      forceFresh
    });

    return sendSuccess(res, data, 'Meal replacements generated successfully');
  } catch (error) {
    console.error('Controller generateMealReplacements error:', error);
    return sendError(res, error.message || 'Failed to generate replacements', error.statusCode || 500);
  }
};

const generateSingleSubstitute = async (req, res) => {
  try {
    const { foodName, weightGrams } = req.body;
    const data = await dietService.generateSingleSubstitute({ foodName, weightGrams });
    return sendSuccess(res, data, 'Single substitute calculated successfully');
  } catch (error) {
    console.error('Controller generateSingleSubstitute error:', error);
    return sendError(res, error.message || 'Failed to calculate substitute', error.statusCode || 500);
  }
};

const saveFavoriteMeal = async (req, res) => {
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
    return sendSuccess(res, data, 'Meal saved to favorites', 201);
  } catch (error) {
    console.error('Controller saveFavoriteMeal error:', error);
    return sendError(res, 'Failed to save favorite meal', 500);
  }
};

const getFavoriteMeals = async (req, res) => {
  try {
    const clientId = req.user.id;
    const data = await dietService.getFavoriteMeals(clientId);
    return sendSuccess(res, { favorites: data }, 'Favorite meals retrieved successfully');
  } catch (error) {
    console.error('Controller getFavoriteMeals error:', error);
    return sendError(res, 'Failed to retrieve favorite meals', 500);
  }
};

const deleteFavoriteMeal = async (req, res) => {
  try {
    const clientId = req.user.id;
    const { id } = req.params;

    await dietService.deleteFavoriteMeal(id, clientId);
    return sendSuccess(res, null, 'Favorite meal deleted successfully');
  } catch (error) {
    console.error('Controller deleteFavoriteMeal error:', error);
    return sendError(res, error.message || 'Failed to delete favorite meal', error.statusCode || 500);
  }
};

const getReplacementHistory = async (req, res) => {
  try {
    const clientId = req.user.id;
    const data = await dietService.getReplacementHistory(clientId);
    return sendSuccess(res, { history: data }, 'Replacement history retrieved successfully');
  } catch (error) {
    console.error('Controller getReplacementHistory error:', error);
    return sendError(res, 'Failed to retrieve replacement history', 500);
  }
};

const calculateMealNutrition = async (req, res) => {
  try {
    const { ingredientsText } = req.body;
    const data = await dietService.calculateMealNutrition({ ingredientsText });
    return sendSuccess(res, data, 'Meal nutrition calculated successfully');
  } catch (error) {
    console.error('Controller calculateMealNutrition error:', error);
    return sendError(res, error.message || 'Failed to calculate nutrition', error.statusCode || 500);
  }
};

module.exports = {
  getMyDiet,
  getClientDiet,
  createDietForClient,
  generateMealReplacements,
  generateSingleSubstitute,
  saveFavoriteMeal,
  getFavoriteMeals,
  deleteFavoriteMeal,
  getReplacementHistory,
  calculateMealNutrition
};

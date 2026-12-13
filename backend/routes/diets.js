const express = require('express');
const router = express.Router();
const dietsController = require('../controllers/dietsController');
const { requireAiEnabled } = require('./ai');
const { authMiddleware, coachMiddleware, checkCoachPlayerAccess } = require('../middleware/roleAuth');

// Client diet plan endpoints
router.get('/my', authMiddleware, dietsController.getMyDiet);

// Coach diet endpoints
router.get('/client/:clientId', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], dietsController.getClientDiet);
router.post('/client/:clientId', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], dietsController.createDietForClient);

// Meal replacements (AI-style local solver)
router.post('/replace', [authMiddleware, requireAiEnabled], dietsController.generateMealReplacements);
router.post('/replace-single', [authMiddleware, requireAiEnabled], dietsController.generateSingleSubstitute);
router.post('/favorites', authMiddleware, dietsController.saveFavoriteMeal);
router.get('/favorites', authMiddleware, dietsController.getFavoriteMeals);
router.delete('/favorites/:id', authMiddleware, dietsController.deleteFavoriteMeal);
router.get('/history', authMiddleware, dietsController.getReplacementHistory);
router.post('/calculate', authMiddleware, dietsController.calculateMealNutrition);

module.exports = router;

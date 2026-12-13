const express = require('express');
const router = express.Router();
const workoutsController = require('../controllers/workoutsController');
const { authMiddleware, coachMiddleware, checkCoachPlayerAccess } = require('../middleware/roleAuth');

// Client endpoints
router.get('/my', authMiddleware, workoutsController.getMyWorkout);
router.post('/exercises/:exerciseId/complete', authMiddleware, workoutsController.completeExercise);
router.post('/complete', authMiddleware, workoutsController.completeWorkout);
router.get('/history', authMiddleware, workoutsController.getWorkoutHistory);

// Coach endpoints
router.get('/client/:clientId', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], workoutsController.getWorkoutsForClient);
router.post('/client/:clientId', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], workoutsController.createWorkoutForClient);

module.exports = router;

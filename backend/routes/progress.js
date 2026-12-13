const express = require('express');
const router = express.Router();
const progressController = require('../controllers/progressController');
const { authMiddleware, coachMiddleware, checkCoachPlayerAccess } = require('../middleware/roleAuth');

// A client may only see / edit their own data; the coach can access everyone.
const selfOrCoach = (req, res, next) => {
  const captain = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
  if (String(req.user?.email || '').toLowerCase() === captain || String(req.user?.id) === String(req.params.clientId)) return next();
  return res.status(403).json({ success: false, message: 'You can only access your own data' });
};

// Client home screen summary (subscription, coach notes, weight trend, training week)
router.get('/me/overview', authMiddleware, progressController.getMyOverview);

// Weight logging endpoints
router.get('/weight/:clientId', [authMiddleware, selfOrCoach], progressController.getWeightHistory);
router.post('/weight', authMiddleware, progressController.logWeight);

// Profile detail endpoints
router.get('/profile/:clientId', [authMiddleware, selfOrCoach], progressController.getClientProfile);
router.put('/profile/:clientId', [authMiddleware, selfOrCoach], progressController.updateClientProfile);

// Coach clients listing & action endpoints
router.get('/', [authMiddleware, coachMiddleware], progressController.getClientsList);
router.delete('/deactivate', [authMiddleware, coachMiddleware], progressController.deactivateCoachAccount);
router.get('/:clientId', [authMiddleware, coachMiddleware], progressController.getClientDetails);

module.exports = router;

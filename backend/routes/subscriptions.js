const express = require('express');
const router = express.Router();
const subscriptionsController = require('../controllers/subscriptionsController');
const { authMiddleware, coachMiddleware, checkCoachPlayerAccess } = require('../middleware/roleAuth');

router.put('/client/:clientId', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], subscriptionsController.updateSubscription);

module.exports = router;

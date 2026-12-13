const express = require('express');
const router = express.Router();
const notificationsController = require('../controllers/notificationsController');
const notificationService = require('../services/notificationService');
const { authMiddleware } = require('../middleware/roleAuth');

router.get('/', authMiddleware, notificationsController.getNotifications);
router.put('/read-all', authMiddleware, async (req, res) => {
  try {
    await notificationService.markAllAsRead(req.user.id);
    res.json({ success: true });
  } catch (e) {
    console.error('markAllAsRead failed', e);
    res.status(500).json({ success: false, message: 'Failed to update notifications' });
  }
});
router.put('/:id/read', authMiddleware, notificationsController.markAsRead);

module.exports = router;

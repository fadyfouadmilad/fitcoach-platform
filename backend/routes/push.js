/** Web push subscription management. */
const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/roleAuth');
const push = require('../services/pushService');
const { sendError } = require('../utils/coaching');

router.get('/public-key', (req, res) => {
  res.json({ success: true, enabled: push.enabled, publicKey: push.enabled ? push.publicKey : null });
});

router.post('/subscribe', authMiddleware, async (req, res) => {
  try {
    if (!push.enabled) return res.status(503).json({ success: false, code: 'push_disabled', message: 'Push notifications are not configured on the server' });
    await push.saveSubscription(req.user.id, req.body?.subscription, req.get('user-agent'), req.body?.lang);
    res.status(201).json({ success: true });
  } catch (e) {
    sendError(res, e, 'Failed to save push subscription');
  }
});

router.post('/unsubscribe', authMiddleware, async (req, res) => {
  if (req.body?.endpoint) await push.removeSubscription(req.user.id, String(req.body.endpoint));
  res.json({ success: true });
});

router.post('/test', authMiddleware, async (req, res) => {
  const sent = await push.sendToUser(req.user.id, {
    titleEn: 'Notifications are on ✅', titleAr: 'تم تفعيل الإشعارات ✅',
    bodyEn: 'You will get reminders and messages from your coach here.', bodyAr: 'ستصلك التذكيرات ورسائل المدرب هنا.',
    url: '/', tag: 'test'
  });
  res.json({ success: true, sent });
});

module.exports = router;

const notificationService = require('../services/notificationService');
const { sendSuccess, sendError } = require('../utils/response');

const getNotifications = async (req, res) => {
  try {
    const userId = req.user.id;
    const data = await notificationService.getNotifications(userId);
    return sendSuccess(res, data, 'Notifications retrieved successfully');
  } catch (error) {
    console.error('Controller getNotifications error:', error);
    return sendError(res, 'Failed to fetch notifications', 500);
  }
};

const markAsRead = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const success = await notificationService.markAsRead(id, userId);
    if (!success) {
      return sendError(res, 'Notification not found or access denied', 404);
    }

    return sendSuccess(res, null, 'Notification marked as read');
  } catch (error) {
    console.error('Controller markAsRead error:', error);
    return sendError(res, 'Failed to update notification', 500);
  }
};

module.exports = {
  getNotifications,
  markAsRead
};

const pool = require('../config/database');
const push = require('./pushService');

const getNotifications = async (userId) => {
  const result = await pool.query(
    `SELECT * FROM notifications 
     WHERE user_id = $1 
     ORDER BY created_at DESC LIMIT 100`,
    [userId]
  );
  return result.rows;
};

const markAsRead = async (id, userId) => {
  const result = await pool.query(
    'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2 RETURNING *',
    [id, userId]
  );
  return result.rows.length > 0;
};

const markAllAsRead = async (userId) => {
  await pool.query('UPDATE notifications SET is_read = true WHERE user_id = $1 AND is_read = false', [userId]);
};

/**
 * Stores an in-app notification and pushes it to the user's devices.
 * url: where a tap on the push notification should open (optional).
 * push: false to store without pushing (e.g. chat messages already pushed elsewhere).
 */
const createNotification = async ({ userId, type, titleEn, titleAr, messageEn, messageAr, url, push: doPush = true }) => {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, notification_type, title_en, title_ar, message_en, message_ar, link_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [userId, type, titleEn, titleAr, messageEn, messageAr, url || null]
  );
  if (doPush) {
    push.sendToUser(userId, { titleEn, titleAr, bodyEn: messageEn, bodyAr: messageAr, url, tag: type }).catch(() => {});
  }
  return result.rows[0];
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  createNotification
};

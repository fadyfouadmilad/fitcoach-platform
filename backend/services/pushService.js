/**
 * Web Push (PWA notifications). Needs VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in backend/.env.
 * Every in-app notification created through notificationService is also pushed here.
 */
const webpush = require('web-push');
const pool = require('../config/database');

const PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const enabled = Boolean(PUBLIC_KEY && PRIVATE_KEY);

if (enabled) {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@localhost', PUBLIC_KEY, PRIVATE_KEY);
}

const saveSubscription = async (userId, sub, userAgent, lang) => {
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    const err = new Error('Invalid push subscription');
    err.statusCode = 400;
    throw err;
  }
  // The same browser may have been used by another account: move it to this user.
  await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [sub.endpoint]);
  await pool.query(
    'INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, lang) VALUES ($1,$2,$3,$4,$5,$6)',
    [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, String(userAgent || '').slice(0, 250), lang === 'ar' ? 'ar' : 'en']
  );
};

const removeSubscription = (userId, endpoint) =>
  pool.query('DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2', [userId, endpoint]);

/**
 * payload: { title, body, url, tag } or bilingual { titleEn, titleAr, bodyEn, bodyAr, url, tag }
 * Returns the number of devices reached. Never throws.
 */
const sendToUser = async (userId, payload) => {
  if (!enabled) return 0;
  let sent = 0;
  try {
    const r = await pool.query('SELECT id, endpoint, p256dh, auth, lang FROM push_subscriptions WHERE user_id = $1', [userId]);
    await Promise.all(r.rows.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({
            icon: '/icons/icon-192x192.png',
            lang: s.lang,
            badge: '/icons/icon-72x72.png',
            url: payload.url || '/',
            tag: payload.tag,
            title: (s.lang === 'ar' ? payload.titleAr : payload.titleEn) || payload.title || payload.titleEn || payload.titleAr,
            body: (s.lang === 'ar' ? payload.bodyAr : payload.bodyEn) || payload.body || payload.bodyEn || payload.bodyAr || ''
          }),
          { TTL: 60 * 60 * 24 }
        );
        sent += 1;
      } catch (e) {
        // 404/410: the browser dropped the subscription
        if (e.statusCode === 404 || e.statusCode === 410) {
          await pool.query('DELETE FROM push_subscriptions WHERE id = $1', [s.id]).catch(() => {});
        } else {
          console.warn('[push] send failed:', e.statusCode || e.message);
        }
      }
    }));
  } catch (e) {
    console.warn('[push] lookup failed:', e.message);
  }
  return sent;
};

module.exports = { enabled, publicKey: PUBLIC_KEY, saveSubscription, removeSubscription, sendToUser };

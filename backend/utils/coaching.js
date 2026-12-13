/** Small helpers shared by the coaching feature routes. */
const pool = require('../config/database');

const captainEmail = () => (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();

const isCoach = (req) => req.user?.role === 'coach' && String(req.user?.email || '').toLowerCase() === captainEmail();

/** Route guard: the client themselves (req.params.clientId) or the coach. */
const selfOrCoach = (req, res, next) => {
  if (isCoach(req) || String(req.user?.id) === String(req.params.clientId)) return next();
  return res.status(403).json({ success: false, message: 'You can only access your own data' });
};

const clientOnly = (req, res, next) => {
  if (req.user?.role === 'client') return next();
  return res.status(403).json({ success: false, message: 'Clients only' });
};

let coachIdCache = null;
const getCoachId = async () => {
  if (coachIdCache) return coachIdCache;
  const r = await pool.query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [captainEmail()]);
  coachIdCache = r.rows[0]?.id || null;
  return coachIdCache;
};

/** Local calendar date as YYYY-MM-DD (MySQL DATE columns are compared as strings). */
const ymd = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** DATE column values arrive as Date objects (local midnight) or strings. */
const dateStr = (v) => (v == null ? null : v instanceof Date ? ymd(v) : String(v).slice(0, 10));

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/** Monday of the week containing d. */
const weekStart = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  return addDays(x, -dow);
};

const getSetting = async (key, fallback = null) => {
  try {
    const r = await pool.query('SELECT value FROM cms_settings WHERE `key` = $1', [key]);
    return r.rows[0]?.value ?? fallback;
  } catch {
    return fallback;
  }
};

const setSetting = (key, value) =>
  pool.query('INSERT INTO cms_settings (`key`, value) VALUES ($1, $2) ON DUPLICATE KEY UPDATE value = VALUES(value)', [key, String(value)]);

/** Number in [min, max] or null. Strings like "72.5" accepted. */
const numIn = (v, min, max) => {
  if (v === '' || v == null) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined; // undefined = invalid
};

const clientName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ') || u.name || u.email;

/** Records that a one-off reminder was sent. Returns false if it was already sent. */
const claimReminder = async (userId, kind, refKey) => {
  try {
    await pool.query('INSERT INTO reminder_log (user_id, kind, ref_key) VALUES ($1, $2, $3)', [userId, kind, String(refKey).slice(0, 80)]);
    return true;
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return false;
    throw e;
  }
};

const sendError = (res, e, fallback = 'Server error') => {
  // errors we raised on purpose (httpError) carry statusCode: show their message and code
  const expected = Boolean(e && e.statusCode);
  const status = expected ? e.statusCode : 500;
  if (!expected) console.error(fallback, e);
  res.status(status).json({ success: false, code: expected && typeof e.code === 'string' ? e.code : undefined, message: expected ? e.message : fallback });
};

const httpError = (statusCode, message, code) => Object.assign(new Error(message), { statusCode, code });

module.exports = {
  captainEmail, isCoach, selfOrCoach, clientOnly, getCoachId, ymd, dateStr, addDays, weekStart,
  getSetting, setSetting, numIn, clientName, claimReminder, sendError, httpError
};

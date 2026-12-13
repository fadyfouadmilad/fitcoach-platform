/**
 * Onboarding questionnaire.
 * Client (pending or active): GET/PUT /api/intake/me
 * Coach:                      GET /api/intake/client/:clientId
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const { onboardingAuth } = require('../middleware/onboardingAuth');
const { getCoachId, clientName, sendError, httpError } = require('../utils/coaching');
const notifications = require('../services/notificationService');

const CHOICES = {
  goal: ['lose_fat', 'build_muscle', 'recomp', 'performance', 'health'],
  experience: ['beginner', 'intermediate', 'advanced'],
  activity_level: ['sedentary', 'light', 'moderate', 'very_active'],
  training_location: ['gym', 'home', 'both'],
  diet_style: ['no_preference', 'high_protein', 'vegetarian', 'vegan', 'keto', 'intermittent_fasting']
};
const EQUIPMENT = ['full_gym', 'dumbbells', 'barbell', 'bands', 'kettlebell', 'pullup_bar', 'bench', 'none'];
const TEXT = ['injuries', 'medical_conditions', 'medications', 'allergies', 'disliked_foods', 'favorite_foods', 'schedule_notes', 'motivation', 'previous_coaching', 'notes'];
const NUMS = { current_weight: [20, 400], target_weight: [20, 400], height: [100, 250], age: [12, 100], days_per_week: [1, 7], session_minutes: [15, 180], meals_per_day: [1, 8], sleep_hours: [3, 14], water_liters: [0, 10] };

const clean = (b) => {
  const out = {};
  for (const [k, list] of Object.entries(CHOICES)) {
    if (b[k] == null || b[k] === '') continue;
    if (!list.includes(b[k])) throw httpError(400, `Invalid ${k}`);
    out[k] = b[k];
  }
  for (const [k, [min, max]] of Object.entries(NUMS)) {
    if (b[k] == null || b[k] === '') continue;
    const n = parseFloat(b[k]);
    if (!(n >= min && n <= max)) throw httpError(400, `${k.replace(/_/g, ' ')} must be between ${min} and ${max}`, 'invalid_' + k);
    out[k] = n;
  }
  for (const k of TEXT) if (b[k]) out[k] = String(b[k]).trim().slice(0, 2000);
  if (Array.isArray(b.equipment)) out.equipment = b.equipment.filter((e) => EQUIPMENT.includes(e));
  if (b.gender && ['male', 'female'].includes(b.gender)) out.gender = b.gender;
  out.consent = b.consent === true;
  if (!out.goal) throw httpError(400, 'Choose your main goal', 'goal_required');
  if (!out.consent) throw httpError(400, 'Please confirm the health information is accurate', 'consent_required');
  return out;
};

const read = (row) => (row ? { ...(typeof row.data === 'string' ? JSON.parse(row.data) : row.data), submitted_at: row.submitted_at, updated_at: row.updated_at } : null);

router.get('/me', onboardingAuth, async (req, res) => {
  const r = await pool.query('SELECT * FROM client_intake WHERE client_id = $1', [req.user.id]);
  res.json({ success: true, intake: read(r.rows[0]), options: { ...CHOICES, equipment: EQUIPMENT } });
});

router.put('/me', onboardingAuth, async (req, res) => {
  try {
    const data = clean(req.body || {});
    const prev = await pool.query('SELECT id FROM client_intake WHERE client_id = $1', [req.user.id]);
    await pool.query(
      'INSERT INTO client_intake (client_id, data) VALUES ($1, $2) ON DUPLICATE KEY UPDATE data = VALUES(data)',
      [req.user.id, data]
    );
    // Profile fields the coach already uses elsewhere
    await pool.query(
      'UPDATE users SET height = COALESCE($1, height), age = COALESCE($2, age), gender = COALESCE($3, gender) WHERE id = $4',
      [data.height ?? null, data.age ?? null, data.gender ?? null, req.user.id]
    );
    if (!prev.rows[0]) {
      const coachId = await getCoachId();
      const u = await pool.query('SELECT first_name, last_name, email FROM users WHERE id = $1', [req.user.id]);
      if (coachId) {
        notifications.createNotification({
          userId: coachId, type: 'intake_submitted',
          titleEn: 'New onboarding form', titleAr: 'استمارة اشتراك جديدة',
          messageEn: `${clientName(u.rows[0] || {})} completed the onboarding questionnaire.`,
          messageAr: `${clientName(u.rows[0] || {})} أكمل استمارة البداية.`,
          url: `/coach-client-manage?clientId=${req.user.id}&tab=intake`
        }).catch(() => {});
      }
    }
    const r = await pool.query('SELECT * FROM client_intake WHERE client_id = $1', [req.user.id]);
    res.json({ success: true, intake: read(r.rows[0]) });
  } catch (e) {
    sendError(res, e, 'Failed to save questionnaire');
  }
});

router.get('/client/:clientId', [authMiddleware, coachMiddleware], async (req, res) => {
  const r = await pool.query('SELECT * FROM client_intake WHERE client_id = $1', [req.params.clientId]);
  res.json({ success: true, intake: read(r.rows[0]) });
});

module.exports = router;

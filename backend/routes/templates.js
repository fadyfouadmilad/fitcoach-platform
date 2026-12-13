/**
 * Reusable workout / diet plan templates (coach only).
 * GET /api/templates?type=workout|diet, POST, PUT /:id, DELETE /:id
 *
 * workout payload: { cycle_name, selectedDays: ['Monday', ...], schedule: { Monday: [{ exercise_name, sets, reps, rest_seconds, notes, video_url }] } }
 * diet payload:    { title, total_calories, meals: [{ name, calories, description, ingredients }] }
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const { sendError, httpError } = require('../utils/coaching');

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const str = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));

const cleanPayload = (type, p) => {
  if (!p || typeof p !== 'object') throw httpError(400, 'Template content is missing');
  if (type === 'workout') {
    const selectedDays = (Array.isArray(p.selectedDays) ? p.selectedDays : []).filter((d) => DAYS.includes(d));
    const schedule = {};
    let count = 0;
    for (const d of DAYS) {
      const list = Array.isArray(p.schedule?.[d]) ? p.schedule[d] : [];
      schedule[d] = list.slice(0, 30).map((e) => ({
        exercise_name: str(e.exercise_name || e.name, 160),
        sets: str(e.sets, 10),
        reps: str(e.reps, 20),
        rest_seconds: parseInt(e.rest_seconds, 10) || null,
        notes: str(e.notes, 500) || null,
        video_url: str(e.video_url, 1000) || null
      })).filter((e) => e.exercise_name);
      count += schedule[d].length;
    }
    if (!selectedDays.length || !count) throw httpError(400, 'A workout template needs at least one training day with exercises', 'empty_template');
    return { cycle_name: str(p.cycle_name, 100) || 'Workout plan', selectedDays, schedule };
  }
  const meals = (Array.isArray(p.meals) ? p.meals : []).slice(0, 10).map((m) => ({
    name: str(m.name, 120),
    calories: parseInt(m.calories, 10) || null,
    description: str(m.description, 1000) || null,
    ingredients: str(m.ingredients, 2000) || null
  })).filter((m) => m.name);
  if (!meals.length) throw httpError(400, 'A diet template needs at least one meal', 'empty_template');
  return { title: str(p.title, 160) || 'Diet plan', total_calories: parseInt(p.total_calories, 10) || null, meals };
};

const shape = (t) => {
  const payload = typeof t.payload === 'string' ? JSON.parse(t.payload) : t.payload;
  const summary = t.type === 'workout'
    ? { days: payload.selectedDays.length, exercises: Object.values(payload.schedule).reduce((n, l) => n + l.length, 0) }
    : { meals: payload.meals.length, calories: payload.total_calories };
  return { id: t.id, type: t.type, name: t.name, description: t.description, payload, summary, updated_at: t.updated_at };
};

router.use(authMiddleware, coachMiddleware);

router.get('/', async (req, res) => {
  try {
    const type = ['workout', 'diet'].includes(req.query.type) ? req.query.type : null;
    const r = await pool.query(`SELECT * FROM plan_templates ${type ? 'WHERE type = $1' : ''} ORDER BY updated_at DESC`, type ? [type] : []);
    res.json({ success: true, templates: r.rows.map(shape) });
  } catch (e) {
    sendError(res, e, 'Failed to load templates');
  }
});

router.post('/', async (req, res) => {
  try {
    const type = req.body?.type;
    if (!['workout', 'diet'].includes(type)) throw httpError(400, 'type must be workout or diet');
    const name = str(req.body.name, 160);
    if (name.length < 2) throw httpError(400, 'Give the template a name', 'name_required');
    const payload = cleanPayload(type, req.body.payload);
    const r = await pool.query(
      'INSERT INTO plan_templates (coach_id, type, name, description, payload) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [req.user.id, type, name, str(req.body.description, 1000) || null, payload]
    );
    res.status(201).json({ success: true, template: shape(r.rows[0]) });
  } catch (e) {
    sendError(res, e, 'Failed to save template');
  }
});

router.put('/:id', async (req, res) => {
  try {
    const cur = await pool.query('SELECT * FROM plan_templates WHERE id = $1', [req.params.id]);
    if (!cur.rows[0]) throw httpError(404, 'Template not found');
    const t = cur.rows[0];
    const name = req.body.name != null ? str(req.body.name, 160) : t.name;
    if (name.length < 2) throw httpError(400, 'Give the template a name', 'name_required');
    const payload = req.body.payload ? cleanPayload(t.type, req.body.payload) : (typeof t.payload === 'string' ? JSON.parse(t.payload) : t.payload);
    const r = await pool.query(
      'UPDATE plan_templates SET name = $1, description = $2, payload = $3 WHERE id = $4 RETURNING *',
      [name, req.body.description != null ? str(req.body.description, 1000) || null : t.description, payload, t.id]
    );
    res.json({ success: true, template: shape(r.rows[0]) });
  } catch (e) {
    sendError(res, e, 'Failed to update template');
  }
});

router.delete('/:id', async (req, res) => {
  const r = await pool.query('DELETE FROM plan_templates WHERE id = $1', [req.params.id]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: 'Template not found' });
  res.json({ success: true });
});

module.exports = router;

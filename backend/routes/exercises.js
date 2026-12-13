/**
 * Exercise library: demo video, target muscles and coaching cues per exercise.
 *
 * Any signed-in user: GET /api/exercises?q=&muscle=   GET /api/exercises/lookup?names=a|b
 * Coach:              POST /, PUT /:id, DELETE /:id, POST /:id/video (multipart "video")
 */
const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const { sendError, httpError } = require('../utils/coaching');

const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'core', 'full_body', 'cardio'];
const EQUIPMENT = ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'];
const VIDEO_DIR = path.join(__dirname, '..', '..', 'uploads', 'videos');
fs.mkdirSync(VIDEO_DIR, { recursive: true });

const videoUpload = multer({
  dest: path.join(__dirname, '..', '..', 'uploads', 'tmp'),
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (req, f, cb) => (/^video\/(mp4|webm|quicktime)$/.test(f.mimetype) ? cb(null, true) : cb(Object.assign(new Error('Upload an MP4, WebM or MOV video'), { statusCode: 400 })))
});

const str = (v, n) => (v == null ? '' : String(v).trim().slice(0, n));
const norm = (s) => str(s, 200).toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, ' ').trim();

const clean = (b, partial = false) => {
  const out = {};
  if (!partial || b.name_en != null) {
    out.name_en = str(b.name_en, 160);
    if (out.name_en.length < 2) throw httpError(400, 'English name is required', 'name_required');
  }
  if (b.name_ar != null) out.name_ar = str(b.name_ar, 160) || null;
  if (!partial || b.muscle_group != null) {
    if (!MUSCLES.includes(b.muscle_group)) throw httpError(400, 'Choose a muscle group', 'muscle_required');
    out.muscle_group = b.muscle_group;
  }
  if (b.secondary_muscles != null) out.secondary_muscles = str(b.secondary_muscles, 160) || null;
  if (b.equipment != null) out.equipment = EQUIPMENT.includes(b.equipment) ? b.equipment : null;
  if (b.video_url != null) {
    const v = str(b.video_url, 1000);
    if (v && !/^(https?:\/\/|\/uploads\/videos\/)/i.test(v)) throw httpError(400, 'Video must be a link (https://…) or an uploaded file', 'invalid_video');
    out.video_url = v || null;
  }
  if (b.cues_en != null) out.cues_en = str(b.cues_en, 3000) || null;
  if (b.cues_ar != null) out.cues_ar = str(b.cues_ar, 3000) || null;
  return out;
};

router.get('/', authMiddleware, async (req, res) => {
  try {
    const q = str(req.query.q, 80);
    const muscle = MUSCLES.includes(req.query.muscle) ? req.query.muscle : null;
    const where = [];
    const params = [];
    if (q) {
      params.push(`%${q}%`);
      where.push(`(name_en LIKE $${params.length} OR name_ar LIKE $${params.length})`);
    }
    if (muscle) {
      params.push(muscle);
      where.push(`muscle_group = $${params.length}`);
    }
    const r = await pool.query(`SELECT * FROM exercise_library ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY muscle_group, name_en LIMIT 500`, params);
    res.json({ success: true, exercises: r.rows, muscles: MUSCLES, equipment: EQUIPMENT });
  } catch (e) {
    sendError(res, e, 'Failed to load exercises');
  }
});

/** Matches plan exercise names (free text typed by the coach) to library entries. */
router.get('/lookup', authMiddleware, async (req, res) => {
  try {
    const names = String(req.query.names || '').split('|').map((s) => s.trim()).filter(Boolean).slice(0, 60);
    const all = (await pool.query('SELECT * FROM exercise_library')).rows;
    const index = all.map((e) => ({ e, en: norm(e.name_en), ar: norm(e.name_ar || '') }));
    const out = {};
    for (const name of names) {
      const n = norm(name);
      if (!n) continue;
      const hit = index.find((x) => x.en === n || (x.ar && x.ar === n))
        || index.filter((x) => n.includes(x.en) || (x.ar && n.includes(x.ar))).sort((a, b) => b.en.length - a.en.length)[0]
        || index.find((x) => x.en.includes(n));
      if (hit) out[name] = hit.e;
    }
    res.json({ success: true, matches: out });
  } catch (e) {
    sendError(res, e, 'Failed to look up exercises');
  }
});

router.post('/', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const d = clean(req.body || {});
    const keys = Object.keys(d);
    const r = await pool.query(
      `INSERT INTO exercise_library (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
      keys.map((k) => d[k])
    );
    res.status(201).json({ success: true, exercise: r.rows[0] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, code: 'duplicate', message: 'An exercise with this name already exists' });
    sendError(res, e, 'Failed to save exercise');
  }
});

router.put('/:id', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const d = clean(req.body || {}, true);
    const keys = Object.keys(d);
    if (!keys.length) throw httpError(400, 'Nothing to update');
    const r = await pool.query(
      `UPDATE exercise_library SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} RETURNING *`,
      [...keys.map((k) => d[k]), req.params.id]
    );
    if (!r.rows[0]) throw httpError(404, 'Exercise not found');
    res.json({ success: true, exercise: r.rows[0] });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, code: 'duplicate', message: 'An exercise with this name already exists' });
    sendError(res, e, 'Failed to update exercise');
  }
});

router.delete('/:id', [authMiddleware, coachMiddleware], async (req, res) => {
  const r = await pool.query('DELETE FROM exercise_library WHERE id = $1', [req.params.id]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: 'Exercise not found' });
  res.json({ success: true });
});

router.post('/:id/video', [authMiddleware, coachMiddleware], (req, res, next) => videoUpload.single('video')(req, res, (err) => {
  if (!err) return next();
  res.status(400).json({ success: false, message: err.code === 'LIMIT_FILE_SIZE' ? 'Video is too large (max 200 MB)' : err.message });
}), async (req, res) => {
  try {
    if (!req.file) throw httpError(400, 'No video uploaded');
    const ex = await pool.query('SELECT id FROM exercise_library WHERE id = $1', [req.params.id]);
    if (!ex.rows[0]) {
      fs.unlink(req.file.path, () => {});
      throw httpError(404, 'Exercise not found');
    }
    const ext = { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov' }[req.file.mimetype] || '.mp4';
    const name = `exercise-${req.params.id}-${Date.now()}${ext}`;
    fs.renameSync(req.file.path, path.join(VIDEO_DIR, name));
    const url = `/uploads/videos/${name}`;
    const r = await pool.query('UPDATE exercise_library SET video_url = $1 WHERE id = $2 RETURNING *', [url, req.params.id]);
    res.json({ success: true, exercise: r.rows[0] });
  } catch (e) {
    sendError(res, e, 'Failed to upload video');
  }
});

module.exports = router;
module.exports.MUSCLES = MUSCLES;

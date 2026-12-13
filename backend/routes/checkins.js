/**
 * Weekly check-ins, progress photos and body measurements.
 *
 * Client:  GET  /api/checkins/me                 this week's status + history
 *          POST /api/checkins/me                 submit / update this week's check-in (multipart, photos front|side|back)
 *          POST /api/checkins/measurements       manual measurement entry
 * Shared:  GET  /api/checkins/client/:clientId/progress   measurements, photos, check-ins (self or coach)
 *          GET  /api/checkins/photos/:id         private photo stream (owner or coach)
 *          GET  /api/checkins/settings           check-in day
 * Coach:   GET  /api/checkins/coach/queue        check-ins (submitted|reviewed|all)
 *          GET  /api/checkins/coach/:id          one check-in with the previous one for comparison
 *          PUT  /api/checkins/coach/:id/review   send feedback
 *          POST /api/checkins/coach/:id/ai-summary
 *          PUT  /api/checkins/settings           { checkinDay }
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const {
  isCoach, selfOrCoach, clientOnly, getCoachId, ymd, dateStr, addDays, weekStart,
  getSetting, setSetting, numIn, clientName, sendError, httpError
} = require('../utils/coaching');
const { imageUpload, saveImage, sendPrivateFile, removePrivateFile, cleanupTmp, handleUpload } = require('../utils/privateFiles');
const notifications = require('../services/notificationService');
const gemini = require('../services/gemini');

const POSES = ['front', 'side', 'back'];
const MEASURES = { weight: [20, 400], body_fat: [2, 70], waist: [30, 250], hips: [30, 250], chest: [30, 250], arms: [10, 100], thighs: [20, 150], neck: [15, 80] };
const SCORES = ['sleep_score', 'energy_score', 'hunger_score', 'stress_score', 'training_adherence', 'diet_adherence'];
const DAY_NAMES_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const checkinDay = async () => {
  const v = parseInt(await getSetting('checkin_day', '5'), 10);
  return Number.isInteger(v) && v >= 0 && v <= 6 ? v : 5;
};

/** Date of this week's check-in day (week = Monday..Sunday). */
const dueDateFor = (day, ref = new Date()) => addDays(weekStart(ref), (day + 6) % 7);

const shapeCheckIn = (c, photos = []) => ({
  ...c,
  week_start: dateStr(c.week_start),
  ai_summary: typeof c.ai_summary === 'string' ? JSON.parse(c.ai_summary) : c.ai_summary,
  photos: photos.filter((p) => p.check_in_id === c.id).map((p) => ({ id: p.id, pose: p.pose, taken_at: dateStr(p.taken_at) }))
});

const parseMeasures = (body) => {
  const out = {};
  for (const [k, [min, max]] of Object.entries(MEASURES)) {
    const v = numIn(body[k], min, max);
    if (v === undefined) throw httpError(400, `${k.replace('_', ' ')} must be between ${min} and ${max}`, 'invalid_' + k);
    out[k] = v;
  }
  return out;
};

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
router.get('/settings', authMiddleware, async (req, res) => {
  const day = await checkinDay();
  res.json({ success: true, checkinDay: day, checkinDayName: DAY_NAMES_EN[day] });
});

router.put('/settings', [authMiddleware, coachMiddleware], async (req, res) => {
  const day = parseInt(req.body.checkinDay, 10);
  if (!(day >= 0 && day <= 6)) return res.status(400).json({ success: false, message: 'checkinDay must be 0-6 (Sunday-Saturday)' });
  await setSetting('checkin_day', day);
  res.json({ success: true, checkinDay: day });
});

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------
router.get('/me', [authMiddleware, clientOnly], async (req, res) => {
  try {
    const clientId = req.user.id;
    const day = await checkinDay();
    const ws = ymd(weekStart());
    const due = dueDateFor(day);
    const [list, photos] = await Promise.all([
      pool.query('SELECT * FROM check_ins WHERE client_id = $1 ORDER BY week_start DESC LIMIT 26', [clientId]),
      pool.query('SELECT id, check_in_id, pose, taken_at FROM progress_photos WHERE client_id = $1', [clientId])
    ]);
    const history = list.rows.map((c) => shapeCheckIn(c, photos.rows));
    const current = history.find((c) => c.week_start === ws) || null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    res.json({
      success: true,
      checkinDay: day,
      weekStart: ws,
      dueDate: ymd(due),
      isDue: !current && today >= due,
      canEdit: !current || current.status !== 'reviewed',
      current,
      history
    });
  } catch (e) {
    sendError(res, e, 'Failed to load check-ins');
  }
});

router.post('/me', [authMiddleware, clientOnly, handleUpload(imageUpload.fields(POSES.map((name) => ({ name, maxCount: 1 }))))], async (req, res) => {
  const files = Object.values(req.files || {}).flat();
  try {
    const clientId = req.user.id;
    const b = req.body || {};
    const m = parseMeasures(b);
    if (m.weight == null) throw httpError(400, 'Weight is required', 'weight_required');
    const scores = {};
    for (const k of SCORES) {
      const v = numIn(b[k], 1, 5);
      if (v === undefined) throw httpError(400, `${k} must be 1-5`);
      scores[k] = v == null ? null : Math.round(v);
    }
    const text = (k) => (b[k] ? String(b[k]).trim().slice(0, 2000) : null);
    const ws = ymd(weekStart());

    const existing = await pool.query('SELECT id, status FROM check_ins WHERE client_id = $1 AND week_start = $2', [clientId, ws]);
    if (existing.rows[0]?.status === 'reviewed') throw httpError(409, 'Your coach already reviewed this week\'s check-in', 'already_reviewed');

    const coachId = await getCoachId();
    const cols = { ...m, ...scores, wins: text('wins'), struggles: text('struggles'), notes: text('notes') };
    delete cols.neck;
    let checkInId;
    if (existing.rows[0]) {
      checkInId = existing.rows[0].id;
      const keys = Object.keys(cols);
      await pool.query(
        `UPDATE check_ins SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')}, status = 'submitted' WHERE id = $${keys.length + 1}`,
        [...keys.map((k) => cols[k]), checkInId]
      );
      await pool.query('DELETE FROM body_measurements WHERE check_in_id = $1', [checkInId]);
    } else {
      const keys = ['client_id', 'coach_id', 'week_start', ...Object.keys(cols)];
      const vals = [clientId, coachId, ws, ...Object.values(cols)];
      const r = await pool.query(
        `INSERT INTO check_ins (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
        vals
      );
      checkInId = r.rows[0].id;
    }

    // Measurements + weight history stay in sync with the check-in
    await pool.query(
      `INSERT INTO body_measurements (client_id, check_in_id, measured_at, weight, body_fat, waist, hips, chest, arms, thighs, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'checkin')`,
      [clientId, checkInId, ymd(), m.weight, m.body_fat, m.waist, m.hips, m.chest, m.arms, m.thighs]
    );
    if (!existing.rows[0]) {
      await pool.query(
        `INSERT INTO weight_tracking (client_id, coach_id, weight, body_fat_percentage, notes) VALUES ($1,$2,$3,$4,$5)`,
        [clientId, coachId || clientId, m.weight, m.body_fat, 'Weekly check-in']
      );
    } else {
      // keep the check-in's weight entry in step with an edited check-in
      await pool.query(
        `UPDATE weight_tracking SET weight = $1, body_fat_percentage = $2
         WHERE client_id = $3 AND notes = 'Weekly check-in' AND recorded_at >= $4 ORDER BY recorded_at DESC LIMIT 1`,
        [m.weight, m.body_fat, clientId, ws]
      );
    }

    // Photos: a new photo for a pose replaces this check-in's previous one
    for (const pose of POSES) {
      const f = req.files?.[pose]?.[0];
      if (!f) continue;
      const rel = await saveImage(f, 'progress');
      const old = await pool.query('SELECT id, file_path FROM progress_photos WHERE check_in_id = $1 AND pose = $2', [checkInId, pose]);
      for (const o of old.rows) {
        removePrivateFile(o.file_path);
        await pool.query('DELETE FROM progress_photos WHERE id = $1', [o.id]);
      }
      await pool.query(
        'INSERT INTO progress_photos (client_id, check_in_id, pose, file_path, taken_at) VALUES ($1,$2,$3,$4,$5)',
        [clientId, checkInId, pose, rel, ymd()]
      );
    }

    if (coachId) {
      const u = await pool.query('SELECT first_name, last_name, email FROM users WHERE id = $1', [clientId]);
      const name = clientName(u.rows[0] || {});
      await notifications.createNotification({
        userId: coachId,
        type: 'checkin_submitted',
        titleEn: existing.rows[0] ? 'Check-in updated' : 'New weekly check-in',
        titleAr: existing.rows[0] ? 'تم تحديث المتابعة الأسبوعية' : 'متابعة أسبوعية جديدة',
        messageEn: `${name} submitted their weekly check-in (${m.weight} kg).`,
        messageAr: `${name} أرسل المتابعة الأسبوعية (${m.weight} كجم).`,
        url: '/coach-dashboard/checkins'
      }).catch(() => {});
    }

    const saved = await pool.query('SELECT * FROM check_ins WHERE id = $1', [checkInId]);
    const photos = await pool.query('SELECT id, check_in_id, pose, taken_at FROM progress_photos WHERE check_in_id = $1', [checkInId]);
    res.status(existing.rows[0] ? 200 : 201).json({ success: true, checkIn: shapeCheckIn(saved.rows[0], photos.rows) });
  } catch (e) {
    cleanupTmp(files);
    sendError(res, e, 'Failed to save check-in');
  }
});

router.post('/measurements', [authMiddleware, clientOnly], async (req, res) => {
  try {
    const m = parseMeasures(req.body || {});
    if (Object.values(m).every((v) => v == null)) throw httpError(400, 'Enter at least one measurement');
    const date = req.body.measured_at && /^\d{4}-\d{2}-\d{2}$/.test(req.body.measured_at) ? req.body.measured_at : ymd();
    if (date > ymd()) throw httpError(400, 'Date cannot be in the future');
    const r = await pool.query(
      `INSERT INTO body_measurements (client_id, measured_at, weight, body_fat, waist, hips, chest, arms, thighs, neck, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'manual') RETURNING *`,
      [req.user.id, date, m.weight, m.body_fat, m.waist, m.hips, m.chest, m.arms, m.thighs, m.neck]
    );
    if (m.weight != null) {
      const coachId = await getCoachId();
      await pool.query(
        'INSERT INTO weight_tracking (client_id, coach_id, weight, body_fat_percentage, notes, recorded_at) VALUES ($1,$2,$3,$4,$5,$6)',
        [req.user.id, coachId || req.user.id, m.weight, m.body_fat, 'Measurements', `${date} 12:00:00`]
      );
    }
    res.status(201).json({ success: true, measurement: { ...r.rows[0], measured_at: dateStr(r.rows[0].measured_at) } });
  } catch (e) {
    sendError(res, e, 'Failed to save measurements');
  }
});

router.delete('/measurements/:id', [authMiddleware, clientOnly], async (req, res) => {
  const r = await pool.query("DELETE FROM body_measurements WHERE id = $1 AND client_id = $2 AND source = 'manual'", [req.params.id, req.user.id]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: 'Measurement not found' });
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Shared
// ---------------------------------------------------------------------------
router.get('/client/:clientId/progress', [authMiddleware, selfOrCoach], async (req, res) => {
  try {
    const id = req.params.clientId;
    const [meas, photos, checks, user] = await Promise.all([
      pool.query('SELECT * FROM body_measurements WHERE client_id = $1 ORDER BY measured_at ASC, id ASC', [id]),
      pool.query('SELECT id, check_in_id, pose, taken_at FROM progress_photos WHERE client_id = $1 ORDER BY taken_at ASC, id ASC', [id]),
      pool.query('SELECT * FROM check_ins WHERE client_id = $1 ORDER BY week_start DESC', [id]),
      pool.query('SELECT id, first_name, last_name, email, height, age, gender, created_at, subscription_start, subscription_end FROM users WHERE id = $1', [id])
    ]);
    if (!user.rows[0]) return res.status(404).json({ success: false, message: 'Client not found' });
    const weights = await pool.query('SELECT weight, body_fat_percentage, recorded_at FROM weight_tracking WHERE client_id = $1 ORDER BY recorded_at ASC', [id]);
    res.json({
      success: true,
      client: { ...user.rows[0], name: clientName(user.rows[0]) },
      measurements: meas.rows.map((r) => ({ ...r, measured_at: dateStr(r.measured_at) })),
      weights: weights.rows.map((w) => ({ weight: w.weight, body_fat: w.body_fat_percentage, date: ymd(w.recorded_at) })),
      photos: photos.rows.map((p) => ({ id: p.id, check_in_id: p.check_in_id, pose: p.pose, taken_at: dateStr(p.taken_at) })),
      checkIns: checks.rows.map((c) => shapeCheckIn(c, photos.rows))
    });
  } catch (e) {
    sendError(res, e, 'Failed to load progress');
  }
});

router.get('/photos/:id', authMiddleware, async (req, res) => {
  const r = await pool.query('SELECT client_id, file_path FROM progress_photos WHERE id = $1', [req.params.id]);
  const p = r.rows[0];
  if (!p || (!isCoach(req) && String(p.client_id) !== String(req.user.id))) {
    return res.status(404).json({ success: false, message: 'Photo not found' });
  }
  sendPrivateFile(res, p.file_path, 'image/webp');
});

router.delete('/photos/:id', [authMiddleware, clientOnly], async (req, res) => {
  const r = await pool.query(
    `SELECT p.id, p.file_path FROM progress_photos p LEFT JOIN check_ins c ON c.id = p.check_in_id
     WHERE p.id = $1 AND p.client_id = $2 AND (c.id IS NULL OR c.status <> 'reviewed')`,
    [req.params.id, req.user.id]
  );
  if (!r.rows[0]) return res.status(404).json({ success: false, message: 'Photo not found or already reviewed' });
  removePrivateFile(r.rows[0].file_path);
  await pool.query('DELETE FROM progress_photos WHERE id = $1', [r.rows[0].id]);
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Coach
// ---------------------------------------------------------------------------
router.get('/coach/queue', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const status = ['submitted', 'reviewed'].includes(req.query.status) ? req.query.status : null;
    const r = await pool.query(
      `SELECT c.id, c.client_id, c.week_start, c.weight, c.body_fat, c.waist, c.status, c.created_at, c.updated_at, c.reviewed_at,
              c.training_adherence, c.diet_adherence, c.energy_score, c.sleep_score,
              u.first_name, u.last_name, u.email,
              (SELECT p.weight FROM check_ins p WHERE p.client_id = c.client_id AND p.week_start < c.week_start ORDER BY p.week_start DESC LIMIT 1) AS prev_weight,
              (SELECT COUNT(*) FROM progress_photos ph WHERE ph.check_in_id = c.id) AS photo_count
       FROM check_ins c JOIN users u ON u.id = c.client_id
       ${status ? 'WHERE c.status = $1' : ''}
       ORDER BY (c.status = 'submitted') DESC, c.updated_at DESC
       LIMIT 200`,
      status ? [status] : []
    );
    const counts = await pool.query("SELECT status, COUNT(*) AS n FROM check_ins GROUP BY status");
    const byStatus = Object.fromEntries(counts.rows.map((x) => [x.status, parseInt(x.n, 10)]));
    res.json({
      success: true,
      counts: { submitted: byStatus.submitted || 0, reviewed: byStatus.reviewed || 0 },
      checkIns: r.rows.map((c) => ({
        ...c,
        week_start: dateStr(c.week_start),
        name: clientName(c),
        photo_count: parseInt(c.photo_count, 10),
        change: c.prev_weight != null && c.weight != null ? Math.round((c.weight - c.prev_weight) * 10) / 10 : null
      }))
    });
  } catch (e) {
    sendError(res, e, 'Failed to load check-ins');
  }
});

const loadDetail = async (id) => {
  const r = await pool.query('SELECT * FROM check_ins WHERE id = $1', [id]);
  const c = r.rows[0];
  if (!c) throw httpError(404, 'Check-in not found');
  const [prev, photos, user, intake] = await Promise.all([
    pool.query('SELECT * FROM check_ins WHERE client_id = $1 AND week_start < $2 ORDER BY week_start DESC LIMIT 1', [c.client_id, c.week_start]),
    pool.query('SELECT id, check_in_id, pose, taken_at FROM progress_photos WHERE client_id = $1', [c.client_id]),
    pool.query('SELECT id, first_name, last_name, email, training_goals, height FROM users WHERE id = $1', [c.client_id]),
    pool.query('SELECT data FROM client_intake WHERE client_id = $1', [c.client_id])
  ]);
  const first = await pool.query('SELECT weight, week_start FROM check_ins WHERE client_id = $1 ORDER BY week_start ASC LIMIT 1', [c.client_id]);
  const training = await pool.query(
    `SELECT COUNT(*) AS n FROM workout_progress WHERE client_id = $1 AND completed_at >= $2 AND completed_at < $3`,
    [c.client_id, dateStr(c.week_start), ymd(addDays(new Date(`${dateStr(c.week_start)}T00:00:00`), 7))]
  );
  const intakeData = intake.rows[0] ? (typeof intake.rows[0].data === 'string' ? JSON.parse(intake.rows[0].data) : intake.rows[0].data) : null;
  return {
    checkIn: shapeCheckIn(c, photos.rows),
    previous: prev.rows[0] ? shapeCheckIn(prev.rows[0], photos.rows) : null,
    first: first.rows[0] ? { weight: first.rows[0].weight, week_start: dateStr(first.rows[0].week_start) } : null,
    workoutsThatWeek: parseInt(training.rows[0].n, 10),
    client: { ...user.rows[0], name: clientName(user.rows[0] || {}), goal: intakeData?.goal || null, target_weight: intakeData?.target_weight || null }
  };
};

router.get('/coach/:id', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    res.json({ success: true, ...(await loadDetail(req.params.id)) });
  } catch (e) {
    sendError(res, e, 'Failed to load check-in');
  }
});

router.put('/coach/:id/review', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const feedback = String(req.body.feedback || '').trim();
    if (feedback.length < 2) throw httpError(400, 'Write some feedback for your client', 'feedback_required');
    const r = await pool.query(
      `UPDATE check_ins SET coach_feedback = $1, status = 'reviewed', reviewed_at = CURRENT_TIMESTAMP WHERE id = $2 RETURNING client_id, week_start`,
      [feedback.slice(0, 5000), req.params.id]
    );
    if (!r.rows[0]) throw httpError(404, 'Check-in not found');
    await notifications.createNotification({
      userId: r.rows[0].client_id,
      type: 'checkin_reviewed',
      titleEn: 'Your coach reviewed your check-in',
      titleAr: 'المدرب راجع متابعتك الأسبوعية',
      messageEn: feedback.slice(0, 140),
      messageAr: feedback.slice(0, 140),
      url: '/client-dashboard?tab=checkin'
    }).catch(() => {});
    res.json({ success: true });
  } catch (e) {
    sendError(res, e, 'Failed to save review');
  }
});

/** Rule-based summary used when Gemini is unavailable. Same shape as the AI one. */
const ruleSummary = (d, lang) => {
  const ar = lang === 'ar';
  const c = d.checkIn;
  const p = d.previous;
  const bullets = [];
  const actions = [];
  const change = p?.weight != null && c.weight != null ? Math.round((c.weight - p.weight) * 10) / 10 : null;
  const goal = String(d.client.goal || '').toLowerCase();
  const wantsLoss = /lose|loss|cut|fat/.test(goal);
  const wantsGain = /gain|bulk|muscle|mass/.test(goal);
  if (change != null) {
    bullets.push(ar ? `الوزن ${change > 0 ? 'زاد' : change < 0 ? 'نقص' : 'ثابت'} ${Math.abs(change)} كجم عن الأسبوع الماضي (${c.weight} كجم).`
      : `Weight ${change > 0 ? 'up' : change < 0 ? 'down' : 'unchanged'} ${Math.abs(change)} kg vs last week (${c.weight} kg).`);
    if (wantsLoss && change >= 0) actions.push(ar ? 'الوزن لا ينخفض: فكّر في تقليل 150–200 سعر يوميًا أو زيادة الخطوات.' : 'No weight loss: consider -150–200 kcal/day or more daily steps.');
    if (wantsGain && change <= 0) actions.push(ar ? 'الوزن لا يزيد: فكّر في إضافة 150–200 سعر يوميًا.' : 'No weight gain: consider +150–200 kcal/day.');
    if (wantsLoss && change < -1.2) actions.push(ar ? 'النزول سريع جدًا: راقب الطاقة والأداء وربما أضف سعرات.' : 'Losing fast (>1.2 kg/week): watch energy and performance, maybe add calories.');
  } else if (c.weight != null) {
    bullets.push(ar ? `أول متابعة: الوزن ${c.weight} كجم.` : `First check-in: ${c.weight} kg.`);
  }
  if (p?.waist != null && c.waist != null) {
    const w = Math.round((c.waist - p.waist) * 10) / 10;
    bullets.push(ar ? `محيط الخصر ${w > 0 ? '+' : ''}${w} سم.` : `Waist ${w > 0 ? '+' : ''}${w} cm.`);
  }
  const adh = [c.training_adherence, c.diet_adherence].filter((x) => x != null);
  if (adh.length) {
    bullets.push(ar ? `الالتزام: تمرين ${c.training_adherence ?? '-'}/5، أكل ${c.diet_adherence ?? '-'}/5، تمارين مسجلة ${d.workoutsThatWeek}.`
      : `Adherence: training ${c.training_adherence ?? '-'}/5, diet ${c.diet_adherence ?? '-'}/5, ${d.workoutsThatWeek} workouts logged.`);
    if ((c.diet_adherence ?? 5) <= 2) actions.push(ar ? 'الالتزام بالأكل ضعيف: اسأل عن العوائق وبسّط الخطة.' : 'Low diet adherence: ask what got in the way and simplify the plan.');
    if ((c.training_adherence ?? 5) <= 2) actions.push(ar ? 'الالتزام بالتمرين ضعيف: راجع عدد الأيام ومدة التمرين.' : 'Low training adherence: review training days and session length.');
  }
  const low = [];
  if ((c.energy_score ?? 5) <= 2) low.push(ar ? 'الطاقة' : 'energy');
  if ((c.sleep_score ?? 5) <= 2) low.push(ar ? 'النوم' : 'sleep');
  if ((c.stress_score ?? 1) >= 4) low.push(ar ? 'ضغط عالٍ' : 'high stress');
  if ((c.hunger_score ?? 1) >= 4) low.push(ar ? 'جوع عالٍ' : 'high hunger');
  if (low.length) {
    bullets.push(ar ? `نقاط تحتاج انتباه: ${low.join('، ')}.` : `Flags: ${low.join(', ')}.`);
    if ((c.hunger_score ?? 1) >= 4) actions.push(ar ? 'جوع عالٍ: زِد البروتين والخضار أو انقل سعرات لوقت الجوع.' : 'High hunger: add protein/volume foods or move calories to the hungriest time.');
    if ((c.energy_score ?? 5) <= 2) actions.push(ar ? 'طاقة منخفضة: ضع الكربوهيدرات حول التمرين وراجع النوم.' : 'Low energy: put carbs around training and check sleep.');
  }
  if (!actions.length) actions.push(ar ? 'استمر على نفس الخطة هذا الأسبوع.' : 'Keep the current plan for another week.');
  const status = actions.length > 1 || low.length > 1 ? 'attention' : 'on_track';
  return {
    source: 'engine',
    status,
    headline: ar ? (status === 'on_track' ? 'أسبوع جيد ومستقر' : 'أسبوع يحتاج بعض التعديلات') : (status === 'on_track' ? 'Solid, steady week' : 'A few things need attention'),
    bullets,
    actions,
    draft_feedback: ar
      ? `أحسنت هذا الأسبوع! ${bullets[0] || ''} ${actions[0] || ''}`.trim()
      : `Good work this week! ${bullets[0] || ''} ${actions[0] || ''}`.trim(),
    language: ar ? 'ar' : 'en',
    generated_at: new Date().toISOString()
  };
};

router.post('/coach/:id/ai-summary', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const lang = req.body.language === 'ar' ? 'ar' : 'en';
    const d = await loadDetail(req.params.id);
    let summary;
    let notice = null;
    try {
      const c = d.checkIn;
      const pick = (x) => x && ({
        week: x.week_start, weight: x.weight, body_fat: x.body_fat, waist: x.waist, hips: x.hips, chest: x.chest, arms: x.arms, thighs: x.thighs,
        sleep: x.sleep_score, energy: x.energy_score, hunger: x.hunger_score, stress: x.stress_score,
        training_adherence: x.training_adherence, diet_adherence: x.diet_adherence, wins: x.wins, struggles: x.struggles, notes: x.notes
      });
      const ai = await gemini.generateJson({
        system: 'You are an assistant for an experienced online fitness coach. You summarise a client\'s weekly check-in for the coach in a few lines and suggest concrete plan adjustments. Be specific and numeric, never generic. Scores are 1-5 (for hunger and stress, 5 = worst). Do not give medical advice.',
        prompt: [
          `Write in ${lang === 'ar' ? 'Arabic' : 'English'}.`,
          `Client goal: ${d.client.goal || 'not stated'}; target weight: ${d.client.target_weight || 'n/a'}; height: ${d.client.height || 'n/a'} cm.`,
          `First check-in: ${JSON.stringify(d.first)}`,
          `Previous check-in: ${JSON.stringify(pick(d.previous))}`,
          `This week: ${JSON.stringify(pick(c))}`,
          `Workouts logged that week: ${d.workoutsThatWeek}.`,
          'Return: status ("on_track" or "attention"), a short headline, 2-4 bullets on what happened, 1-3 recommended actions for the coach (e.g. "+150 kcal on training days"), and a warm 2-3 sentence draft reply the coach can send to the client.'
        ].join('\n'),
        schema: {
          type: 'OBJECT',
          properties: {
            status: { type: 'STRING', enum: ['on_track', 'attention'] },
            headline: { type: 'STRING' },
            bullets: { type: 'ARRAY', items: { type: 'STRING' } },
            actions: { type: 'ARRAY', items: { type: 'STRING' } },
            draft_feedback: { type: 'STRING' }
          },
          required: ['status', 'headline', 'bullets', 'actions', 'draft_feedback']
        },
        temperature: 0.4
      });
      summary = { source: 'ai', ...ai, language: lang, generated_at: new Date().toISOString() };
      pool.query("INSERT INTO ai_requests (user_id, request_type) VALUES ($1, 'checkin_summary:ai')", [req.user.id]).catch(() => {});
    } catch (e) {
      if (!(e instanceof gemini.AiUnavailableError)) throw e;
      notice = e.reason;
      summary = ruleSummary(d, lang);
    }
    await pool.query('UPDATE check_ins SET ai_summary = $1 WHERE id = $2', [summary, req.params.id]);
    res.json({ success: true, summary, notice });
  } catch (e) {
    sendError(res, e, 'Failed to summarise check-in');
  }
});

module.exports = router;
module.exports.checkinDay = checkinDay;
module.exports.dueDateFor = dueDateFor;

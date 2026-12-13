/**
 * Per-set workout logging and strength progress.
 *
 * Client: POST /api/training/sessions                     finish a workout with every set (weight x reps)
 *         GET  /api/training/last?names=Squat|Bench Press  last session's sets per exercise ("last time")
 * Shared: GET  /api/training/client/:clientId/strength    per-exercise history, PRs, weekly volume
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware } = require('../middleware/roleAuth');
const { selfOrCoach, clientOnly, getCoachId, clientName, ymd, weekStart, sendError, httpError } = require('../utils/coaching');
const notifications = require('../services/notificationService');

/** Epley estimated one-rep max. Bodyweight sets (0 kg) are compared by reps. */
const e1rm = (w, r) => (w > 0 ? w * (1 + Math.min(r, 30) / 30) : 0);
const round1 = (x) => Math.round(x * 10) / 10;
const normName = (s) => String(s || '').trim().replace(/\s+/g, ' ').slice(0, 255);

router.post('/sessions', [authMiddleware, clientOnly], async (req, res) => {
  try {
    const clientId = req.user.id;
    const b = req.body || {};
    const sets = Array.isArray(b.sets) ? b.sets : [];
    if (sets.length > 300) throw httpError(400, 'Too many sets');
    const clean = [];
    for (const s of sets) {
      const name = normName(s.exerciseName);
      const reps = parseInt(s.reps, 10);
      const weight = s.weight === '' || s.weight == null ? 0 : parseFloat(s.weight);
      if (!name) continue;
      if (!(reps >= 1 && reps <= 100)) throw httpError(400, `Reps for ${name} must be 1-100`, 'invalid_reps');
      if (!(weight >= 0 && weight <= 700)) throw httpError(400, `Weight for ${name} must be 0-700 kg`, 'invalid_weight');
      clean.push({ name, reps, weight: round1(weight), setNumber: parseInt(s.setNumber, 10) || 1, exerciseId: parseInt(s.exerciseId, 10) || null });
    }

    // Plan must belong to this client (or be absent)
    let planId = parseInt(b.workoutPlanId, 10) || null;
    if (planId) {
      const p = await pool.query('SELECT id FROM workout_plans WHERE id = $1 AND client_id = $2', [planId, clientId]);
      if (!p.rows[0]) planId = null;
    }
    if (!planId) {
      const p = await pool.query("SELECT id FROM workout_plans WHERE client_id = $1 AND status = 'active' ORDER BY id DESC LIMIT 1", [clientId]);
      planId = p.rows[0]?.id || null;
    }
    if (!planId) throw httpError(400, 'No active workout plan', 'no_plan');

    const duration = Math.min(6 * 3600, Math.max(0, parseInt(b.durationSeconds, 10) || 0));
    const totalEx = Math.max(0, parseInt(b.totalExercisesCount, 10) || 0);
    const doneEx = Math.max(0, parseInt(b.completedExercisesCount, 10) || new Set(clean.map((s) => s.name)).size);
    const session = await pool.query(
      `INSERT INTO workout_progress (client_id, workout_plan_id, day_name, duration_seconds, calories_burned, completed_exercises_count, total_exercises_count)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [clientId, planId, String(b.dayName || '').slice(0, 50) || 'Workout', duration, Math.max(0, parseInt(b.caloriesBurned, 10) || 0), doneEx, totalEx || doneEx]
    );
    const sessionId = session.rows[0].id;

    // Personal records: best e1RM (or reps at bodyweight) per exercise before this session
    const names = [...new Set(clean.map((s) => s.name))];
    const best = {};
    if (names.length) {
      const r = await pool.query(
        `SELECT exercise_name, MAX(CASE WHEN weight_kg > 0 THEN weight_kg * (1 + LEAST(reps, 30) / 30) ELSE 0 END) AS best_e1rm,
                MAX(CASE WHEN weight_kg = 0 THEN reps ELSE 0 END) AS best_bw_reps, COUNT(*) AS n
         FROM exercise_logs WHERE client_id = $1 AND exercise_name IN (${names.map((_, i) => `$${i + 2}`).join(',')})
         GROUP BY exercise_name`,
        [clientId, ...names]
      );
      for (const row of r.rows) best[row.exercise_name.toLowerCase()] = { e1rm: parseFloat(row.best_e1rm) || 0, bw: parseInt(row.best_bw_reps, 10) || 0, n: parseInt(row.n, 10) };
    }

    const prs = [];
    const topThisSession = {};
    for (const s of clean) {
      const key = s.name.toLowerCase();
      const score = s.weight > 0 ? e1rm(s.weight, s.reps) : 0;
      const cur = topThisSession[key];
      if (!cur || (s.weight > 0 ? score > cur.score : cur.score === 0 && s.reps > cur.set.reps)) topThisSession[key] = { set: s, score };
    }
    for (const [key, top] of Object.entries(topThisSession)) {
      const prev = best[key];
      if (!prev || prev.n === 0) continue; // first time: a baseline, not a PR
      const t = top.set;
      const isPr = t.weight > 0 ? top.score > prev.e1rm + 0.01 : prev.e1rm === 0 && t.reps > prev.bw;
      if (isPr) {
        top.isPr = true;
        prs.push({ exercise: t.name, weight: t.weight, reps: t.reps, e1rm: round1(top.score), previous_e1rm: round1(prev.e1rm) });
      }
    }

    for (const s of clean) {
      const top = topThisSession[s.name.toLowerCase()];
      const isPr = Boolean(top?.isPr && top.set === s);
      await pool.query(
        `INSERT INTO exercise_logs (client_id, session_id, workout_plan_id, exercise_id, exercise_name, set_number, weight_kg, reps, is_pr)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [clientId, sessionId, planId, s.exerciseId, s.name, s.setNumber, s.weight, s.reps, isPr]
      );
    }

    if (prs.length) {
      const coachId = await getCoachId();
      const u = await pool.query('SELECT first_name, last_name, email FROM users WHERE id = $1', [clientId]);
      const list = prs.map((p) => `${p.exercise} ${p.weight > 0 ? `${p.weight} kg × ${p.reps}` : `${p.reps} reps`}`).join(', ');
      if (coachId) {
        notifications.createNotification({
          userId: coachId, type: 'personal_record',
          titleEn: `New PR: ${clientName(u.rows[0] || {})}`, titleAr: `رقم قياسي جديد: ${clientName(u.rows[0] || {})}`,
          messageEn: list, messageAr: list, url: `/coach-client-manage?clientId=${clientId}&tab=progress`
        }).catch(() => {});
      }
    }

    const volume = clean.reduce((t, s) => t + s.weight * s.reps, 0);
    res.status(201).json({ success: true, sessionId, prs, totals: { sets: clean.length, volume: Math.round(volume), exercises: names.length } });
  } catch (e) {
    sendError(res, e, 'Failed to save workout');
  }
});

router.get('/last', [authMiddleware, clientOnly], async (req, res) => {
  try {
    const names = String(req.query.names || '').split('|').map(normName).filter(Boolean).slice(0, 40);
    if (!names.length) return res.json({ success: true, last: {} });
    const r = await pool.query(
      `SELECT l.exercise_name, l.set_number, l.weight_kg, l.reps, l.performed_at, l.session_id
       FROM exercise_logs l
       JOIN (SELECT exercise_name, MAX(session_id) AS sid FROM exercise_logs
             WHERE client_id = $1 AND exercise_name IN (${names.map((_, i) => `$${i + 2}`).join(',')}) GROUP BY exercise_name) t
         ON t.exercise_name = l.exercise_name AND t.sid = l.session_id
       WHERE l.client_id = $1
       ORDER BY l.exercise_name, l.set_number`,
      [req.user.id, ...names]
    );
    const last = {};
    for (const row of r.rows) {
      const k = row.exercise_name;
      (last[k] ||= { date: ymd(row.performed_at), sets: [] }).sets.push({ set: row.set_number, weight: row.weight_kg, reps: row.reps });
    }
    res.json({ success: true, last });
  } catch (e) {
    sendError(res, e, 'Failed to load previous sets');
  }
});

router.get('/client/:clientId/strength', [authMiddleware, selfOrCoach], async (req, res) => {
  try {
    const id = req.params.clientId;
    const r = await pool.query(
      'SELECT exercise_name, session_id, weight_kg, reps, is_pr, performed_at FROM exercise_logs WHERE client_id = $1 ORDER BY performed_at ASC, id ASC',
      [id]
    );
    const byEx = {};
    const weekly = {};
    for (const row of r.rows) {
      const name = row.exercise_name;
      const ex = (byEx[name] ||= { name, sessions: {}, best: null, total_sets: 0, prs: [] });
      ex.total_sets += 1;
      const score = e1rm(row.weight_kg, row.reps);
      const day = ymd(row.performed_at);
      const sess = (ex.sessions[row.session_id || day] ||= { date: day, best_e1rm: 0, top_weight: 0, top_reps: 0, volume: 0, sets: 0 });
      sess.sets += 1;
      sess.volume += row.weight_kg * row.reps;
      if (score > sess.best_e1rm || (score === 0 && row.reps > sess.top_reps && sess.top_weight === 0)) {
        sess.best_e1rm = round1(score);
        sess.top_weight = row.weight_kg;
        sess.top_reps = row.reps;
      }
      if (!ex.best || score > ex.best.e1rm || (score === 0 && ex.best.e1rm === 0 && row.reps > ex.best.reps)) {
        ex.best = { weight: row.weight_kg, reps: row.reps, e1rm: round1(score), date: day };
      }
      if (row.is_pr) ex.prs.push({ weight: row.weight_kg, reps: row.reps, e1rm: round1(score), date: day });
      const wk = ymd(weekStart(row.performed_at));
      weekly[wk] = (weekly[wk] || 0) + row.weight_kg * row.reps;
    }
    const exercises = Object.values(byEx).map((ex) => {
      const sessions = Object.values(ex.sessions).map((s) => ({ ...s, volume: Math.round(s.volume) }));
      const first = sessions[0]?.best_e1rm || 0;
      const last = sessions[sessions.length - 1]?.best_e1rm || 0;
      return {
        name: ex.name, total_sets: ex.total_sets, best: ex.best, prs: ex.prs, sessions,
        last_date: sessions[sessions.length - 1]?.date || null,
        change_pct: first > 0 ? Math.round(((last - first) / first) * 100) : null
      };
    }).sort((a, b) => (b.last_date || '').localeCompare(a.last_date || '') || b.total_sets - a.total_sets);

    const allPrs = exercises.flatMap((e) => e.prs.map((p) => ({ exercise: e.name, ...p }))).sort((a, b) => b.date.localeCompare(a.date));
    res.json({
      success: true,
      exercises,
      recentPrs: allPrs.slice(0, 12),
      weeklyVolume: Object.entries(weekly).map(([week, volume]) => ({ week, volume: Math.round(volume) })).slice(-12),
      totals: { sessions: new Set(r.rows.map((x) => x.session_id)).size, sets: r.rows.length, prs: allPrs.length }
    });
  } catch (e) {
    sendError(res, e, 'Failed to load strength progress');
  }
});

module.exports = router;

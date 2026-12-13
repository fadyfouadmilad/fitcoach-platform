/**
 * Daily habits chosen by the coach, ticked by the client, with streaks.
 *
 * Client: GET  /api/habits/me                     today's habits, streaks, last 14 days
 *         POST /api/habits/me/:habitId/toggle     { date? } today or yesterday only
 * Coach:  GET  /api/habits/client/:clientId       habits + 30-day adherence
 *         PUT  /api/habits/client/:clientId       { habits: [{ id?, label_en, label_ar, icon, target }] }
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const { clientOnly, ymd, dateStr, addDays, claimReminder, sendError, httpError } = require('../utils/coaching');
const notifications = require('../services/notificationService');

const ICONS = ['water', 'sleep', 'meals', 'workout', 'steps', 'weight', 'protein', 'veggies', 'stretch', 'check'];
const DEFAULT_HABITS = [
  { label_en: 'Drink 3 L of water', label_ar: 'اشرب 3 لتر مياه', icon: 'water', target: '3 L' },
  { label_en: 'Sleep 7+ hours', label_ar: 'نوم 7 ساعات أو أكثر', icon: 'sleep', target: '7 h' },
  { label_en: 'Eat all planned meals', label_ar: 'التزم بكل الوجبات', icon: 'meals', target: null },
  { label_en: 'Train or stay active', label_ar: 'تمرّن أو تحرّك', icon: 'workout', target: null },
  { label_en: '8,000 steps', label_ar: '8,000 خطوة', icon: 'steps', target: '8000' }
];
const MILESTONES = [3, 7, 14, 30, 60, 100];

const ensureHabits = async (clientId) => {
  const r = await pool.query('SELECT * FROM client_habits WHERE client_id = $1 ORDER BY display_order, id', [clientId]);
  if (r.rows.length) return r.rows;
  for (const [i, h] of DEFAULT_HABITS.entries()) {
    await pool.query(
      'INSERT INTO client_habits (client_id, label_en, label_ar, icon, target, display_order) VALUES ($1,$2,$3,$4,$5,$6)',
      [clientId, h.label_en, h.label_ar, h.icon, h.target, i]
    );
  }
  return (await pool.query('SELECT * FROM client_habits WHERE client_id = $1 ORDER BY display_order, id', [clientId])).rows;
};

/** Consecutive days ending today (or yesterday, if today isn't done yet) where `isDone(day)` holds. */
const streakFrom = (isDone, today) => {
  let d = isDone(today) ? today : addDays(today, -1);
  let n = 0;
  while (isDone(d) && n < 400) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
};

const buildState = async (clientId) => {
  const habits = (await ensureHabits(clientId)).filter((h) => h.is_active !== false);
  const since = ymd(addDays(new Date(), -120));
  const logs = await pool.query('SELECT habit_id, log_date FROM habit_logs WHERE client_id = $1 AND log_date >= $2', [clientId, since]);
  const done = new Set(logs.rows.map((l) => `${l.habit_id}|${dateStr(l.log_date)}`));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = ymd(today);
  const allDone = (d) => habits.length > 0 && habits.every((h) => done.has(`${h.id}|${ymd(d)}`));

  const days = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = addDays(today, -i);
    const n = habits.filter((h) => done.has(`${h.id}|${ymd(d)}`)).length;
    days.push({ date: ymd(d), done: n, total: habits.length });
  }
  let best = 0;
  let run = 0;
  for (let i = 119; i >= 0; i -= 1) {
    run = allDone(addDays(today, -i)) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return {
    date: todayStr,
    habits: habits.map((h) => ({
      id: h.id, label_en: h.label_en, label_ar: h.label_ar, icon: h.icon, target: h.target,
      done: done.has(`${h.id}|${todayStr}`),
      doneYesterday: done.has(`${h.id}|${ymd(addDays(today, -1))}`),
      streak: streakFrom((d) => done.has(`${h.id}|${ymd(d)}`), today)
    })),
    perfectStreak: streakFrom(allDone, today),
    bestStreak: best,
    last14: days,
    adherence7: (() => {
      const last7 = days.slice(-7);
      const total = last7.reduce((t, d) => t + d.total, 0);
      return total ? Math.round((last7.reduce((t, d) => t + d.done, 0) * 100) / total) : 0;
    })(),
    milestones: MILESTONES
  };
};

router.get('/me', [authMiddleware, clientOnly], async (req, res) => {
  try {
    res.json({ success: true, ...(await buildState(req.user.id)) });
  } catch (e) {
    sendError(res, e, 'Failed to load habits');
  }
});

router.post('/me/:habitId/toggle', [authMiddleware, clientOnly], async (req, res) => {
  try {
    const clientId = req.user.id;
    const h = await pool.query('SELECT id FROM client_habits WHERE id = $1 AND client_id = $2 AND is_active = TRUE', [req.params.habitId, clientId]);
    if (!h.rows[0]) throw httpError(404, 'Habit not found');
    const today = new Date();
    const allowed = [ymd(today), ymd(addDays(today, -1))];
    const date = req.body?.date || allowed[0];
    if (!allowed.includes(date)) throw httpError(400, 'You can only tick today or yesterday', 'date_not_allowed');
    const del = await pool.query('DELETE FROM habit_logs WHERE habit_id = $1 AND log_date = $2', [h.rows[0].id, date]);
    if (!del.rowCount) {
      await pool.query('INSERT IGNORE INTO habit_logs (client_id, habit_id, log_date) VALUES ($1,$2,$3)', [clientId, h.rows[0].id, date]);
    }
    const state = await buildState(clientId);
    let milestone = null;
    if (MILESTONES.includes(state.perfectStreak)) {
      // once per streak run: keyed on the day the run started
      const startedOn = ymd(addDays(new Date(), -(state.perfectStreak - 1)));
      if (await claimReminder(clientId, 'streak', `${state.perfectStreak}-${startedOn}`)) {
        milestone = state.perfectStreak;
        notifications.createNotification({
          userId: clientId, type: 'streak_milestone',
          titleEn: `🔥 ${milestone}-day streak!`, titleAr: `🔥 ${milestone} يوم متتالي!`,
          messageEn: `You completed all your habits ${milestone} days in a row. Keep it going!`,
          messageAr: `أكملت كل عاداتك ${milestone} يوم متتالي. استمر!`,
          url: '/client-dashboard'
        }).catch(() => {});
      }
    }
    res.json({ success: true, ...state, milestone });
  } catch (e) {
    sendError(res, e, 'Failed to update habit');
  }
});

router.get('/client/:clientId', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const id = req.params.clientId;
    const u = await pool.query('SELECT id FROM users WHERE id = $1', [id]);
    if (!u.rows[0]) throw httpError(404, 'Client not found');
    const state = await buildState(id);
    const all = await pool.query('SELECT * FROM client_habits WHERE client_id = $1 ORDER BY display_order, id', [id]);
    const since = ymd(addDays(new Date(), -29));
    const logs = await pool.query('SELECT habit_id, COUNT(*) AS n FROM habit_logs WHERE client_id = $1 AND log_date >= $2 GROUP BY habit_id', [id, since]);
    const counts = Object.fromEntries(logs.rows.map((l) => [l.habit_id, parseInt(l.n, 10)]));
    res.json({
      success: true,
      ...state,
      icons: ICONS,
      all: all.rows.map((h) => ({ ...h, adherence30: Math.round(((counts[h.id] || 0) * 100) / 30) }))
    });
  } catch (e) {
    sendError(res, e, 'Failed to load habits');
  }
});

router.put('/client/:clientId', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const id = req.params.clientId;
    const list = Array.isArray(req.body?.habits) ? req.body.habits : null;
    if (!list || list.length > 12) throw httpError(400, 'Send 0-12 habits');
    const u = await pool.query('SELECT id FROM users WHERE id = $1', [id]);
    if (!u.rows[0]) throw httpError(404, 'Client not found');
    const existing = await pool.query('SELECT id FROM client_habits WHERE client_id = $1', [id]);
    const keep = new Set();
    for (const [i, h] of list.entries()) {
      const en = String(h.label_en || '').trim().slice(0, 120);
      const ar = String(h.label_ar || '').trim().slice(0, 120) || en;
      if (!en && !ar) throw httpError(400, `Habit ${i + 1} needs a name`);
      const icon = ICONS.includes(h.icon) ? h.icon : 'check';
      const target = h.target ? String(h.target).slice(0, 120) : null;
      const hid = parseInt(h.id, 10);
      if (hid && existing.rows.some((x) => x.id === hid)) {
        await pool.query('UPDATE client_habits SET label_en=$1, label_ar=$2, icon=$3, target=$4, display_order=$5, is_active=TRUE WHERE id=$6', [en || ar, ar, icon, target, i, hid]);
        keep.add(hid);
      } else {
        const r = await pool.query('INSERT INTO client_habits (client_id, label_en, label_ar, icon, target, display_order) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [id, en || ar, ar, icon, target, i]);
        keep.add(r.rows[0].id);
      }
    }
    // Removed habits are deactivated (not deleted) so their history stays
    for (const x of existing.rows) {
      if (!keep.has(x.id)) await pool.query('UPDATE client_habits SET is_active = FALSE WHERE id = $1', [x.id]);
    }
    if (list.length === 0 && existing.rows.length === 0) {
      // keep "no habits" from re-seeding defaults
      await pool.query("INSERT INTO client_habits (client_id, label_en, label_ar, icon, is_active) VALUES ($1, 'placeholder', 'placeholder', 'check', FALSE)", [id]);
    }
    res.json({ success: true });
  } catch (e) {
    sendError(res, e, 'Failed to save habits');
  }
});

module.exports = router;

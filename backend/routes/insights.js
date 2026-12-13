/**
 * Coach "needs attention" inbox: one list of everything that needs the coach today.
 * GET /api/insights/attention
 */
const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const { captainEmail, clientName, ymd, dateStr, addDays, weekStart, sendError } = require('../utils/coaching');
const { checkinDay, dueDateFor } = require('./checkins');

const INACTIVE_DAYS = 3;

router.get('/attention', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const now = new Date();
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const clients = (await pool.query(
      `SELECT id, first_name, last_name, email, account_status, subscription_status, subscription_end, created_at
       FROM users WHERE LOWER(email) <> $1 AND account_status IN ('active', 'pending')`,
      [captainEmail()]
    )).rows;
    const ids = clients.map((c) => c.id);
    const items = [];
    if (!ids.length) return res.json({ success: true, items, counts: {} });
    const inList = ids.join(',');

    const [lastActivity, unread, submitted, intake, weights, lastCheckins] = await Promise.all([
      pool.query(
        `SELECT client_id, MAX(at) AS last_at FROM (
           SELECT client_id, completed_at AS at FROM workout_progress WHERE client_id IN (${inList})
           UNION ALL SELECT client_id, created_at FROM habit_logs WHERE client_id IN (${inList})
           UNION ALL SELECT client_id, recorded_at FROM weight_tracking WHERE client_id IN (${inList})
           UNION ALL SELECT client_id, created_at FROM check_ins WHERE client_id IN (${inList})
           UNION ALL SELECT client_id, created_at FROM messages WHERE sender_role = 'client' AND client_id IN (${inList})
         ) a GROUP BY client_id`
      ),
      pool.query(`SELECT client_id, COUNT(*) AS n, MIN(created_at) AS since FROM messages WHERE sender_role = 'client' AND read_at IS NULL AND client_id IN (${inList}) GROUP BY client_id`),
      pool.query(`SELECT id, client_id, week_start, created_at, updated_at FROM check_ins WHERE status = 'submitted' AND client_id IN (${inList})`),
      pool.query(`SELECT client_id, data, submitted_at FROM client_intake WHERE client_id IN (${inList})`),
      pool.query(`SELECT client_id, weight, recorded_at FROM weight_tracking WHERE client_id IN (${inList}) AND recorded_at >= $1 ORDER BY recorded_at ASC`, [ymd(addDays(today, -28))]),
      pool.query(`SELECT client_id, MAX(week_start) AS last_week FROM check_ins WHERE client_id IN (${inList}) GROUP BY client_id`)
    ]);
    const byClient = (rows) => Object.fromEntries(rows.map((r) => [r.client_id, r]));
    const activity = byClient(lastActivity.rows);
    const unreadBy = byClient(unread.rows);
    const intakeBy = byClient(intake.rows);
    const lastCheckinBy = byClient(lastCheckins.rows);
    const weightsBy = {};
    for (const w of weights.rows) (weightsBy[w.client_id] ||= []).push(w);

    const day = await checkinDay();
    const thisDue = dueDateFor(day);
    // most recent check-in day that has passed (this week's if today >= due, else last week's)
    const lastDue = today >= thisDue ? thisDue : addDays(thisDue, -7);
    const lastDueWeek = ymd(weekStart(lastDue));

    for (const c of clients) {
      const base = { clientId: c.id, name: clientName(c), email: c.email };
      if (c.account_status === 'pending') {
        items.push({ ...base, type: 'pending_approval', severity: 'high', since: c.created_at, detail: { hasIntake: Boolean(intakeBy[c.id]) } });
        continue;
      }
      const u = unreadBy[c.id];
      if (u) items.push({ ...base, type: 'unread_messages', severity: 'high', since: u.since, detail: { count: parseInt(u.n, 10) } });

      if (c.subscription_end) {
        const end = new Date(c.subscription_end);
        const days = Math.ceil((end - now) / 86400000);
        if (days < 0 && days >= -30) items.push({ ...base, type: 'expired', severity: 'high', since: c.subscription_end, detail: { days: -days } });
        else if (days >= 0 && days <= 7) items.push({ ...base, type: 'expiring', severity: days <= 3 ? 'high' : 'medium', since: c.subscription_end, detail: { days } });
      }

      const last = activity[c.id]?.last_at ? new Date(activity[c.id].last_at) : null;
      const quietDays = Math.floor((now - (last || new Date(c.created_at))) / 86400000);
      if (quietDays >= INACTIVE_DAYS) items.push({ ...base, type: 'inactive', severity: quietDays >= 7 ? 'high' : 'medium', since: last || c.created_at, detail: { days: quietDays, never: !last } });

      // Missed the most recent check-in (only for clients who joined before that week)
      const lastWeek = lastCheckinBy[c.id]?.last_week ? dateStr(lastCheckinBy[c.id].last_week) : null;
      if (new Date(c.created_at) < weekStart(lastDue) && (!lastWeek || lastWeek < lastDueWeek)) {
        items.push({ ...base, type: 'missed_checkin', severity: 'medium', since: ymd(lastDue), detail: { lastCheckIn: lastWeek } });
      }

      // Weight moving against the goal over the last 2-4 weeks
      const ws = weightsBy[c.id] || [];
      const goal = intakeBy[c.id] ? (typeof intakeBy[c.id].data === 'string' ? JSON.parse(intakeBy[c.id].data) : intakeBy[c.id].data).goal : null;
      if (ws.length >= 2 && (goal === 'lose_fat' || goal === 'build_muscle')) {
        const first = ws[0];
        const lastW = ws[ws.length - 1];
        const spanDays = (new Date(lastW.recorded_at) - new Date(first.recorded_at)) / 86400000;
        const change = Math.round((lastW.weight - first.weight) * 10) / 10;
        if (spanDays >= 10 && ((goal === 'lose_fat' && change > 0.3) || (goal === 'build_muscle' && change < -0.3))) {
          items.push({ ...base, type: 'weight_trend', severity: 'medium', since: lastW.recorded_at, detail: { change, goal, days: Math.round(spanDays) } });
        }
      }
    }
    for (const s of submitted.rows) {
      const c = clients.find((x) => x.id === s.client_id);
      if (c) items.push({ clientId: c.id, name: clientName(c), email: c.email, type: 'checkin_review', severity: 'high', since: s.updated_at || s.created_at, detail: { checkInId: s.id, week: dateStr(s.week_start) } });
    }
    const recentIntake = intake.rows.filter((i) => new Date(i.submitted_at) > addDays(now, -3));
    for (const i of recentIntake) {
      const c = clients.find((x) => x.id === i.client_id);
      if (c && c.account_status === 'active') items.push({ clientId: c.id, name: clientName(c), email: c.email, type: 'new_intake', severity: 'low', since: i.submitted_at, detail: {} });
    }

    const rank = { high: 0, medium: 1, low: 2 };
    items.sort((a, b) => rank[a.severity] - rank[b.severity] || new Date(a.since) - new Date(b.since));
    const counts = items.reduce((m, i) => ({ ...m, [i.type]: (m[i.type] || 0) + 1 }), {});
    res.json({ success: true, items, counts, total: items.length, clientsNeedingAttention: new Set(items.map((i) => i.clientId)).size, activeClients: clients.filter((c) => c.account_status === 'active').length });
  } catch (e) {
    sendError(res, e, 'Failed to load attention list');
  }
});

module.exports = router;

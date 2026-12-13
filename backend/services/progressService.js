const pool = require('../config/database');

const getWeightHistory = async (clientId) => {
  const result = await pool.query(
    `SELECT * FROM weight_tracking 
     WHERE client_id = $1 
     ORDER BY recorded_at DESC`,
    [clientId]
  );
  return result.rows;
};

// The coach a weight entry belongs to: the client's assigned coach, else the head coach.
const resolveCoachId = async (clientId) => {
  const r = await pool.query(
    `SELECT COALESCE(
        (SELECT assigned_coach_id FROM users WHERE id = $1),
        (SELECT id FROM users WHERE LOWER(email) = LOWER($2) LIMIT 1),
        (SELECT id FROM users WHERE role = 'coach' ORDER BY id LIMIT 1)
      ) AS coach_id`,
    [clientId, process.env.CAPTAIN_EMAIL || 'captain@fitness.com']
  );
  return r.rows[0]?.coach_id || null;
};

const logWeight = async ({ clientId, coachId, weight, bodyFat, muscles, water, notes }) => {
  if (!Number.isFinite(weight) || weight < 20 || weight > 400) {
    throw { statusCode: 400, message: 'Weight must be between 20 and 400 kg' };
  }
  coachId = await resolveCoachId(clientId);
  const result = await pool.query(
    `INSERT INTO weight_tracking 
     (client_id, coach_id, weight, body_fat_percentage, muscles_percentage, water_percentage, notes, recorded_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
     RETURNING *`,
    [clientId, coachId, weight, bodyFat || null, muscles || null, water || null, notes || null]
  );
  return result.rows[0];
};

/**
 * Everything the client home screen needs, from real data.
 */
const getClientOverview = async (clientId) => {
  const [userRes, subRes, weightRes, weekRes, totalRes] = await Promise.all([
    pool.query(
      `SELECT u.first_name, u.training_goals, u.nutrition_plan, u.subscription_start, u.subscription_end,
              u.subscription_cycle, u.subscription_status,
              c.first_name AS coach_first_name, c.last_name AS coach_last_name, c.name AS coach_name
       FROM users u
       LEFT JOIN users c ON c.id = COALESCE(u.assigned_coach_id, (SELECT id FROM users WHERE role = 'coach' ORDER BY id LIMIT 1))
       WHERE u.id = $1`,
      [clientId]
    ),
    pool.query(
      `SELECT plan_type, start_date, end_date, status FROM subscriptions
       WHERE client_id = $1 ORDER BY (status = 'active') DESC, end_date DESC LIMIT 1`,
      [clientId]
    ),
    pool.query(
      `SELECT weight, body_fat_percentage, recorded_at FROM weight_tracking
       WHERE client_id = $1 ORDER BY recorded_at DESC, id DESC LIMIT 12`,
      [clientId]
    ),
    pool.query(
      `SELECT DATE(completed_at) AS day, COUNT(*) AS sessions,
              SUM(duration_seconds) AS seconds, SUM(calories_burned) AS calories
       FROM workout_progress
       WHERE client_id = $1 AND completed_at >= CURRENT_DATE - INTERVAL 6 DAY
       GROUP BY DATE(completed_at)`,
      [clientId]
    ),
    pool.query('SELECT COUNT(*) AS n FROM workout_progress WHERE client_id = $1', [clientId])
  ]);

  const u = userRes.rows[0] || {};
  const sub = subRes.rows[0] || null;
  const start = sub?.start_date || u.subscription_start || null;
  const end = sub?.end_date || u.subscription_end || null;
  const daysLeft = end ? Math.ceil((new Date(end) - Date.now()) / 86400000) : null;
  const totalDays = start && end ? Math.max(1, Math.round((new Date(end) - new Date(start)) / 86400000)) : null;

  const weights = weightRes.rows.reverse().map((w) => ({
    weight: parseFloat(w.weight),
    body_fat: w.body_fat_percentage != null ? parseFloat(w.body_fat_percentage) : null,
    date: w.recorded_at
  }));

  const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const byDay = new Map(weekRes.rows.map((r) => [localDay(new Date(r.day)), r]));
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const r = byDay.get(localDay(d));
    week.push({
      date: localDay(d),
      sessions: r ? parseInt(r.sessions, 10) : 0,
      minutes: r ? Math.round((parseInt(r.seconds, 10) || 0) / 60) : 0,
      calories: r ? parseInt(r.calories, 10) || 0 : 0
    });
  }

  return {
    coach: {
      name: u.coach_name || [u.coach_first_name, u.coach_last_name].filter(Boolean).join(' ') || null,
      training_goals: u.training_goals || null,
      nutrition_notes: u.nutrition_plan || null
    },
    subscription: {
      plan: sub?.plan_type || u.subscription_cycle || null,
      status: daysLeft != null && daysLeft < 0 ? 'expired' : (sub?.status || u.subscription_status || 'inactive'),
      start_date: start,
      end_date: end,
      days_left: daysLeft,
      total_days: totalDays
    },
    weight: {
      entries: weights,
      current: weights.length ? weights[weights.length - 1].weight : null,
      start: weights.length ? weights[0].weight : null,
      change: weights.length > 1 ? +(weights[weights.length - 1].weight - weights[0].weight).toFixed(1) : null
    },
    training: {
      week,
      sessions_this_week: week.reduce((s, d) => s + d.sessions, 0),
      minutes_this_week: week.reduce((s, d) => s + d.minutes, 0),
      total_sessions: parseInt(totalRes.rows[0]?.n || 0, 10)
    }
  };
};

const getClientProfile = async (clientId) => {
  const result = await pool.query(
    `SELECT id, name, username, email, first_name, last_name, phone, facebook_profile, subscription_status, subscription_end, created_at
     FROM users WHERE id = $1`,
    [clientId]
  );
  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'Client profile not found' };
  }
  return result.rows[0];
};

const updateClientProfile = async (clientId, { first_name, last_name, phone, facebook_profile }) => {
  const result = await pool.query(
    `UPDATE users 
     SET first_name = $1, last_name = $2, phone = $3, facebook_profile = $4, name = $5, updated_at = CURRENT_TIMESTAMP
     WHERE id = $6 RETURNING id, email, first_name, last_name, phone, facebook_profile`,
    [first_name, last_name, phone, facebook_profile, `${first_name} ${last_name}`, clientId]
  );
  
  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'Client profile not found' };
  }
  
  return result.rows[0];
};

const getClientsList = async () => {
  const sql = `SELECT u.id, u.email, u.username, u.first_name, u.last_name, u.phone, u.user_type,
                u.created_at, u.account_status, u.country,
                COALESCE(s.status, 'not_subscribed') as subscription_status,
                s.end_date as subscription_expiry,
                (SELECT weight FROM weight_tracking WHERE client_id = u.id ORDER BY recorded_at DESC LIMIT 1) as current_weight,
                (SELECT MAX(created_at) FROM activity_logs WHERE user_id = u.id) as last_activity
               FROM users u
               LEFT JOIN subscriptions s ON u.id = s.client_id 
                 AND s.id = (SELECT id FROM subscriptions WHERE client_id = u.id ORDER BY created_at DESC LIMIT 1)
               WHERE u.user_type = 'client'
               ORDER BY u.created_at DESC`;
  const result = await pool.query(sql);
  return result.rows;
};

const getClientDetails = async (clientId) => {
  const userResult = await pool.query(
    `SELECT id, name, username, email, first_name, last_name, phone, facebook_profile, subscription_status, subscription_end, created_at,
            gender, age, country, city, client_tags, ai_features_enabled, account_status
     FROM users WHERE id = $1`,
    [clientId]
  );

  if (userResult.rows.length === 0) {
    throw { statusCode: 404, message: 'Client not found' };
  }

  const subsResult = await pool.query(
    `SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [clientId]
  );

  // Expired check
  if (subsResult.rows.length > 0) {
    const sub = subsResult.rows[0];
    if (new Date(sub.end_date) < new Date() && sub.status === 'active') {
      await pool.query(
        `UPDATE subscriptions SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [sub.id]
      );
      sub.status = 'inactive';
    }
  }

  const weightHistoryResult = await pool.query(
    'SELECT * FROM weight_tracking WHERE client_id = $1 ORDER BY recorded_at DESC LIMIT 30',
    [clientId]
  );

  return {
    client: userResult.rows[0],
    subscription: subsResult.rows.length ? subsResult.rows[0] : null,
    weight_history: weightHistoryResult.rows
  };
};

const deactivateCoachAccount = async (coachId, email) => {
  const userResult = await pool.query('SELECT email FROM users WHERE id = $1', [coachId]);
  if (!userResult.rows[0] || userResult.rows[0].email !== email) {
    throw { statusCode: 400, message: 'Email does not match your account' };
  }

  // Delete workouts & exercise logs cascade
  await pool.query(`DELETE FROM workouts WHERE coach_id = $1`, [coachId]);
  await pool.query(`DELETE FROM diet_plans WHERE coach_id = $1`, [coachId]);
  await pool.query(`DELETE FROM subscriptions WHERE coach_id = $1`, [coachId]);
  await pool.query(`DELETE FROM activity_logs WHERE user_id = $1`, [coachId]);
  await pool.query(`DELETE FROM users WHERE id = $1`, [coachId]);
  return true;
};

module.exports = {
  getWeightHistory,
  getClientOverview,
  logWeight,
  getClientProfile,
  updateClientProfile,
  getClientsList,
  getClientDetails,
  deactivateCoachAccount
};

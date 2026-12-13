const pool = require('../config/database');

/**
 * Make sure an active coach -> client assignment exists (the coach views rely on it).
 */
const ensureCoachAssignment = async (coachId, clientId) => {
  const assignCheck = await pool.query(
    'SELECT id FROM coach_assignments WHERE coach_id = $1 AND player_id = $2 LIMIT 1',
    [coachId, clientId]
  );
  if (assignCheck.rows.length > 0) {
    await pool.query(
      "UPDATE coach_assignments SET status = 'active', updated_at = CURRENT_TIMESTAMP WHERE id = $1",
      [assignCheck.rows[0].id]
    );
  } else {
    await pool.query(
      "INSERT INTO coach_assignments (coach_id, player_id, status) VALUES ($1, $2, 'active')",
      [coachId, clientId]
    );
  }
};

const updateSubscription = async ({ coachId, clientId, planType, durationDays, price }) => {
  // Check if client exists
  const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [clientId]);
  if (userCheck.rows.length === 0) {
    throw { statusCode: 404, message: 'Client not found' };
  }

  // Check if active subscription exists
  const existingSub = await pool.query(
    `SELECT id FROM subscriptions WHERE client_id = $1 AND status = 'active' LIMIT 1`,
    [clientId]
  );

  let result;
  const startDate = new Date();
  const endDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

  if (existingSub.rows.length > 0) {
    // Update existing subscription
    result = await pool.query(
      `UPDATE subscriptions 
       SET plan_type = $1, duration_days = $2, price = $3, end_date = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 RETURNING *`,
      [planType, durationDays, price, endDate, existingSub.rows[0].id]
    );
  } else {
    // Insert new subscription
    result = await pool.query(
      `INSERT INTO subscriptions (client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'active') RETURNING *`,
      [clientId, coachId, planType, price, durationDays, startDate, endDate]
    );
  }

  // Update user profile status cache
  await pool.query(
    `UPDATE users 
     SET subscription_status = 'active', subscription_start = $1, subscription_end = $2, subscription_cycle = $3
     WHERE id = $4`,
    [startDate, endDate, planType, clientId]
  );

  await ensureCoachAssignment(coachId, clientId);

  return result.rows[0];
};

module.exports = {
  updateSubscription,
  ensureCoachAssignment
};

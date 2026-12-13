const pool = require('../backend/config/database');

(async () => {
  try {
    const res = await pool.query(
      `UPDATE subscriptions SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE end_date < NOW() AND status = 'active' RETURNING id`);
    console.log('Marked subscriptions inactive:', res.rowCount);
    if (res.rowCount > 0) console.log('IDs:', res.rows.map(r => r.id).join(', '));
    await pool.end();
    process.exit(0);
  } catch (err) {
    console.error('Error marking expired subscriptions:', err);
    await pool.end();
    process.exit(1);
  }
})();
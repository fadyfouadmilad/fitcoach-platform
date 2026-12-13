const pool = require('../backend/config/database');

const deleteSignupAccounts = async () => {
  try {
    const coachEmail = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    console.log(`Connecting to database "${process.env.DB_NAME}"...`);
    
    // Find the coach user to protect it
    const coachRes = await pool.query('SELECT id, email FROM users WHERE LOWER(email) = $1', [coachEmail]);
    let coachId = null;
    if (coachRes.rows.length > 0) {
      coachId = coachRes.rows[0].id;
      console.log(`Found coach account with ID: ${coachId}, Email: ${coachRes.rows[0].email}`);
    } else {
      console.log('⚠️ Coach account not found. Will delete all accounts except those with user_type = \'coach\'.');
    }

    console.log('Deleting completed workouts for all clients...');
    if (coachId) {
      await pool.query('DELETE FROM completed_workouts WHERE client_id != $1', [coachId]);
    } else {
      await pool.query(
        'DELETE FROM completed_workouts WHERE client_id IN (SELECT id FROM users WHERE user_type != \'coach\')'
      );
    }

    console.log('Deleting signup accounts from users table...');
    let deleteRes;
    if (coachId) {
      deleteRes = await pool.query(
        'DELETE FROM users WHERE id != $1 AND user_type != \'coach\' RETURNING id, email, username',
        [coachId]
      );
    } else {
      deleteRes = await pool.query(
        'DELETE FROM users WHERE user_type != \'coach\' RETURNING id, email, username'
      );
    }

    console.log(`\n✅ Successfully deleted ${deleteRes.rows.length} signup accounts:`);
    deleteRes.rows.forEach(user => {
      console.log(`   - ID: ${user.id}, Username: ${user.username}, Email: ${user.email}`);
    });

    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to delete accounts:', error.message || error);
    await pool.end();
    process.exit(1);
  }
};

deleteSignupAccounts();

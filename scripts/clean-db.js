const pool = require('../backend/config/database');

const cleanDb = async () => {
  console.log('🧹 Starting database cleanup...');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Delete progress and workouts logging data
    console.log('- Clearing completed workouts and progress tracking...');
    await client.query('DELETE FROM completed_workouts');
    await client.query('DELETE FROM weight_tracking');
    await client.query('DELETE FROM workout_progress');
    await client.query('DELETE FROM meal_history');
    await client.query('DELETE FROM favorite_recipes');
    await client.query('DELETE FROM generated_recipes');
    await client.query('DELETE FROM client_recipes');
    
    // 2. Delete logs, system attempts, and sessions
    console.log('- Clearing logs, sessions, and request history...');
    await client.query('DELETE FROM ai_requests');
    await client.query('DELETE FROM notifications');
    await client.query('DELETE FROM activity_logs');
    await client.query('DELETE FROM user_sessions');
    await client.query('DELETE FROM login_attempts');
    await client.query('DELETE FROM email_verification_logs');
    await client.query('DELETE FROM otp_verification_logs');

    // 3. Clear plans & subscription assignments
    console.log('- Clearing client plan assignments and templates...');
    await client.query('DELETE FROM coach_assignments');
    await client.query('DELETE FROM workout_exercises');
    await client.query('DELETE FROM workout_plans');
    await client.query('DELETE FROM diet_meals');
    await client.query('DELETE FROM diet_plans');
    await client.query('DELETE FROM subscriptions');

    // 4. Delete client accounts and preserve ONLY the coach account
    console.log('- Removing all client user accounts...');
    const coachEmail = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    
    // Check if coach account exists first
    const coachRes = await client.query('SELECT id FROM users WHERE email = $1', [coachEmail]);
    if (coachRes.rows.length === 0) {
      console.log('📝 Coach account not found. Creating active coach user...');
      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash('CoachPassword123!', 10);
      await client.query(`
        INSERT INTO users (
          email, username, password_hash, first_name, last_name, 
          user_type, email_verified, account_status
        ) VALUES ($1, 'coach', $2, 'Captain', 'User', 'coach', true, 'active')
      `, [coachEmail, hashedPassword]);
    } else {
      console.log('✅ Found coach account. Ensuring it is active...');
      await client.query(`
        UPDATE users 
        SET user_type = 'coach', email_verified = true, account_status = 'active'
        WHERE email = $1
      `, [coachEmail]);
    }

    // Now delete all other users
    await client.query('DELETE FROM users WHERE email != $1', [coachEmail]);
    
    await client.query('COMMIT');
    console.log('✨ Database cleaned successfully! Keep only the coach account.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Database cleanup failed:', err);
  } finally {
    client.release();
    await pool.end();
  }
};

cleanDb();

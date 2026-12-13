const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { authMiddleware, coachMiddleware } = require('../middleware/roleAuth');
const jwt = require('jsonwebtoken');
const { IS_DEVELOPMENT } = require('../config/env');

// Temporary debug endpoint: GET /api/debug/latest-registrations
// Protected: coachMiddleware (captain only)
router.get('/latest-registrations', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    // Fetch latest users and their subscriptions (if any)
    const sql = `SELECT u.id as user_id, u.email, u.first_name, u.last_name, u.created_at,
                  s.id as subscription_id, s.coach_id, s.plan_type, s.status, s.end_date
                 FROM users u
                 LEFT JOIN subscriptions s ON u.id = s.client_id
                 ORDER BY u.created_at DESC
                 LIMIT 50`;

    const result = await pool.query(sql);
    res.json({ success: true, rows: result.rows });
  } catch (error) {
    console.error('latest-registrations error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Development helper: return a JWT for the captain account to ease local testing
// Only available in development mode
router.get('/login-as-captain', async (req, res) => {
  try {
    console.log('DEBUG /login-as-captain called; IS_DEVELOPMENT=', IS_DEVELOPMENT);
    if (!IS_DEVELOPMENT) return res.status(403).json({ success: false, message: 'Not allowed' });

    const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    console.log('DEBUG captain email:', CAPTAIN_EMAIL);

    const userResult = await pool.query('SELECT id, email, first_name, last_name FROM users WHERE LOWER(email) = $1 LIMIT 1', [CAPTAIN_EMAIL]);
    if (userResult.rows.length === 0) {
      console.warn('DEBUG captain account not found for email:', CAPTAIN_EMAIL);
      return res.status(404).json({ success: false, message: 'Captain account not found' });
    }

    const user = userResult.rows[0];
    try {
      const token = jwt.sign(
        { id: user.id, email: user.email, role: 'coach' },
        process.env.JWT_SECRET || (() => { throw new Error('JWT_SECRET not configured'); })(),
        { expiresIn: '12h' }
      );
      return res.json({ success: true, token, user: { id: user.id, email: user.email, first_name: user.first_name, last_name: user.last_name } });
    } catch (jwtErr) {
      console.error('DEBUG jwt.sign error:', jwtErr && jwtErr.stack ? jwtErr.stack : jwtErr);
      return res.status(500).json({ success: false, message: 'JWT generation error' });
    }
  } catch (error) {
    console.error('login-as-captain error:', error && error.stack ? error.stack : error);
    res.status(500).json({ success: false, message: 'Server error', detail: error.message });
  }
});

// Auto-login helper page (serves HTML with auto token injection)
router.get('/coach-quick-login', (req, res) => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>Coach Auto-Login</title>
        <meta charset="UTF-8">
        <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; 
                   min-height: 100vh; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); margin: 0; }
            .box { background: white; padding: 40px; border-radius: 10px; box-shadow: 0 10px 25px rgba(0,0,0,0.2); text-align: center; }
            h1 { color: #333; margin: 0 0 20px 0; }
            p { color: #666; margin: 10px 0; }
            .loading { color: #667eea; font-weight: bold; }
        </style>
    </head>
    <body>
        <div class="box">
            <h1>🔐 Logging in...</h1>
            <p class="loading">Getting coach token and accessing dashboard...</p>
        </div>
        <script>
            (async function() {
                try {
                    // Get coach token
                    const tokenRes = await fetch('/api/debug/login-as-captain');
                    if (!tokenRes.ok) throw new Error('Token request failed');
                    
                    const { token, user } = await tokenRes.json();
                    if (!token) throw new Error('No token received');
                    
                    // Store in localStorage
                    localStorage.setItem('authToken', token);
                    localStorage.setItem('token', token);
                    localStorage.setItem('coachToken', token);
                    localStorage.setItem('userType', 'coach');
                    localStorage.setItem('userRole', 'coach');
                    if (user) {
                        localStorage.setItem('user', JSON.stringify(user));
                        localStorage.setItem('userEmail', user.email);
                    }
                    
                    // Redirect to dashboard
                    window.location.href = '/coach-dashboard';
                } catch (error) {
                    document.querySelector('p').textContent = '❌ Error: ' + error.message;
                    document.querySelector('p').style.color = '#d32f2f';
                }
            })();
        </script>
    </body>
    </html>
  `;
  res.set('Content-Type', 'text/html; charset=utf-8').send(html);
});

// Debug: get all plan-related records for a client (assignments, subscriptions, plans, exercises, meals)
// Accessible only in development mode to authenticated users
router.get('/client-plans/:clientId', authMiddleware, async (req, res) => {
  try {
    if (!IS_DEVELOPMENT) return res.status(403).json({ success: false, message: 'Not allowed' });
    const { clientId } = req.params;

    const assignments = await pool.query('SELECT * FROM coach_assignments WHERE player_id = $1 ORDER BY created_at DESC', [clientId]);
    const subscriptions = await pool.query('SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC', [clientId]);

    // collect plan ids
    const workoutPlanIds = new Set();
    const dietPlanIds = new Set();
    subscriptions.rows.forEach(s => { if (s.workout_plan_id) workoutPlanIds.add(s.workout_plan_id); if (s.diet_plan_id) dietPlanIds.add(s.diet_plan_id); });
    assignments.rows.forEach(a => { if (a.workout_plan_id) workoutPlanIds.add(a.workout_plan_id); if (a.diet_plan_id) dietPlanIds.add(a.diet_plan_id); });

    const workoutPlans = workoutPlanIds.size ? await pool.query(`SELECT * FROM workout_plans WHERE id MEMBER OF (CAST($1 AS JSON))`, [Array.from(workoutPlanIds)]) : { rows: [] };
    const dietPlans = dietPlanIds.size ? await pool.query(`SELECT * FROM diet_plans WHERE id MEMBER OF (CAST($1 AS JSON))`, [Array.from(dietPlanIds)]) : { rows: [] };

    const exercises = workoutPlans.rows.length ? await pool.query(`SELECT * FROM workout_exercises WHERE workout_plan_id MEMBER OF (CAST($1 AS JSON)) ORDER BY workout_plan_id, day_number, exercise_number`, [workoutPlans.rows.map(p => p.id)]) : { rows: [] };
    const meals = dietPlans.rows.length ? await pool.query(`SELECT * FROM diet_meals WHERE diet_plan_id MEMBER OF (CAST($1 AS JSON)) ORDER BY diet_plan_id, meal_number`, [dietPlans.rows.map(p => p.id)]) : { rows: [] };

    res.json({ success: true, data: { assignments: assignments.rows, subscriptions: subscriptions.rows, workoutPlans: workoutPlans.rows, dietPlans: dietPlans.rows, exercises: exercises.rows, meals: meals.rows } });
  } catch (error) {
    console.error('client-plans debug error:', error);
    res.status(500).json({ success: false, message: 'Server error', detail: error.message });
  }
});

// Debug: list recent coach_assignments that reference workout or diet plans
router.get('/assignments-with-plans', authMiddleware, async (req, res) => {
  try {
    if (!IS_DEVELOPMENT) return res.status(403).json({ success: false, message: 'Not allowed' });
    const sql = `SELECT ca.*, u.first_name, u.last_name FROM coach_assignments ca JOIN users u ON ca.player_id = u.id WHERE (ca.workout_plan_id IS NOT NULL OR ca.diet_plan_id IS NOT NULL) ORDER BY ca.updated_at DESC LIMIT 50`;
    const result = await pool.query(sql);
    res.json({ success: true, rows: result.rows });
  } catch (err) {
    console.error('assignments-with-plans error:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const pool = require('../config/database');
const { authMiddleware } = require('../middleware/auth');
const { selfOrCoach } = require('../utils/coaching');

// API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { success: false, message: 'Too many requests, please try again later.' }
});

// Get client's own profile (authenticated user)
router.get('/', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const userResult = await pool.query(
      'SELECT id, email, first_name, last_name, created_at, updated_at FROM users WHERE id = $1',
      [clientId]
    );
    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = userResult.rows[0];
    res.json({ 
      success: true, 
      data: user
    });
  } catch (error) {
    console.error('[CLIENT-API] Error in GET /:', error.message, error.stack);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get client's own workout plan
router.get('/my-workout', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user?.id;

    // PRIORITY 1: Get most recent active workout directly by client_id (NEW direct link)
    let result = await pool.query(
      `SELECT * FROM workout_plans 
       WHERE client_id = $1 AND status = 'active'
       ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    // PRIORITY 2: Fallback to subscription-based lookup if no direct link
    if (result.rows.length === 0) {
      const subRes = await pool.query(
        `SELECT * FROM subscriptions WHERE client_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 1`,
        [clientId]
      );

      if (subRes.rows.length > 0) {
        const subscription = subRes.rows[0];
        result = await pool.query(
          `SELECT * FROM workout_plans 
           WHERE (subscription_id = $1 OR id = $2) AND status = 'active'
           ORDER BY created_at DESC LIMIT 1`,
          [subscription.id, subscription.workout_plan_id]
        );
      }
    }

    // PRIORITY 3: Coach assignments fallback
    if (result.rows.length === 0) {
      const assignRes = await pool.query(
        `SELECT workout_plan_id FROM coach_assignments WHERE player_id = $1 AND status = 'active' LIMIT 1`,
        [clientId]
      );
      if (assignRes.rows.length && assignRes.rows[0].workout_plan_id) {
        result = await pool.query('SELECT * FROM workout_plans WHERE id = $1 AND status = \'active\' LIMIT 1', [assignRes.rows[0].workout_plan_id]);
      }
    }

    if (result.rows.length === 0) {
      return res.json({ success: true, data: null });
    }

    const plan = result.rows[0];
    // Get exercises for this workout plan (use client_id for filtering too)
    const exercisesResult = await pool.query(
      `SELECT * FROM workout_exercises 
       WHERE workout_plan_id = $1 AND client_id = $2
       ORDER BY day_number, exercise_number`,
      [plan.id, clientId]
    );
    // Build structured schedule
    const WEEKDAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const schedule = {};
    for (const name of WEEKDAY_NAMES) schedule[name] = [];

    for (const ex of exercisesResult.rows) {
      const dayName = WEEKDAY_NAMES[ex.day_number] || 'Sunday';
      schedule[dayName].push({
        id: ex.id,
        exercise_name: ex.exercise_name,
        sets: ex.sets,
        reps: ex.reps,
        rest_seconds: ex.rest_seconds,
        notes: ex.description_en,
        video_url: ex.video_url
      });
    }

    let weeklyDays = [];
    try {
      weeklyDays = plan.weekly_structure ? (typeof plan.weekly_structure === 'string' ? JSON.parse(plan.weekly_structure) : plan.weekly_structure) : [];
    } catch(e) { 
    }

    // Calculate daysWithExercises based on actual schedule, not weekly_structure
    const daysWithExercises = WEEKDAY_NAMES.filter(day => schedule[day] && schedule[day].length > 0);
    const restDays = WEEKDAY_NAMES.filter(day => !daysWithExercises.includes(day));
    res.json({
      success: true,
      data: {
        id: plan.id,
        cycle_name: plan.cycle_name,
        cycle_duration_days: plan.cycle_duration_days,
        total_sessions: plan.total_sessions,
        status: plan.status,
        weekly_days: weeklyDays,
        schedule,
        rest_days: restDays
      }
    });
  } catch (error) {
    console.error('[CLIENT-API] Error fetching client workout:', error.message, error.stack);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get client's own diet plan
router.get('/my-diet', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    // PRIORITY 1: Get most recent active diet directly by client_id (NEW direct link)
    let result = await pool.query(
      `SELECT * FROM diet_plans 
       WHERE client_id = $1 AND status = 'active'
       ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    // PRIORITY 2: Fallback to subscription-based lookup if no direct link
    if (result.rows.length === 0) {
      const subRes = await pool.query(
        `SELECT * FROM subscriptions WHERE client_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 1`,
        [clientId]
      );

      if (subRes.rows.length > 0) {
        const subscription = subRes.rows[0];
        result = await pool.query(
          `SELECT * FROM diet_plans 
           WHERE (subscription_id = $1 OR id = $2) AND status = 'active'
           ORDER BY created_at DESC LIMIT 1`,
          [subscription.id, subscription.diet_plan_id]
        );
      }
    }

    // PRIORITY 3: Coach assignments fallback
    if (result.rows.length === 0) {
      const assignRes = await pool.query(
        `SELECT diet_plan_id FROM coach_assignments WHERE player_id = $1 AND status = 'active' LIMIT 1`,
        [clientId]
      );
      if (assignRes.rows.length && assignRes.rows[0].diet_plan_id) {
        result = await pool.query('SELECT * FROM diet_plans WHERE id = $1 AND status = \'active\' LIMIT 1', [assignRes.rows[0].diet_plan_id]);
      }
    }

    if (result.rows.length === 0) {
      return res.json({ success: true, data: null });
    }

    const plan = result.rows[0];
    // Get meals for this diet plan (use client_id for filtering too)
    const mealsResult = await pool.query(
      `SELECT * FROM diet_meals 
       WHERE diet_plan_id = $1 AND client_id = $2
       ORDER BY meal_number`,
      [plan.id, clientId]
    );
    res.json({
      success: true,
      data: {
        id: plan.id,
        title: plan.title_ar || 'خطة غذائية',
        total_calories: plan.total_calories,
        carbs_percentage: plan.carbs_percentage,
        protein_percentage: plan.protein_percentage,
        fat_percentage: plan.fat_percentage,
        status: plan.status,
        meals: mealsResult.rows.map(m => ({
          id: m.id,
          number: m.meal_number,
          name: m.meal_name_ar,
          calories: m.calories,
          description: m.description_ar,
          ingredients: m.ingredients_ar
        }))
      }
    });
  } catch (error) {
    console.error('[CLIENT-API] Error fetching client diet:', error.message, error.stack);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get client's subscription
router.get('/subscription', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const result = await pool.query(
      `SELECT id, client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status, created_at, updated_at
       FROM subscriptions 
       WHERE client_id = $1 
       ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    let subscription = result.rows.length > 0 ? result.rows[0] : null;
    
    // Check if subscription has expired
    if (subscription && new Date(subscription.end_date) < new Date() && subscription.status === 'active') {
      // Update status to inactive if expired
      await pool.query(
        `UPDATE subscriptions SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [subscription.id]
      );
      subscription.status = 'inactive';
    }
    
    if (subscription) {
    }

    res.json({
      success: true,
      data: subscription
    });
  } catch (error) {
    console.error('Error fetching subscription:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update client profile
router.put('/:clientId', authMiddleware, async (req, res) => {
  try {
    const { clientId } = req.params;
    const { first_name, last_name, phone, age, gender, height } = req.body;

    // Verify user is updating their own profile
    if (req.user.id !== parseInt(clientId)) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const result = await pool.query(
      `UPDATE users SET first_name = $1, last_name = $2, phone = $3, age = $4, gender = $5, height = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING id, email, username, first_name, last_name, phone, age, gender, height`,
      [first_name, last_name, phone, age, gender, height, clientId]
    );

    res.json({ success: true, user: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get client profile
router.get('/:clientId', [authMiddleware, selfOrCoach], async (req, res) => {
  try {
    const { clientId } = req.params;

    const userResult = await pool.query(
      'SELECT id, email, username, first_name, last_name, phone, age, gender, height, created_at FROM users WHERE id = $1 AND user_type = \'client\'',
      [clientId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    const subscriptionResult = await pool.query(
      'SELECT * FROM subscriptions WHERE client_id = $1 AND status = \'active\' ORDER BY created_at DESC LIMIT 1',
      [clientId]
    );

    const dietResult = await pool.query(
      'SELECT * FROM diet_plans WHERE subscription_id = $1 LIMIT 1',
      [subscriptionResult.rows[0]?.id]
    );

    const workoutResult = await pool.query(
      'SELECT * FROM workout_plans WHERE subscription_id = $1 LIMIT 1',
      [subscriptionResult.rows[0]?.id]
    );

    res.json({
      success: true,
      profile: {
        user: userResult.rows[0],
        subscription: subscriptionResult.rows[0] || null,
        diet_plan: dietResult.rows[0] || null,
        workout_plan: workoutResult.rows[0] || null
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Mark single exercise as completed
router.post('/exercises/:exerciseId/complete', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const { exerciseId } = req.params;
    const { completedSets, completedReps, notes } = req.body;

    // Verify client has access to this exercise
    const accessCheck = await pool.query(
      `SELECT we.id FROM workout_exercises we
       JOIN workout_plans wp ON we.workout_plan_id = wp.id
       WHERE we.id = $1 AND we.client_id = $2`,
      [exerciseId, clientId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(403).json({ success: false, message: 'Access denied to this exercise' });
    }

    // Record completion in completed_workouts table
    const result = await pool.query(
      `INSERT INTO completed_workouts 
       (workout_exercise_id, client_id, completed_sets, completed_reps, notes, completed_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       RETURNING *`,
      [exerciseId, clientId, completedSets || null, completedReps || null, notes || null]
    );

    // Log activity
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, resource_id)
       VALUES ($1, $2, $3, $4)`,
      [clientId, 'completed_workout', 'exercise', exerciseId]
    );

    res.status(201).json({
      success: true,
      message: 'Exercise marked as completed',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error completing exercise:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Record complete workout session (all exercises for the day)
router.post('/workouts/complete', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const { workoutPlanId, dayName, durationSeconds, caloriesBurned, completedExercisesCount, totalExercisesCount } = req.body;

    const result = await pool.query(
      `INSERT INTO workout_progress 
       (client_id, workout_plan_id, day_name, duration_seconds, calories_burned, completed_exercises_count, total_exercises_count, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
       RETURNING *`,
      [clientId, workoutPlanId, dayName, durationSeconds, caloriesBurned || 0, completedExercisesCount || 0, totalExercisesCount || 0]
    );

    // Log activity
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, resource_id)
       VALUES ($1, $2, $3, $4)`,
      [clientId, 'completed_workout_session', 'workout_progress', result.rows[0].id]
    );

    res.status(201).json({
      success: true,
      message: 'Workout session completion logged successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error saving workout progress:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get player completed workouts history log
router.get('/workouts/history', authMiddleware, async (req, res) => {
  try {
    const clientId = req.user.id;
    const result = await pool.query(
      `SELECT wp.*, wpl.cycle_name 
       FROM workout_progress wp
       JOIN workout_plans wpl ON wp.workout_plan_id = wpl.id
       WHERE wp.client_id = $1
       ORDER BY wp.completed_at DESC`,
      [clientId]
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching workout history:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;

const pool = require('../config/database');

const WEEKDAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

const getClientWorkout = async (clientId) => {
  // PRIORITY 1: Get most recent active workout directly by client_id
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
    return null;
  }

  const plan = result.rows[0];
  
  // Get exercises for this workout plan
  const exercisesResult = await pool.query(
    `SELECT * FROM workout_exercises 
     WHERE workout_plan_id = $1 AND client_id = $2
     ORDER BY day_number, exercise_number`,
    [plan.id, clientId]
  );

  // Build structured schedule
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
  } catch(e) { }

  const daysWithExercises = WEEKDAY_NAMES.filter(day => schedule[day] && schedule[day].length > 0);
  const restDays = WEEKDAY_NAMES.filter(day => !daysWithExercises.includes(day));

  return {
    id: plan.id,
    cycle_name: plan.cycle_name,
    cycle_duration_days: plan.cycle_duration_days,
    total_sessions: plan.total_sessions,
    status: plan.status,
    weekly_days: weeklyDays,
    schedule,
    rest_days: restDays
  };
};

const completeExercise = async ({ clientId, exerciseId, completedSets, completedReps, notes }) => {
  // Verify client has access to this exercise
  const accessCheck = await pool.query(
    `SELECT we.id FROM workout_exercises we
     JOIN workout_plans wp ON we.workout_plan_id = wp.id
     WHERE we.id = $1 AND we.client_id = $2`,
    [exerciseId, clientId]
  );

  if (accessCheck.rows.length === 0) {
    throw { statusCode: 403, message: 'Access denied to this exercise' };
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

  return result.rows[0];
};

const completeWorkoutSession = async ({ clientId, workoutPlanId, dayName, durationSeconds, caloriesBurned, completedExercisesCount, totalExercisesCount }) => {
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

  return result.rows[0];
};

const getWorkoutHistory = async (clientId) => {
  const result = await pool.query(
    `SELECT wp.*, wpl.cycle_name 
     FROM workout_progress wp
     JOIN workout_plans wpl ON wp.workout_plan_id = wpl.id
     WHERE wp.client_id = $1
     ORDER BY wp.completed_at DESC`,
    [clientId]
  );
  return result.rows;
};

const getWorkoutsForClient = async (clientId) => {
  const plans = await pool.query(
    `SELECT * FROM workout_plans WHERE client_id = $1 ORDER BY created_at DESC`,
    [clientId]
  );
  
  if (plans.rows.length === 0) return [];
  
  const formattedPlans = [];
  for (const plan of plans.rows) {
    const exercises = await pool.query(
      `SELECT * FROM workout_exercises WHERE workout_plan_id = $1 ORDER BY day_number, exercise_number`,
      [plan.id]
    );
    formattedPlans.push({ ...plan, exercises: exercises.rows });
  }
  
  return formattedPlans;
};

const createWorkoutForClient = async ({ coachId, clientId, cycleName, cycleDurationDays, totalSessions, weekly_days, exercises }) => {
  let subscriptionId = null;

  // Verify active subscription
  const subRes = await pool.query(
    `SELECT id FROM subscriptions WHERE client_id = $1 AND status = 'active' LIMIT 1`,
    [clientId]
  );

  if (subRes.rows.length > 0) {
    subscriptionId = subRes.rows[0].id;
  } else {
    // Check if there is any subscription record at all for this client
    const existingSubRes = await pool.query(
      `SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    if (existingSubRes.rows.length > 0) {
      const sub = existingSubRes.rows[0];
      // Reactivate this subscription by setting status = 'active' and extend end_date if expired
      let endDate = new Date(sub.end_date);
      if (endDate < new Date()) {
        // Extend subscription by 90 days from now
        endDate = new Date(Date.now() + 90*24*60*60*1000);
      }
      await pool.query(
        `UPDATE subscriptions SET status = 'active', end_date = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [endDate, sub.id]
      );
      // Also sync user table cache fields
      await pool.query(
        `UPDATE users SET subscription_status = 'active', subscription_end = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [endDate, clientId]
      );
      subscriptionId = sub.id;
    } else {
      // Find coachId from assignments if not provided
      let finalCoachId = coachId;
      if (!finalCoachId) {
        const assignRes = await pool.query(
          `SELECT coach_id FROM coach_assignments WHERE player_id = $1 AND status = 'active' LIMIT 1`,
          [clientId]
        );
        if (assignRes.rows.length > 0) {
          finalCoachId = assignRes.rows[0].coach_id;
        }
      }
      
      // Fallback: If no coach is found at all, find first coach in system
      if (!finalCoachId) {
        const anyCoachRes = await pool.query(
          `SELECT id FROM users WHERE user_type = 'coach' LIMIT 1`
        );
        if (anyCoachRes.rows.length > 0) {
          finalCoachId = anyCoachRes.rows[0].id;
        }
      }

      if (!finalCoachId) {
        throw { statusCode: 400, message: 'Client does not have an active subscription and no coach could be identified to create one.' };
      }

      // Create a subscription if one doesn't exist
      const newSubRes = await pool.query(
        `INSERT INTO subscriptions (client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [clientId, finalCoachId, 'custom', 0.0, 90, new Date(), new Date(Date.now() + 90*24*60*60*1000), 'active']
      );
      // Also sync user table cache fields
      await pool.query(
        `UPDATE users SET subscription_status = 'active', subscription_start = CURRENT_TIMESTAMP, subscription_end = $1, subscription_cycle = 'custom', updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [new Date(Date.now() + 90*24*60*60*1000), clientId]
      );
      subscriptionId = newSubRes.rows[0].id;
    }
  }

  const weeklyStructure = weekly_days || null;

  // Insert workout plan
  const planResult = await pool.query(
    `INSERT INTO workout_plans (subscription_id, client_id, coach_id, cycle_name, cycle_duration_days, total_sessions, status, weekly_structure)
     VALUES ($1, $2, $3, $4, $5, $6, 'active', $7) RETURNING *`,
    [subscriptionId, clientId, coachId, cycleName, cycleDurationDays, totalSessions, weeklyStructure ? JSON.stringify(weeklyStructure) : null]
  );

  const plan = planResult.rows[0];

  // Update subscription reference
  try {
    await pool.query('UPDATE subscriptions SET workout_plan_id = $1 WHERE id = $2', [plan.id, subscriptionId]);
  } catch (e) {
    console.error('Failed to link subscription to workout plan', e);
  }

  const insertedExercises = [];
  if (Array.isArray(exercises) && exercises.length > 0) {
    for (const ex of exercises) {
      const exResult = await pool.query(
        `INSERT INTO workout_exercises (workout_plan_id, client_id, day_number, exercise_number, exercise_name, description_en, sets, reps, rest_seconds, video_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
        [plan.id, clientId, ex.day_number, ex.exercise_number, ex.exercise_name, ex.description_en || ex.notes || null, ex.sets, ex.reps, ex.rest_seconds, ex.video_url || null]
      );
      insertedExercises.push(exResult.rows[0]);
    }
  }

  return { plan, exercises: insertedExercises };
};

module.exports = {
  getClientWorkout,
  completeExercise,
  completeWorkoutSession,
  getWorkoutHistory,
  getWorkoutsForClient,
  createWorkoutForClient
};

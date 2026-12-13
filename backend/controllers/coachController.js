const pool = require('../config/database');

/**
 * Coach Controller
 * Handles all coach dashboard and player management operations
 */

/**
 * Get coach dashboard statistics
 */
exports.getDashboard = async (req, res) => {
  try {
    const coachId = req.user.id;

    // Get player count
    const playersResult = await pool.query(
      `SELECT COUNT(*) as total FROM coach_assignments 
       WHERE coach_id = $1 AND status = 'active'`,
      [coachId]
    );

    // Get players with active assignments
    const activeResult = await pool.query(
      `SELECT COUNT(*) as active FROM coach_assignments 
       WHERE coach_id = $1 AND status = 'active' AND workout_plan_id IS NOT NULL`,
      [coachId]
    );

    // Get recent activity
    const activityResult = await pool.query(
      `SELECT al.action, al.created_at, u.first_name, u.last_name
       FROM activity_logs al
       JOIN users u ON al.user_id = u.id
       WHERE al.user_id IN (
         SELECT player_id FROM coach_assignments WHERE coach_id = $1
       )
       ORDER BY al.created_at DESC
       LIMIT 10`,
      [coachId]
    );

    res.json({
      success: true,
      data: {
        totalPlayers: parseInt(playersResult.rows[0].total),
        playersWithPlans: parseInt(activeResult.rows[0].active),
        recentActivity: activityResult.rows
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
};

/**
 * Get all players assigned to this coach
 * Optional filters: status, search
 */
exports.getPlayers = async (req, res) => {
  try {
    const coachId = req.user.id;
    const { status = 'active', search } = req.query;

    let query = `
      SELECT 
        u.id, u.first_name, u.last_name, u.email, u.phone,
        u.assignment_status, u.created_at,
        ca.id as assignment_id, ca.status, ca.assigned_at,
        COUNT(DISTINCT ca.workout_plan_id) as has_workout,
        COUNT(DISTINCT ca.diet_plan_id) as has_diet
      FROM coach_assignments ca
      JOIN users u ON ca.player_id = u.id
      WHERE ca.coach_id = $1 AND ca.status = $2
    `;
    
    let params = [coachId, status];

    if (search) {
      query += ` AND (u.first_name LIKE $3 OR u.last_name LIKE $3 OR u.email LIKE $3)`;
      params.push(`%${search}%`);
    }

    query += ` GROUP BY u.id, ca.id ORDER BY u.first_name, u.last_name`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching players:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching players'
    });
  }
};

/**
 * Get specific player profile with assignment details
 */
exports.getPlayerProfile = async (req, res) => {
  try {
    const { playerId } = req.params;
    const coachId = req.user.id;

    // Verify coach has access
    const accessCheck = await pool.query(
      `SELECT ca.id FROM coach_assignments 
       WHERE coach_id = $1 AND player_id = $2 AND status = 'active'`,
      [coachId, playerId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Get player info
    const playerResult = await pool.query(
      `SELECT id, first_name, last_name, email, phone, gender, 
              assignment_status, created_at FROM users WHERE id = $1`,
      [playerId]
    );

    if (playerResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Player not found'
      });
    }

    // Get assigned plans
    const plansResult = await pool.query(
      `SELECT ca.id, ca.workout_plan_id, ca.diet_plan_id, 
              ca.assigned_at, ca.notes,
              wp.cycle_name as workout_name,
              dp.title_ar as diet_name
       FROM coach_assignments ca
       LEFT JOIN workout_plans wp ON ca.workout_plan_id = wp.id
       LEFT JOIN diet_plans dp ON ca.diet_plan_id = dp.id
       WHERE ca.coach_id = $1 AND ca.player_id = $2`,
      [coachId, playerId]
    );

    // Get latest weight
    const weightResult = await pool.query(
      `SELECT weight, body_fat_percentage, recorded_at 
       FROM weight_tracking 
       WHERE client_id = $1 
       ORDER BY recorded_at DESC 
       LIMIT 5`,
      [playerId]
    );

    // Get workout progress
    const progressResult = await pool.query(
      `SELECT COUNT(*) as completed_count FROM completed_workouts 
       WHERE client_id = $1`,
      [playerId]
    );

    res.json({
      success: true,
      data: {
        player: playerResult.rows[0],
        assignments: plansResult.rows,
        weightHistory: weightResult.rows,
        progress: progressResult.rows[0]
      }
    });
  } catch (error) {
    console.error('Error fetching player profile:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching player profile'
    });
  }
};

/**
 * Assign workout and/or diet plan to a player
 */
exports.assignPlan = async (req, res) => {
  try {
    const { playerId } = req.params;
    const { workoutPlanId, dietPlanId, notes } = req.body;
    const coachId = req.user.id;

    if (!workoutPlanId && !dietPlanId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one plan'
      });
    }

    // Get current assignment
    const assignmentResult = await pool.query(
      `SELECT id FROM coach_assignments 
       WHERE coach_id = $1 AND player_id = $2 AND status = 'active'`,
      [coachId, playerId]
    );

    if (assignmentResult.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'No active assignment found'
      });
    }

    const assignmentId = assignmentResult.rows[0].id;

    // Update assignment with plans
    const updateResult = await pool.query(
      `UPDATE coach_assignments 
       SET workout_plan_id = COALESCE($1, workout_plan_id),
           diet_plan_id = COALESCE($2, diet_plan_id),
           notes = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING *`,
      [workoutPlanId || null, dietPlanId || null, notes || null, assignmentId]
    );

    // Log activity
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, resource_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [coachId, 'assigned_plans', 'coach_assignment', assignmentId, 
       JSON.stringify({ workoutPlanId, dietPlanId, playerId })]
    );

    // Update player assignment status if not already assigned
    await pool.query(
      `UPDATE users 
       SET assignment_status = 'assigned'
       WHERE id = $1 AND assignment_status = 'unassigned'`,
      [playerId]
    );

    res.json({
      success: true,
      message: 'Plans assigned successfully',
      data: updateResult.rows[0]
    });
  } catch (error) {
    console.error('Error assigning plan:', error);
    res.status(500).json({
      success: false,
      message: 'Error assigning plan'
    });
  }
};

/**
 * Get player progress summary
 */
exports.getPlayerProgress = async (req, res) => {
  try {
    const { playerId } = req.params;
    const coachId = req.user.id;

    // Verify access
    const accessCheck = await pool.query(
      `SELECT id FROM coach_assignments 
       WHERE coach_id = $1 AND player_id = $2 AND status = 'active'`,
      [coachId, playerId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Weight progression
    const weightData = await pool.query(
      `SELECT weight, body_fat_percentage, recorded_at 
       FROM weight_tracking 
       WHERE client_id = $1 
       ORDER BY recorded_at DESC 
       LIMIT 30`,
      [playerId]
    );

    // Workout completion rate
    const workoutData = await pool.query(
      `SELECT 
         COUNT(DISTINCT DATE(cw.completed_at)) as workout_days,
         COUNT(cw.id) as total_exercises_completed
       FROM completed_workouts cw
       WHERE cw.client_id = $1 
       AND cw.completed_at >= CURRENT_DATE - INTERVAL 30 DAY`,
      [playerId]
    );

    res.json({
      success: true,
      data: {
        weightProgression: weightData.rows,
        workoutStats: workoutData.rows[0],
        period: '30 days'
      }
    });
  } catch (error) {
    console.error('Error fetching progress:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching progress'
    });
  }
};

/**
 * Update player notes
 */
exports.updatePlayerNotes = async (req, res) => {
  try {
    const { playerId } = req.params;
    const { notes } = req.body;
    const coachId = req.user.id;

    // Update assignment notes
    const result = await pool.query(
      `UPDATE coach_assignments 
       SET notes = $1, updated_at = CURRENT_TIMESTAMP
       WHERE coach_id = $2 AND player_id = $3 AND status = 'active'
       RETURNING *`,
      [notes, coachId, playerId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Assignment not found'
      });
    }

    res.json({
      success: true,
      message: 'Notes updated',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating notes:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating notes'
    });
  }
};

/**
 * Get client details for coach management view
 * Route: GET /api/coach/client/:id
 */
exports.getClientForCoach = async (req, res) => {
  try {
    const clientId = req.params.id;

    // Ensure client exists - select only available columns
    const userResult = await pool.query(
      `SELECT id, first_name, last_name, email, phone, created_at,
              gender, age, country, city, client_tags, ai_features_enabled, account_status
       FROM users WHERE id = $1`,
      [clientId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    // Latest subscription (if any)
    let subsResult = await pool.query(
      `SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    // Check if subscription has expired and update status if needed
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

    res.json({
      success: true,
      client: userResult.rows[0],
      subscription: subsResult.rows.length ? subsResult.rows[0] : null
    });
  } catch (error) {
    console.error('Error fetching client for coach:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};


/**
 * Update (create or modify) a client's subscription
 * Route: PUT /api/coach/client/:id/subscription
 */
exports.updateClientSubscription = async (req, res) => {
  try {
    const clientId = req.params.id;
    const coachId = req.user.id;
    const {
      start_date,
      end_date,
      cycle,
      status,
      subscriptionStatus, // backwards compatibility
      nutritionPlan,
      trainingGoals
    } = req.body;

    // Use 'status' or 'subscriptionStatus' (backwards compat)
    const finalStatus = status || subscriptionStatus;
    // Validate client exists
    const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [clientId]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    // Date validation and calculation
    const now = new Date();
    let start = start_date ? new Date(start_date) : null;
    let end = end_date ? new Date(end_date) : null;

    const cycleMap = {
      weekly: 7,
      monthly: 30,
      quarterly: 90
    };

    if (!start && end) {
      start = now;
    }

    if (start && !end && cycle) {
      const days = cycleMap[cycle.toLowerCase()] || null;
      if (!days) {
        return res.status(400).json({ success: false, message: 'Invalid cycle value' });
      }
      end = new Date(start);
      end.setDate(end.getDate() + days);
    }

    if (start && end && start.getTime() > end.getTime()) {
      return res.status(400).json({ success: false, message: 'Start date must be before end date' });
    }

    // Upsert subscription: if latest subscription exists, update it; otherwise create new
    const latestSubRes = await pool.query(
      `SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [clientId]
    );

    let subscriptionRecord = null;

    if (latestSubRes.rows.length > 0) {
      // Update existing subscription record
      const existing = latestSubRes.rows[0];
      const newStart = start || existing.start_date;
      const newEnd = end || existing.end_date;
      const newStatus = finalStatus || existing.status;
      const newPlanType = cycle || existing.plan_type;

      const updateResult = await pool.query(
        `UPDATE subscriptions SET start_date = $1, end_date = $2, plan_type = $3, updated_at = CURRENT_TIMESTAMP, status = $4
         WHERE id = $5 RETURNING *`,
        [newStart, newEnd, newPlanType, newStatus, existing.id]
      );

      subscriptionRecord = updateResult.rows[0];
    } else {
      // Insert new subscription
      const planType = cycle || 'custom';
      const statusToUse = finalStatus || 'active';
      const startToUse = start || now;
      const endToUse = end || (() => { const d = new Date(startToUse); d.setDate(d.getDate() + (cycleMap[planType] || 30)); return d; })();

      const insertResult = await pool.query(
        `INSERT INTO subscriptions (client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [clientId, coachId, planType, 0.0, Math.ceil((endToUse - startToUse) / (1000 * 60 * 60 * 24)), startToUse, endToUse, statusToUse]
      );

      subscriptionRecord = insertResult.rows[0];
    }

    // Update users table cache fields (non-destructive)
    await pool.query(
      `UPDATE users SET subscription_start = $1, subscription_end = $2, subscription_cycle = $3, nutrition_plan = $4, training_goals = $5, subscription_status = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7`,
      [subscriptionRecord.start_date, subscriptionRecord.end_date, cycle || subscriptionRecord.plan_type, nutritionPlan || null, trainingGoals || null, finalStatus || subscriptionRecord.status, clientId]
    );

    // Return updated client
    const updatedUser = await pool.query(
      `SELECT id, first_name, last_name, email, phone, created_at, subscription_start, subscription_end, subscription_cycle, nutrition_plan, training_goals, subscription_status
       FROM users WHERE id = $1`,
      [clientId]
    );

    // Log activity
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, resource_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [coachId, 'update_subscription', 'subscription', subscriptionRecord.id, JSON.stringify({ clientId, subscriptionId: subscriptionRecord.id })]
    );

    res.json({ success: true, client: updatedUser.rows[0], subscription: subscriptionRecord });

  } catch (error) {
    console.error('[COACH] Error updating client subscription:', error.message, error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};


exports.createWorkoutForClient = async (req, res) => {
  try {
    const clientId = req.params.id;
    const coachId = req.user.id;
    const { cycle_name, cycle_duration_days, total_sessions, exercises, weekly_days, days } = req.body;
    // Validate client exists
    const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [clientId]);
    if (userCheck.rows.length === 0) return res.status(404).json({ success: false, message: 'Client not found' });

    // Get or create subscription (don't require coach_id match for this coach)
    let subscription = null;
    const subRes = await pool.query('SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1', [clientId]);
    
    if (subRes.rows.length > 0) {
      subscription = subRes.rows[0];
    } else {
      // Create a subscription if one doesn't exist
      const newSubRes = await pool.query(
        `INSERT INTO subscriptions (client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [clientId, coachId, 'custom', 0.0, 90, new Date(), new Date(Date.now() + 90*24*60*60*1000), 'active']
      );
      subscription = newSubRes.rows[0];
    }

    const weeklyStructure = weekly_days || null;

    // Insert workout plan with EXPLICIT client_id and status='active'
    const wpRes = await pool.query(
      `INSERT INTO workout_plans (subscription_id, client_id, coach_id, cycle_name, cycle_duration_days, total_sessions, status, weekly_structure)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [subscription.id, clientId, coachId, cycle_name || 'Workout Plan', cycle_duration_days || null, total_sessions || null, 'active', weeklyStructure ? JSON.stringify(weeklyStructure) : null]
    );

    const workoutPlan = wpRes.rows[0];
    // Update subscription to reference this workout plan
    try {
      await pool.query(`UPDATE subscriptions SET workout_plan_id = $1 WHERE id = $2`, [workoutPlan.id, subscription.id]);
    } catch (e) {
    }

    // Insert exercises
    let insertedExercises = [];
    const WEEKDAY_MAP = { Sunday:0, Monday:1, Tuesday:2, Wednesday:3, Thursday:4, Friday:5, Saturday:6 };

    // Helper to parse sets/reps - handles strings like "8-10", "4", etc
    const parseSetsReps = (val) => {
      if (!val) return null;
      const str = String(val).trim();
      if (str.includes('-')) {
        const firstNum = parseInt(str.split('-')[0]);
        return isNaN(firstNum) ? null : firstNum;
      }
      const num = parseInt(str);
      return isNaN(num) ? null : num;
    };

    if (Array.isArray(days) && days.length) {
      // Structured format: days array with exercisesForDay or exercises (weekly UI)
      for (let dayIdx = 0; dayIdx < days.length; dayIdx++) {
        const dayObj = days[dayIdx];
        const exList = Array.isArray(dayObj.exercisesForDay)
          ? dayObj.exercisesForDay
          : Array.isArray(dayObj.exercises)
            ? dayObj.exercises
            : [];
        // attempt to map provided day name to weekday index (0=Sunday)
        let numericDay = dayIdx;
        if (dayObj.day && typeof dayObj.day === 'string') {
          const map = { Sunday:0, Monday:1, Tuesday:2, Wednesday:3, Thursday:4, Friday:5, Saturday:6 };
          if (map[dayObj.day] != null) numericDay = map[dayObj.day];
        }
        
        for (let i = 0; i < exList.length; i++) {
          const ex = exList[i];
          const r = await pool.query(
            `INSERT INTO workout_exercises (workout_plan_id, client_id, day_number, exercise_number, exercise_name, description_en, sets, reps, rest_seconds, video_url)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
            [workoutPlan.id, clientId, numericDay, i+1, ex.name || ex.exercise_name || 'Unnamed', null, parseSetsReps(ex.sets), parseSetsReps(ex.reps), null, ex.video_url || null]
          );
          insertedExercises.push(r.rows[0]);
        }
      }
    } else if (Array.isArray(exercises) && exercises.length) {
      // Flat format: exercises array with day_number
      for (const ex of exercises) {
        const dayNumber = ex.day_number || 0;
        const r = await pool.query(
          `INSERT INTO workout_exercises (workout_plan_id, client_id, day_number, exercise_number, exercise_name, description_en, sets, reps, rest_seconds, video_url)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
          [workoutPlan.id, clientId, dayNumber, ex.exercise_number || 1, ex.name || ex.exercise_name || 'Unnamed', null, parseSetsReps(ex.sets), parseSetsReps(ex.reps), null, ex.video_url || null]
        );
        insertedExercises.push(r.rows[0]);
      }
    }
    // Update assignment if it exists
    const assignmentRes = await pool.query(
      `SELECT id FROM coach_assignments WHERE coach_id = $1 AND player_id = $2 AND status = 'active' LIMIT 1`,
      [coachId, clientId]
    );
    if (assignmentRes.rows.length) {
      await pool.query(`UPDATE coach_assignments SET workout_plan_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [workoutPlan.id, assignmentRes.rows[0].id]);
    }

    // Log activity
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, resource_id, details) VALUES ($1,$2,$3,$4,$5)`,
      [coachId, 'created_workout_plan', 'workout_plan', workoutPlan.id, JSON.stringify({ clientId, subscriptionId: subscription.id })]
    );

    res.status(201).json({ success: true, plan: { ...workoutPlan, client_id: clientId, status: 'active' }, exercises: insertedExercises });
  } catch (error) {
    console.error('[COACH] Error creating workout plan:', error.message, error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};


/**
 * Upload workout video file and return accessible URL
 * Route: POST /api/coach/client/:id/upload-workout-video
 * (legacy behaviour; kept for backwards compatibility)
 */
exports.uploadWorkoutVideo = async (req, res) => {
  try {
    const coachId = req.user.id;
    const clientId = req.params.id;

    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });

    const fs = require('fs');
    const path = require('path');
    // store under /uploads/videos to align with new spec
    const uploadsDir = path.join(__dirname, '..', '..', 'uploads', 'videos');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const originalName = req.file.originalname || 'video';
    const ext = path.extname(originalName) || '.mp4';
    const safeName = `${Date.now()}-${Math.round(Math.random()*10000)}${ext}`;
    const destPath = path.join(uploadsDir, safeName);

    // Move from tmp to final location
    fs.renameSync(req.file.path, destPath);

    // construct full URL for client benefit
    const publicUrl = `${req.protocol}://${req.get('host')}/uploads/videos/${safeName}`;

    // Log upload
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, details) VALUES ($1,$2,$3,$4)`,
      [coachId, 'uploaded_workout_video', 'upload', JSON.stringify({ clientId, file: publicUrl })]
    );

    res.json({ success: true, url: publicUrl });
  } catch (error) {
    console.error('Error uploading workout video:', error);
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
};


/**
 * Upload generic video file with metadata and update workout_exercises
 * Route: POST /api/coach/upload-video
 * Expected form fields: clientId, day (weekday name), exerciseName
 */
exports.uploadVideo = async (req, res) => {
  try {
    const coachId = req.user.id;
    const { clientId, day, exerciseName, exerciseId } = req.body;

    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    if (!clientId) {
      return res.status(400).json({ success: false, message: 'Missing metadata (clientId)' });
    }

    const fs = require('fs');
    const path = require('path');
    const uploadsDir = path.join(__dirname, '..', '..', 'uploads', 'videos');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const originalName = req.file.originalname || 'video';
    const ext = path.extname(originalName) || '.mp4';
    const safeName = `${Date.now()}-${Math.round(Math.random()*10000)}${ext}`;
    const destPath = path.join(uploadsDir, safeName);
    fs.renameSync(req.file.path, destPath);

    const publicUrl = `${req.protocol}://${req.get('host')}/uploads/videos/${safeName}`;

    // if exerciseId provided, update that row directly
    if (exerciseId) {
      try {
        await pool.query(
          `UPDATE workout_exercises SET video_url = $1 WHERE id = $2 AND client_id = $3 RETURNING *`,
          [publicUrl, exerciseId, clientId]
        );
      } catch (e) {
        console.warn('Failed to update exercise by id:', e);
      }
    } else if (day && exerciseName) {
      // attempt to update existing exercise row with this url using day/name matching
      const WEEKDAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      const dayIndex = WEEKDAY_NAMES.indexOf(day);
      if (dayIndex >= 0) {
        try {
          const result = await pool.query(
            `UPDATE workout_exercises SET video_url = $1
             WHERE client_id = $2 AND day_number = $3 AND exercise_name LIKE $4
             RETURNING *`,
            [publicUrl, clientId, dayIndex, exerciseName]
          );
          // if no rows updated, we silently continue; coach may need to save workout for this exercise first
        } catch (e) {
          console.warn('Failed to update exercise video_url by day/name:', e);
        }
      }
    }

    // log activity
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, details) VALUES ($1,$2,$3,$4)`,
      [coachId, 'uploaded_video', 'upload', JSON.stringify({ clientId, day, exerciseName, exerciseId, file: publicUrl })]
    );

    res.json({ success: true, url: publicUrl });
  } catch (error) {
    console.error('Error uploading video:', error);
    res.status(500).json({ success: false, message: 'Upload failed' });
  }
};

/**
 * Get workouts for a client (coach view)
 */
exports.getWorkoutsForClient = async (req, res) => {
  try {
    const clientId = req.params.id;
    const coachId = req.user.id;

    // Find assignment
    const assignRes = await pool.query('SELECT * FROM coach_assignments WHERE player_id = $1 AND coach_id = $2 AND status = $3 LIMIT 1', [clientId, coachId, 'active']);
    if (assignRes.rows.length === 0) return res.status(404).json({ success: false, message: 'No active assignment found' });
    const assignment = assignRes.rows[0];
    if (!assignment.workout_plan_id) return res.json({ success: true, workouts: [] });

    const planRes = await pool.query('SELECT * FROM workout_plans WHERE id = $1', [assignment.workout_plan_id]);
    if (planRes.rows.length === 0) return res.status(404).json({ success: false, message: 'Workout plan not found' });
    const plan = planRes.rows[0];

    const exercisesRes = await pool.query('SELECT * FROM workout_exercises WHERE workout_plan_id = $1 ORDER BY day_number, exercise_number', [plan.id]);

    // Build structured days
    const WEEKDAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const schedule = {};
    for (const name of WEEKDAY_NAMES) schedule[name] = [];

    for (const ex of exercisesRes.rows) {
      const dayName = WEEKDAY_NAMES[ex.day_number] || 'Sunday';
      schedule[dayName].push({ id: ex.id, exercise_name: ex.exercise_name, sets: ex.sets, reps: ex.reps, rest_seconds: ex.rest_seconds, notes: ex.description_en, video_url: ex.video_url });
    }

    let weeklyDays = [];
    try { weeklyDays = plan.weekly_structure ? (typeof plan.weekly_structure === 'string' ? JSON.parse(plan.weekly_structure) : plan.weekly_structure) : []; } catch(e) { weeklyDays = []; }

    const restDays = WEEKDAY_NAMES.filter(n => !weeklyDays.includes(n));

    res.json({ success: true, plan: { id: plan.id, cycle_name: plan.cycle_name, cycle_duration_days: plan.cycle_duration_days, total_sessions: plan.total_sessions, weekly_days: weeklyDays, schedule, rest_days: restDays } });
  } catch (err) {
    console.error('Error fetching client workouts:', err);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Create diet plan for a client and attach meals
 * Route: POST /api/coach/client/:id/diet
 */
exports.createDietForClient = async (req, res) => {
  try {
    const clientId = req.params.id;
    const coachId = req.user.id;
    const { title, title_ar, description_ar, total_calories, carbs_percentage, protein_percentage, fat_percentage, meals } = req.body;
    // Validate client exists
    const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [clientId]);
    if (userCheck.rows.length === 0) return res.status(404).json({ success: false, message: 'Client not found' });

    // Get or create subscription
    let subscription = null;
    const subRes = await pool.query('SELECT * FROM subscriptions WHERE client_id = $1 ORDER BY created_at DESC LIMIT 1', [clientId]);
    
    if (subRes.rows.length > 0) {
      subscription = subRes.rows[0];
    } else {
      // Create a subscription if one doesn't exist
      const newSubRes = await pool.query(
        `INSERT INTO subscriptions (client_id, coach_id, plan_type, price, duration_days, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [clientId, coachId, 'custom', 0.0, 90, new Date(), new Date(Date.now() + 90*24*60*60*1000), 'active']
      );
      subscription = newSubRes.rows[0];
    }

    // Insert diet plan with EXPLICIT client_id and status='active'
    const totalCaloriesParsed = total_calories ? parseInt(String(total_calories).trim()) : null;
    const dpRes = await pool.query(
      `INSERT INTO diet_plans (subscription_id, client_id, coach_id, title_ar, description_ar, total_calories, carbs_percentage, protein_percentage, fat_percentage, number_of_meals, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [subscription.id, clientId, coachId, title_ar || title || 'خطة غذائية', description_ar || null, isNaN(totalCaloriesParsed) ? null : totalCaloriesParsed, carbs_percentage || null, protein_percentage || null, fat_percentage || null, Array.isArray(meals) ? meals.length : 0, 'active']
    );

    const dietPlan = dpRes.rows[0];
    // Update subscription to reference this diet plan
    try {
      await pool.query(`UPDATE subscriptions SET diet_plan_id = $1 WHERE id = $2`, [dietPlan.id, subscription.id]);
    } catch (e) {
    }

    // Insert meals
    let insertedMeals = [];
    if (Array.isArray(meals) && meals.length) {
      for (let mealIdx = 0; mealIdx < meals.length; mealIdx++) {
        const m = meals[mealIdx];
        // Parse calories - convert string to int if needed
        const caloriesParsed = m.calories ? parseInt(String(m.calories).trim()) : null;
        const r = await pool.query(
          `INSERT INTO diet_meals (diet_plan_id, client_id, meal_number, meal_name_ar, description_ar, ingredients_ar, calories)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [dietPlan.id, clientId, mealIdx + 1, m.name || m.meal_name_ar || `وجبة ${mealIdx + 1}`, m.description || m.description_ar || null, m.ingredients || m.ingredients_ar || null, isNaN(caloriesParsed) ? null : caloriesParsed]
        );
        insertedMeals.push(r.rows[0]);
      }
    }
    // Update assignment if it exists
    const assignmentRes = await pool.query(
      `SELECT id FROM coach_assignments WHERE coach_id = $1 AND player_id = $2 AND status = 'active' LIMIT 1`,
      [coachId, clientId]
    );
    if (assignmentRes.rows.length) {
      await pool.query(`UPDATE coach_assignments SET diet_plan_id = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [dietPlan.id, assignmentRes.rows[0].id]);
    }

    // Log activity
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, resource_type, resource_id, details)
       VALUES ($1,$2,$3,$4,$5)`,
      [coachId, 'created_diet_plan', 'diet_plan', dietPlan.id, JSON.stringify({ clientId, subscriptionId: subscription.id })]
    );

    res.status(201).json({ success: true, plan: { ...dietPlan, client_id: clientId, status: 'active' }, meals: insertedMeals });
  } catch (error) {
    console.error('[COACH] Error creating diet plan:', error.message, error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

/**
 * Update general client profile details, status, tags, and AI features
 * Route: PUT /api/coach/clients/:clientId/details
 */
exports.updateClientDetails = async (req, res) => {
  try {
    const { clientId } = req.params;
    const {
      first_name,
      last_name,
      phone,
      gender,
      age,
      country,
      city,
      client_tags,
      ai_features_enabled,
      account_status
    } = req.body;

    // Check if client exists
    const userCheck = await pool.query('SELECT id, email FROM users WHERE id = $1', [clientId]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    const currentClient = userCheck.rows[0];

    const result = await pool.query(
      `UPDATE users SET 
        first_name = $1, 
        last_name = $2, 
        phone = $3, 
        gender = $4, 
        age = $5, 
        country = $6, 
        city = $7, 
        client_tags = $8, 
        ai_features_enabled = $9, 
        account_status = $10,
        name = $11,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $12
       RETURNING id, email, first_name, last_name, phone, gender, age, country, city, client_tags, ai_features_enabled, account_status`,
      [
        first_name,
        last_name,
        phone,
        gender,
        age ? parseInt(age) : null,
        country,
        city,
        client_tags || '',
        ai_features_enabled !== false,
        account_status || 'pending',
        `${first_name} ${last_name}`,
        clientId
      ]
    );

    const updatedUser = result.rows[0];

    // Optionally send email when status changes to 'active' (approval)
    if (account_status === 'active') {
      try {
        const { sendEmail } = require('../services/emailService');
        await sendEmail(
          updatedUser.email, 
          'Your Account Approved - Fitness Coaching', 
          `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px;">
              <h2 style="color: #10b981; margin-bottom: 10px;">Congratulations!</h2>
              <p>Your account has been reviewed and approved by the coach.</p>
              <p>You can now log in to the platform and start your fitness journey.</p>
              <br/>
              <a href="${process.env.FRONTEND_URL || 'http://localhost:5000'}/login" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Log In Now</a>
            </div>
          `
        );
      } catch (emailErr) {
        console.warn('⚠️ Non-blocking email sending error:', emailErr.message);
      }
    }

    res.json({ success: true, message: 'Client details updated successfully', client: updatedUser });
  } catch (error) {
    console.error('Error updating client details:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};


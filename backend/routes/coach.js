const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { 
  authMiddleware, 
  coachMiddleware, 
  checkCoachPlayerAccess 
} = require('../middleware/roleAuth');
const coachController = require('../controllers/coachController');

/**
 * Coach Routes - Protected by authMiddleware + coachMiddleware
 * All routes require authenticated user with 'coach' role
 * Pattern: /api/coach/*
 */

// Dashboard
router.get('/dashboard', authMiddleware, coachMiddleware, coachController.getDashboard);

// Player Management
router.get('/players', authMiddleware, coachMiddleware, coachController.getPlayers);
router.get('/players/:playerId', authMiddleware, coachMiddleware, checkCoachPlayerAccess, coachController.getPlayerProfile);

// Assign Plans
router.post('/players/:playerId/assign-plan', authMiddleware, coachMiddleware, checkCoachPlayerAccess, coachController.assignPlan);

// Player Progress
router.get('/players/:playerId/progress', authMiddleware, coachMiddleware, checkCoachPlayerAccess, coachController.getPlayerProgress);

// Update Player Notes
router.put('/players/:playerId', authMiddleware, coachMiddleware, checkCoachPlayerAccess, coachController.updatePlayerNotes);

// Legacy routes - Keep for backward compatibility but use new controller
// Get all coach clients - Returns ALL signed-up users (clients)
router.get('/clients', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const requesterId = req.user && (req.user.id || req.userId) ? (req.user.id || req.userId) : null;

    // Return all users with user_type = 'client' including their subscription status
    const sql = `SELECT u.id, u.email, u.username, u.first_name, u.last_name, u.phone, u.user_type,
                  u.created_at, u.account_status, u.gender, u.age, u.country, u.city, u.client_tags, u.ai_features_enabled,
                  COALESCE(s.status, 'not_subscribed') as subscription_status,
                  s.end_date as subscription_expiry,
                  (SELECT weight FROM weight_tracking WHERE client_id = u.id ORDER BY created_at DESC LIMIT 1) as current_weight,
                  (SELECT MAX(created_at) FROM activity_logs WHERE user_id = u.id) as last_activity
                 FROM users u
                 LEFT JOIN subscriptions s ON u.id = s.client_id 
                   AND s.id = (SELECT id FROM subscriptions WHERE client_id = u.id ORDER BY created_at DESC LIMIT 1)
                 WHERE u.user_type = 'client'
                 ORDER BY u.created_at DESC`;

    const result = await pool.query(sql);
    res.json({ success: true, clients: result.rows });
  } catch (error) {
    console.error('Get clients error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update client status (approve/reject/block/unblock)
router.put('/clients/:clientId/status', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const { clientId } = req.params;
    const { status } = req.body;

    const validStatuses = ['active', 'rejected', 'blocked', 'pending'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }

    const result = await pool.query(
      'UPDATE users SET account_status = $1 WHERE id = $2 RETURNING id, email, name, account_status',
      [status, clientId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    const updatedUser = result.rows[0];

    // Optionally send email when approved
    if (status === 'active') {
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
              <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/login" style="background-color: #10b981; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Log In Now</a>
            </div>
          `
        );
      } catch (emailErr) {
        console.warn('⚠️ Non-blocking email sending error:', emailErr.message);
      }
    }

    res.json({ success: true, message: `Client status successfully updated to ${status}`, user: updatedUser });
  } catch (error) {
    console.error('Update client status error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Update client details completely (profile info, tags, AI permissions, and status)
router.put('/clients/:clientId/details', [authMiddleware, coachMiddleware], coachController.updateClientDetails);

// Delete client account completely
router.delete('/clients/:clientId', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const { clientId } = req.params;

    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 RETURNING id',
      [clientId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    res.json({ success: true, message: 'Client account successfully deleted' });
  } catch (error) {
    console.error('Delete client error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get specific client profile
router.get('/clients/:clientId', [authMiddleware, coachMiddleware], async (req, res) => {
  try {
    const { clientId } = req.params;

    // Captain (coachMiddleware) may view any client's profile — no ownership check
    const userResult = await pool.query(
      'SELECT * FROM users WHERE id = $1',
      [clientId]
    );

    // Return all subscriptions for this client (no coach filter)
    const subscriptionResult = await pool.query(
      'SELECT * FROM subscriptions WHERE client_id = $1',
      [clientId]
    );

    const weightHistoryResult = await pool.query(
      'SELECT * FROM weight_tracking WHERE client_id = $1 ORDER BY recorded_at DESC LIMIT 30',
      [clientId]
    );

    res.json({
      success: true,
      user: userResult.rows[0],
      subscriptions: subscriptionResult.rows,
      weight_history: weightHistoryResult.rows
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// NEW: Get single client (management view)
router.get('/client/:id', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], coachController.getClientForCoach);

// NEW: Update (create/modify) client subscription
router.put('/client/:id/subscription', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], coachController.updateClientSubscription);

// Update subscription (independent save)
router.post('/client/:id/subscription', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], coachController.updateClientSubscription);

// Create workout plan for a client (with exercises)
router.post('/client/:id/workout', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], coachController.createWorkoutForClient);

// Create diet plan for a client (with meals)
router.post('/client/:id/diet', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], coachController.createDietForClient);

// Upload workout video (multipart/form-data -> 'video')
const multer = require('multer');
const upload = multer({ dest: 'uploads/tmp/' });
// legacy route - keeps previous behavior (stores under /uploads/workouts)
router.post('/client/:id/upload-workout-video', [authMiddleware, coachMiddleware, checkCoachPlayerAccess, upload.single('video')], coachController.uploadWorkoutVideo);

// New generic video upload endpoint with metadata (clientId, day, exerciseName)
// Request body must include fields clientId, day (e.g. 'Monday'), exerciseName
// Server will save file under /uploads/videos and update workout_exercises accordingly
router.post('/upload-video', [authMiddleware, coachMiddleware, upload.single('video')], coachController.uploadVideo);

// Get workout plan(s) for a client (coach view)
router.get('/client/:id/workouts', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], coachController.getWorkoutsForClient);

// Update exercise with video URL
router.put('/client/:clientId/exercise/:exerciseId/video', [authMiddleware, coachMiddleware, checkCoachPlayerAccess], async (req, res) => {
  try {
    const { clientId, exerciseId } = req.params;
    const { video_url } = req.body;

    if (!video_url) {
      return res.status(400).json({ success: false, message: 'Video URL is required' });
    }

    const result = await pool.query(
      `UPDATE workout_exercises SET video_url = $1 WHERE id = $2 AND client_id = $3 RETURNING *`,
      [video_url, exerciseId, clientId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Exercise not found' });
    }

    res.json({ success: true, exercise: result.rows[0] });
  } catch (error) {
    console.error('Update exercise video error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Add weight entry
router.post('/weight', authMiddleware, async (req, res) => {
  try {
    const { client_id, weight, body_fat_percentage, muscles_percentage, water_percentage, notes } = req.body;

    // If a coach (captain) is adding weight, skip subscription relationship verification
    const isCoach = req.user.role === 'coach';
    if (!isCoach && parseInt(client_id, 10) !== req.user.id) {
      // Client can only add their own weight
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }
    // weight_tracking.coach_id must reference the coach, never the client
    const coachId = isCoach
      ? req.user.id
      : (await pool.query("SELECT id FROM users WHERE role = 'coach' ORDER BY id LIMIT 1")).rows[0]?.id;

    const result = await pool.query(
      `INSERT INTO weight_tracking (client_id, coach_id, weight, body_fat_percentage, muscles_percentage, water_percentage, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [client_id, coachId, weight, body_fat_percentage, muscles_percentage, water_percentage, notes]
    );

    res.status(201).json({ success: true, weight_entry: result.rows[0] });
  } catch (error) {
    console.error('Add weight error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Get weight history
router.get('/weight/:clientId', authMiddleware, async (req, res) => {
  try {
    const { clientId } = req.params;

    // Verify access
    if (req.user.role !== 'coach' && req.user.id !== parseInt(clientId, 10)) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const result = await pool.query(
      'SELECT * FROM weight_tracking WHERE client_id = $1 ORDER BY recorded_at DESC',
      [clientId]
    );

    res.json({ success: true, weight_history: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// Delete coach account (including all associated data)
router.delete('/delete-account', authMiddleware, coachMiddleware, async (req, res) => {
  try {
    const coachId = req.user.id || req.userId;
    const { email } = req.body;

    // Verify email matches
    const userResult = await pool.query('SELECT email FROM users WHERE id = $1', [coachId]);
    if (!userResult.rows[0] || userResult.rows[0].email !== email) {
      return res.status(400).json({ success: false, message: 'Email does not match your account' });
    }

    // Delete account and cascade delete related data
    // 1. Delete workout plans (exercises cascade)
    await pool.query(`
      DELETE FROM workout_plans
      WHERE coach_id = $1
    `, [coachId]);

    // 2. Delete diet plans
    await pool.query(`
      DELETE FROM diet_plans 
      WHERE coach_id = $1
    `, [coachId]);

    // 3. Delete subscriptions created/managed by coach
    await pool.query(`
      DELETE FROM subscriptions 
      WHERE coach_id = $1
    `, [coachId]);

    // 4. Delete activity logs
    await pool.query(`
      DELETE FROM activity_logs 
      WHERE user_id = $1
    `, [coachId]);

    // 5. Delete user account
    await pool.query(`
      DELETE FROM users 
      WHERE id = $1
    `, [coachId]);

    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;

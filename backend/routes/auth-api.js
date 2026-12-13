const express = require('express');
const { signOnboardingToken } = require('../middleware/onboardingAuth');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const { body, validationResult } = require('express-validator');
const { sendEmail, sendVerificationEmail } = require('../services/emailService');
const crypto = require('crypto');
const { IS_DEVELOPMENT } = require('../config/env');
const jwt = require('jsonwebtoken');

// ============ REGISTER =============
// POST /api/auth/register
// Request: { firstName, lastName, email, password }
// Response: { success, message, user }
// Normalize incoming form field names so frontend snake_case payloads work
function normalizeRegisterBody(req, res, next) {
  try {
    // map snake_case to camelCase expected by validators and code
    if (req.body) {
      if (req.body.first_name && !req.body.firstName) req.body.firstName = req.body.first_name;
      if (req.body.last_name && !req.body.lastName) req.body.lastName = req.body.last_name;
      if (req.body.username && !req.body.username) req.body.username = req.body.username;
    }
  } catch (e) {
    // ignore normalization errors and continue to validation
    console.error('Normalization middleware error', e && e.message);
  }
  next();
}
router.post('/register', [
  normalizeRegisterBody,
  body('email').isEmail().normalizeEmail(),
  body('firstName').trim().isLength({ min: 1, max: 100 }),
  body('lastName').trim().isLength({ min: 1, max: 100 }),
  body('password').isLength({ min: 8 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Please fill in all required fields correctly',
        errors: errors.array().map(e => e.msg)
      });
    }

    // Accept either camelCase or snake_case from frontend
    const email = req.body.email;
    const firstName = req.body.firstName || req.body.first_name;
    const lastName = req.body.lastName || req.body.last_name;
    const password = req.body.password;

    // 1. Check if user exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Email already registered. Please log in or use a different email.'
      });
    }

    // 2. Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // 3. Development Mode Bypass: Skip email verification
    const isEmailVerified = true; // No verification needed anymore
    const accountStatus = 'pending'; // Register as pending for coach approval

    // 4. Create user in DB with all new fields
    const fullName = `${firstName} ${lastName}`;
    const result = await pool.query(
      `INSERT INTO users (
        name, username, email, first_name, last_name, password_hash, 
        email_verified, account_status, phone, gender, age, country, city, user_type
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'client')
       RETURNING id, email, first_name, last_name`,
      [
        fullName,
        req.body.username || email,
        email,
        firstName,
        lastName,
        passwordHash,
        isEmailVerified,
        accountStatus,
        req.body.phone || null,
        req.body.gender || null,
        req.body.age ? parseInt(req.body.age) : null,
        req.body.country || null,
        req.body.city || null
      ]
    );

    const user = result.rows[0];

    // 5. Create notification for the coach
    try {
      const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
      const coachRes = await pool.query(
        `SELECT id FROM users WHERE user_type = 'coach' OR email = $1 LIMIT 1`,
        [CAPTAIN_EMAIL]
      );
      if (coachRes.rows.length > 0) {
        const coachId = coachRes.rows[0].id;
        const notificationService = require('../services/notificationService');
        await notificationService.createNotification({
          userId: coachId,
          type: 'client_registration',
          titleEn: 'New Client Approval Pending',
          titleAr: 'طلب تسجيل عميل جديد معلق',
          messageEn: `New client registration waiting for approval: ${fullName} (${email})`,
          messageAr: `تسجيل عميل جديد في انتظار الموافقة: ${fullName} (${email})`
        });
      }
    } catch (notifErr) {
      console.error('⚠️ Failed to create coach registration notification:', notifErr.message);
    }

    const responseBody = {
      success: true,
      message: 'Your account has been created successfully. Your coach will review and activate your account shortly.',
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        isVerified: true,
        email_verified: true,
        account_status: accountStatus
      },
      // limited token: onboarding questionnaire + payment only (see middleware/onboardingAuth.js)
      onboardingToken: signOnboardingToken(user)
    };
    res.status(201).json(responseBody);
  } catch (error) {
    console.error('❌ Register error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed. Please try again later.',
      error: error.message
    });
  }
});

// ============ VERIFY EMAIL =============
// GET /api/auth/verify?token=...
// Response: JSON with success/error message
router.get('/verify', async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Verification token required'
      });
    }

    // Find user with this token
    const result = await pool.query(
      'SELECT id, email, email_token_expires_at FROM users WHERE email_verification_token = $1 AND email_verified = false',
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification token'
      });
    }

    const user = result.rows[0];

    // Check if token expired
    if (new Date() > new Date(user.email_token_expires_at)) {
      return res.status(400).json({
        success: false,
        message: 'Verification token has expired. Please register again to get a new token.'
      });
    }

    // Mark email as verified
    await pool.query(
      'UPDATE users SET email_verified = true, email_verification_token = NULL, email_token_expires_at = NULL WHERE id = $1',
      [user.id]
    );
    // Return JSON success; frontend will handle redirect to login page
    res.json({
      success: true,
      message: 'Email verified successfully. Please log in with your credentials.'
    });
  } catch (error) {
    console.error('❌ Verify error:', error);
    res.status(500).json({
      success: false,
      message: 'Verification failed. Please try again.'
    });
  }
});

// ============ LOGIN =============
// POST /api/auth/login
// Request: { email, password }
// Response: { success, message, user }
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').exists()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
        errors: errors.array().map(e => e.msg)
      });
    }

    const { email, password } = req.body;

    // Find user
    const result = await pool.query(
      'SELECT id, password_hash, first_name, last_name, email_verified, account_status FROM users WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const user = result.rows[0];

    // Compare passwords
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Determine role: only the designated captain account gets 'coach' role
    const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    const assignedRole = (String(email || '').toLowerCase() === CAPTAIN_EMAIL) ? 'coach' : 'client';

    // Check client account approval status
    if (assignedRole !== 'coach') {
      if (user.account_status === 'pending') {
        return res.status(403).json({
          success: false,
          code: 'account_pending',
          onboardingToken: signOnboardingToken(user),
          message: 'Your account has not been activated yet. Please wait until your coach approves your account.'
        });
      }
      if (user.account_status === 'blocked') {
        return res.status(403).json({
          success: false,
          message: 'Your account has been blocked. Please contact your coach.'
        });
      }
      if (user.account_status === 'rejected') {
        return res.status(403).json({
          success: false,
          message: 'Your registration request has been rejected. Please contact your coach.'
        });
      }
      if (user.account_status !== 'active') {
        return res.status(403).json({
          success: false,
          message: 'Your account has not been activated yet. Please wait until your coach approves your account.'
        });
      }
    }

    // Create session
    req.session.userId = user.id;
    req.session.email = email;
    req.session.firstName = user.first_name;
    req.session.lastName = user.last_name;

    // Generate JWT token including resolved role and email
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET not configured. Please set JWT_SECRET environment variable.');
    }

    const jwtToken = jwt.sign(
      {
        id: user.id,
        email: email,
        role: assignedRole
      },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.json({
      success: true,
      message: 'Login successful',
      token: jwtToken,
      role: assignedRole,
      user: {
        id: user.id,
        email: email,
        first_name: user.first_name,
        last_name: user.last_name,
        email_verified: user.email_verified,
        account_status: user.account_status
      }
    });
  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed. Please try again later.',
      error: error.message
    });
  }
});

// ============ LOGOUT =============
// POST /api/auth/logout
// Response: { success, message }
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        success: false,
        message: 'Logout failed'
      });
    }
    res.json({
      success: true,
      message: 'Logged out successfully'
    });
  });
});

// ============ CURRENT USER =============
// GET /api/auth/me
// Response: { success, user } or { success: false }
router.get('/me', (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'Not authenticated'
    });
  }

  const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
  const assignedRole = (String(req.session.email || '').toLowerCase() === CAPTAIN_EMAIL) ? 'coach' : 'client';

  let jwtToken = null;
  if (process.env.JWT_SECRET) {
    try {
      jwtToken = jwt.sign(
        {
          id: req.session.userId,
          email: req.session.email,
          role: assignedRole
        },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
      );
    } catch (e) {
      console.warn('Failed to sign JWT in /me route:', e.message);
    }
  }

  res.json({
    success: true,
    token: jwtToken,
    role: assignedRole,
    user: {
      id: req.session.userId,
      email: req.session.email,
      first_name: req.session.firstName,
      last_name: req.session.lastName,
      role: assignedRole,
      user_type: assignedRole
    }
  });
});

module.exports = router;

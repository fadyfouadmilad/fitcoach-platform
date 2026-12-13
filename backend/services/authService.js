const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');
const { sendVerificationEmail } = require('./emailService');
const { IS_DEVELOPMENT } = require('../config/env');

const getCaptainEmail = () => (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();

const registerUser = async ({ firstName, lastName, email, username, password, phone, gender, age, country, city }) => {
  // 1. Check if user exists
  const existingUser = await pool.query(
    'SELECT id FROM users WHERE email = $1',
    [email]
  );

  if (existingUser.rows.length > 0) {
    throw { statusCode: 409, message: 'Email already registered. Please log in or use a different email.' };
  }

  // 2. Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // 3. Create user in DB as pending approval
  const isEmailVerified = true;
  const accountStatus = 'pending';
  const fullName = `${firstName} ${lastName}`;
  const result = await pool.query(
    `INSERT INTO users (
      name, username, email, first_name, last_name, password_hash, 
      email_verified, account_status, phone, gender, age, country, city, user_type
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'client')
     RETURNING id, email, first_name, last_name`,
    [
      fullName,
      username || email,
      email,
      firstName,
      lastName,
      passwordHash,
      isEmailVerified,
      accountStatus,
      phone || null,
      gender || null,
      age ? parseInt(age) : null,
      country || null,
      city || null
    ]
  );

  const user = result.rows[0];

  // 4. Notify coach of new registration
  try {
    const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    const coachRes = await pool.query(
      `SELECT id FROM users WHERE user_type = 'coach' OR email = $1 LIMIT 1`,
      [CAPTAIN_EMAIL]
    );
    if (coachRes.rows.length > 0) {
      const coachId = coachRes.rows[0].id;
      const notificationService = require('./notificationService');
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
    console.error('⚠️ Failed to create coach registration notification in authService:', notifErr.message);
  }

  return {
    id: user.id,
    email: user.email,
    first_name: user.first_name,
    last_name: user.last_name,
    email_verified: isEmailVerified,
    account_status: accountStatus
  };
};

const loginUser = async (email, password) => {
  // Find user
  const result = await pool.query(
    'SELECT id, password_hash, first_name, last_name, email_verified, account_status FROM users WHERE email = $1',
    [email]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 401, message: 'Invalid email or password' };
  }

  const user = result.rows[0];

  // Compare passwords
  const isValid = await bcrypt.compare(password, user.password_hash);
  if (!isValid) {
    throw { statusCode: 401, message: 'Invalid email or password' };
  }

  // Determine role: coach (captain) or client
  const captainEmail = getCaptainEmail();
  const assignedRole = (String(email || '').toLowerCase() === captainEmail) ? 'coach' : 'client';

  // Check client account approval status
  if (assignedRole !== 'coach') {
    if (user.account_status === 'pending') {
      throw { statusCode: 403, code: 'account_pending', onboardingToken: require('../middleware/onboardingAuth').signOnboardingToken(user), message: 'Your account has been created successfully. Your coach will review and activate your account shortly.' };
    }
    if (user.account_status === 'blocked') {
      throw { statusCode: 403, message: 'Your account has been blocked. Please contact your coach.' };
    }
    if (user.account_status === 'rejected') {
      throw { statusCode: 403, message: 'Your registration request has been rejected by the coach.' };
    }
    if (user.account_status !== 'active') {
      throw { statusCode: 403, message: 'Your account is not active. Please wait for coach approval.' };
    }
  }

  // Generate JWT token
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET not configured.');
  }

  const token = jwt.sign(
    {
      id: user.id,
      email: email,
      role: assignedRole
    },
    process.env.JWT_SECRET,
    { expiresIn: '24h' } // 24 hours for mobile friendliness
  );

  return {
    token,
    role: assignedRole,
    user: {
      id: user.id,
      email: email,
      first_name: user.first_name,
      last_name: user.last_name,
      email_verified: user.email_verified,
      account_status: user.account_status
    }
  };
};

const verifyUserEmail = async (token) => {
  const result = await pool.query(
    'SELECT id, email, email_token_expires_at FROM users WHERE email_verification_token = $1 AND email_verified = false',
    [token]
  );

  if (result.rows.length === 0) {
    throw { statusCode: 400, message: 'Invalid or expired verification token' };
  }

  const user = result.rows[0];

  if (new Date() > new Date(user.email_token_expires_at)) {
    throw { statusCode: 400, message: 'Verification token has expired. Please register again.' };
  }

  await pool.query(
    'UPDATE users SET email_verified = true, email_verification_token = NULL, email_token_expires_at = NULL WHERE id = $1',
    [user.id]
  );

  return { email: user.email };
};

const getUserProfile = async (userId) => {
  const result = await pool.query(
    'SELECT id, email, first_name, last_name, email_verified, account_status FROM users WHERE id = $1',
    [userId]
  );
  if (result.rows.length === 0) {
    throw { statusCode: 404, message: 'User not found' };
  }
  return result.rows[0];
};

module.exports = {
  registerUser,
  loginUser,
  verifyUserEmail,
  getUserProfile,
  getCaptainEmail
};

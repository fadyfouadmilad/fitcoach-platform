const crypto = require('crypto');
const bcrypt = require('bcryptjs');

// Generate a secure random token
const generateSecureToken = (length = 32) => {
  return crypto.randomBytes(length).toString('hex');
};

// Generate a verification token with expiration
const generateVerificationToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  return {
    token,
    expiresAt
  };
};

// Generate a password reset token with expiration
const generatePasswordResetToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  return {
    token,
    expiresAt
  };
};

// Hash password using bcrypt
const hashPassword = async (password) => {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
};

// Verify password against hash
const verifyPassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};

// Hash OTP for storage using bcrypt
const hashOTP = async (otp) => {
  const saltRounds = 10;
  return await bcrypt.hash(otp, saltRounds);
};

// Verify OTP against hash
const verifyOTP = async (otp, hash) => {
  return await bcrypt.compare(otp, hash);
};

// Generate JWT token
const generateJWT = (payload, expiresIn = '7d') => {
  const jwt = require('jsonwebtoken');
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
};

// Verify JWT token
const verifyJWT = (token) => {
  const jwt = require('jsonwebtoken');
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};

// Generate session ID
const generateSessionId = () => {
  return crypto.randomUUID();
};

module.exports = {
  generateSecureToken,
  generateVerificationToken,
  generatePasswordResetToken,
  hashPassword,
  verifyPassword,
  hashOTP,
  verifyOTP,
  generateJWT,
  verifyJWT,
  generateSessionId
};
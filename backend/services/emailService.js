const nodemailer = require('nodemailer');
const { IS_DEVELOPMENT } = require('../config/env');

// Development Mode: Log emails to console instead of sending
const isDevelopment = IS_DEVELOPMENT;

// Use SMTP credentials from environment variables (required for production)
let transporter = null;

if (!isDevelopment) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.example.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: (process.env.SMTP_SECURE === 'true') || false,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

const sendEmail = async (to, subject, html) => {
  try {
    // Development Mode: Log email instead of sending
    if (isDevelopment) {
      console.log(`[DEBUG/TEST] Sending email to: ${to}\nSubject: ${subject}\nHTML Content:\n${html}\n-------------------`);
      // Return success so signup continues normally
      return { success: true, messageId: `dev-${Date.now()}`, isDevelopment: true };
    }

    // Production Mode: Send via SMTP
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
      console.error('⚠️ SMTP credentials not fully configured in .env');
      return { success: false };
    }

    const info = await transporter.sendMail({
      from: process.env.SENDER_EMAIL || 'noreply@fitness-platform.com',
      to,
      subject,
      html
    });
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error('❌ Email send error:', err && err.message);
    throw err;
  }
};

// Keep legacy functions for compatibility
const sendVerificationEmail = async (email, verificationToken) => {
  const backend = process.env.BACKEND_URL || 'http://localhost:5000';
  const verificationUrl = `${backend}/api/auth/verify?token=${verificationToken}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333;">Welcome to Fitness Coaching!</h2>
      <p>Please verify your email by clicking the button below:</p>
      <a href="${verificationUrl}" style="background-color: #4CAF50; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Verify Email</a>
      <p style="color: #999; font-size: 12px;">This link expires in 24 hours.</p>
    </div>
  `;
  
  // Development mode: Log the verification token for testing
  if (isDevelopment) {
    console.log(`[DEBUG/TEST] Verification URL for ${email} is: ${verificationUrl}`);
    console.log(`[DEBUG/TEST] Verification token for ${email} is: ${verificationToken}`);
  }
  
  return sendEmail(email, 'Verify Your Email - Fitness Coaching', html);
};

// Send password reset email
const sendPasswordResetEmail = async (email, resetToken) => {
  const backend = process.env.BACKEND_URL || 'http://localhost:5000';
  const resetUrl = `${backend}/reset-password?token=${resetToken}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333;">Password Reset Request</h2>
      <p>Click the button below to reset your password:</p>
      <a href="${resetUrl}" style="background-color: #2196F3; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Reset Password</a>
      <p style="color: #999; font-size: 12px;">This link expires in 1 hour.</p>
    </div>
  `;
  
  // Development mode: Log the reset token for testing
  if (isDevelopment) {
    console.log(`[DEBUG/TEST] Reset Password URL for ${email} is: ${resetUrl}`);
    console.log(`[DEBUG/TEST] Reset token for ${email} is: ${resetToken}`);
  }
  
  return sendEmail(email, 'Reset Your Password - Fitness Coaching', html);
};

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail
};
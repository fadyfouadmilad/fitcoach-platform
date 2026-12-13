const express = require('express');
const router = express.Router();
const passport = require('passport');
const jwt = require('jsonwebtoken');
const pool = require('../config/database');

// Initiate Google OAuth
router.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

// Callback route
router.get('/auth/google/callback', passport.authenticate('google', { failureRedirect: '/login.html?error=google' }), async (req, res) => {
  try {
    // req.user is populated by passport (see passport-google config)
    const user = req.user;
    if (!user) return res.redirect('/login');

    // Create session (mirror existing login flow)
    req.session.userId = user.id;
    req.session.email = user.email;
    req.session.firstName = user.first_name || '';
    req.session.lastName = user.last_name || '';

    // Determine role: prefer DB user_type, fallback to CAPTAIN_EMAIL
    const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    let assignedRole = 'client';
    if (user.user_type && String(user.user_type).toLowerCase() === 'coach') assignedRole = 'coach';
    else if (String(user.email || '').toLowerCase() === CAPTAIN_EMAIL) assignedRole = 'coach';

    // Enforce account approval check for clients
    if (assignedRole !== 'coach' && user.account_status !== 'active') {
      if (req.logout) {
        req.logout(() => {});
      }
      if (req.session) {
        req.session.destroy(() => {});
      }
      if ((user.account_status || 'pending') === 'pending') {
        const { signOnboardingToken } = require('../middleware/onboardingAuth');
        return res.redirect(`/auth?status=pending&onboarding=${encodeURIComponent(signOnboardingToken(user))}`);
      }
      return res.redirect(`/auth?status=${user.account_status || 'pending'}`);
    }

    // Issue JWT token as other login does
    if (!process.env.JWT_SECRET) console.warn('JWT_SECRET not set; google login will proceed without JWT');
    let jwtToken = null;
    try {
      if (process.env.JWT_SECRET) {
        jwtToken = jwt.sign({ id: user.id, email: user.email, role: assignedRole }, process.env.JWT_SECRET, { expiresIn: '1h' });
      }
    } catch (e) { /* ignore token failure */ }

    // Redirect to frontend Auth component with credentials in query parameters
    const userPayload = {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name
    };
    return res.redirect(`/auth?token=${jwtToken || ''}&role=${assignedRole}&user=${encodeURIComponent(JSON.stringify(userPayload))}`);
  } catch (err) {
    console.error('Google callback error', err);
    return res.redirect('/login?error=google');
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const passport = require('passport');
const jwt = require('jsonwebtoken');

// Initiate Facebook OAuth
router.get('/auth/facebook', passport.authenticate('facebook', { scope: ['email'] }));

// Callback
router.get('/auth/facebook/callback', passport.authenticate('facebook', { failureRedirect: '/login.html?error=facebook' }), async (req, res) => {
  try {
    const user = req.user;
    if (!user) return res.redirect('/login');

    req.session.userId = user.id;
    req.session.email = user.email;
    req.session.firstName = user.first_name || '';
    req.session.lastName = user.last_name || '';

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

    let jwtToken = '';
    if (process.env.JWT_SECRET) {
      try {
        jwtToken = jwt.sign({ id: user.id, email: user.email, role: assignedRole }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.cookie('auth_token', jwtToken, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });
      } catch (e) { /* ignore */ }
    }

    const userPayload = {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name
    };
    return res.redirect(`/auth?token=${jwtToken}&role=${assignedRole}&user=${encodeURIComponent(JSON.stringify(userPayload))}`);
  } catch (err) {
    console.error('Facebook callback error', err);
    return res.redirect('/login?error=facebook');
  }
});

module.exports = router;

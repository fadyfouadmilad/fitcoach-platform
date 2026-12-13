const FacebookStrategy = require('passport-facebook').Strategy;
const pool = require('./database');

module.exports = function(passport) {
  // If FACEBOOK credentials are not provided, skip initializing the strategy
  if (!process.env.FACEBOOK_CLIENT_ID || !process.env.FACEBOOK_CLIENT_SECRET) {
    console.warn('FACEBOOK_CLIENT_ID or FACEBOOK_CLIENT_SECRET not set — skipping Facebook strategy');
    return;
  }

  passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_CLIENT_ID,
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
    callbackURL: process.env.FACEBOOK_CALLBACK_URL || '/auth/facebook/callback',
    profileFields: ['id', 'displayName', 'emails']
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const email = (profile.emails && profile.emails[0] && profile.emails[0].value) || null;
      const displayName = profile.displayName || '';
      let firstName = '';
      let lastName = '';
      if (displayName) {
        const parts = displayName.split(' ');
        firstName = parts[0];
        lastName = parts.slice(1).join(' ');
      }

      if (!email) return done(new Error('No email found in Facebook profile'));

      // Check if user exists
      const existing = await pool.query('SELECT id, email, first_name, last_name, user_type, account_status FROM users WHERE email = $1', [email]);
      let user;
      if (existing.rows.length > 0) {
        user = existing.rows[0];
      } else {
        const username = email;
        const fullName = `${firstName} ${lastName}`.trim() || displayName;
        const insert = await pool.query(
          `INSERT INTO users (name, username, email, first_name, last_name, password_hash, user_type, account_status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id, email, first_name, last_name, user_type, account_status`,
          [fullName, username, email, firstName, lastName, null, 'client', 'pending']
        );
        user = insert.rows[0];
      }

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }));

  // serialize/deserialize kept in passport-google.js; if not present here, passport will use existing
};

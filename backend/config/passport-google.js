const GoogleStrategy = require('passport-google-oauth20').Strategy;
const pool = require('./database');

module.exports = function(passport) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const email = (profile.emails && profile.emails[0] && profile.emails[0].value) || null;
      const firstName = (profile.name && profile.name.givenName) || (profile.displayName && profile.displayName.split(' ')[0]) || '';
      const lastName = (profile.name && profile.name.familyName) || (profile.displayName && profile.displayName.split(' ').slice(1).join(' ')) || '';

      if (!email) return done(new Error('No email found in Google profile'));

      // Check if user exists
      const existing = await pool.query('SELECT id, email, first_name, last_name, user_type, account_status FROM users WHERE email = $1', [email]);
      let user;
      if (existing.rows.length > 0) {
        user = existing.rows[0];
      } else {
        // Create new client user with NULL password
        const username = email;
        const fullName = `${firstName} ${lastName}`.trim();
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

  passport.serializeUser((user, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id, done) => {
    try {
      const res = await pool.query('SELECT id, email, first_name, last_name, user_type, account_status FROM users WHERE id = $1', [id]);
      if (res.rows.length === 0) return done(null, false);
      return done(null, res.rows[0]);
    } catch (err) {
      return done(err);
    }
  });
};

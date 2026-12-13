const jwt = require('jsonwebtoken');
const pool = require('../config/database');

/**
 * Lets a client who is still waiting for approval reach the onboarding
 * endpoints (intake form + payment). Accepts a normal session token or the
 * short-lived onboarding token issued at login/registration, but only for
 * clients whose account is pending or active. Blocked/rejected accounts and
 * the coach are refused.
 */
const onboardingAuth = async (req, res, next) => {
  try {
    // An explicit Bearer token (e.g. the onboarding token) wins over a leftover session cookie
    const header = req.headers.authorization;
    let token = header && header.startsWith('Bearer ') ? header.substring(7) : null;
    if (!token) token = req.cookies?.auth_token;
    if (!token) return res.status(401).json({ success: false, message: 'No authentication token provided' });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const r = await pool.query('SELECT id, email, account_status, first_name, last_name FROM users WHERE id = $1', [decoded.id]);
    const user = r.rows[0];
    if (!user) return res.status(401).json({ success: false, message: 'User account not found' });
    if (decoded.role === 'coach') return res.status(403).json({ success: false, message: 'Clients only' });
    if (!['pending', 'active'].includes(user.account_status)) {
      return res.status(403).json({ success: false, message: `Your account is ${user.account_status}.`, account_status: user.account_status });
    }
    req.user = { id: user.id, email: user.email, role: 'client', scope: decoded.scope || 'full' };
    req.accountStatus = user.account_status;
    next();
  } catch (e) {
    res.status(401).json({ success: false, message: 'Invalid authentication token' });
  }
};

const signOnboardingToken = (user) =>
  jwt.sign({ id: user.id, email: user.email, role: 'client', scope: 'onboarding' }, process.env.JWT_SECRET, { expiresIn: '2d' });

module.exports = { onboardingAuth, signOnboardingToken };

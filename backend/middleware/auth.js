const jwt = require('jsonwebtoken');
const pool = require('../config/database');

// Enhanced auth middleware with session validation
const authMiddleware = async (req, res, next) => {
  try {
    // Check for JWT in HttpOnly cookie first
    let token = req.cookies?.auth_token;

    // Fallback to Authorization header for API compatibility
    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'No authentication token provided' });
    }

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.scope === 'onboarding') {
      return res.status(403).json({ success: false, message: 'Complete onboarding first', code: 'onboarding_only' });
    }
    req.user = decoded;

    // Enforce account status check in database
    const userRes = await pool.query('SELECT account_status, email FROM users WHERE id = $1', [decoded.id]);
    if (userRes.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'User account not found' });
    }
    
    const dbUser = userRes.rows[0];
    const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    const isCoach = (String(dbUser.email || '').toLowerCase() === CAPTAIN_EMAIL);

    if (!isCoach && dbUser.account_status !== 'active') {
      return res.status(403).json({ 
        success: false, 
        message: `Your account is ${dbUser.account_status || 'pending'}. Access denied.`,
        account_status: dbUser.account_status 
      });
    }

    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);
    res.clearCookie('auth_token');
    res.status(401).json({ success: false, message: 'Invalid authentication token' });
  }
};

const coachMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== 'coach') {
    return res.status(403).json({ success: false, message: 'Unauthorized: Coach access required' });
  }
  next();
};

const clientMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== 'client') {
    return res.status(403).json({ success: false, message: 'Unauthorized: Client access required' });
  }
  next();
};

module.exports = { authMiddleware, coachMiddleware, clientMiddleware };

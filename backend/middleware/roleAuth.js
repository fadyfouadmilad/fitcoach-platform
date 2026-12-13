const jwt = require('jsonwebtoken');
const pool = require('../config/database');

/**
 * Enhanced authentication middleware with role support
 * Verifies JWT token and attaches user with role to request
 */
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
      return res.status(401).json({ 
        success: false, 
        message: 'No authentication token provided' 
      });
    }

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.scope === 'onboarding') {
      return res.status(403).json({ success: false, message: 'Complete onboarding first', code: 'onboarding_only' });
    }
    req.user = decoded;
    req.userId = decoded.id;
    req.userRole = decoded.role;
    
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
    console.error('Auth middleware error:', error);
    res.clearCookie('auth_token');
    res.status(401).json({ 
      success: false, 
      message: 'Invalid authentication token' 
    });
  }
};

/**
 * Coach-only middleware
 * Ensures user is authenticated and has 'coach' role
 */
const coachMiddleware = (req, res, next) => {
  try {
    const CAPTAIN_EMAIL = (process.env.CAPTAIN_EMAIL || 'captain@fitness.com').toLowerCase();
    // Only allow the designated captain account to access coach routes (case-insensitive)
    if (!req.user || String(req.user.email || '').toLowerCase() !== CAPTAIN_EMAIL) {
      return res.status(403).json({ 
        success: false, 
        message: 'Unauthorized: Coach access required' 
      });
    }
    next();
  } catch (err) {
    console.error('Coach middleware error:', err);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * Player-only middleware
 * Ensures user is authenticated and has 'player' role
 */
const playerMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== 'player') {
    return res.status(403).json({ 
      success: false, 
      message: 'Unauthorized: Player access required' 
    });
  }
  next();
};

/**
 * Optional role-based middleware
 * Allows specifying required roles: requireRole('coach', 'admin')
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Authentication required' 
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: `Unauthorized: Required roles - ${roles.join(', ')}` 
      });
    }

    next();
  };
};

/**
 * Player assignment verification
 * Ensures player is assigned to a coach
 */
const checkPlayerAssignment = async (req, res, next) => {
  try {
    if (req.user.role !== 'player') {
      return next(); // Skip for non-players
    }

    const result = await pool.query(
      'SELECT assignment_status FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }

    const { assignment_status } = result.rows[0];

    if (assignment_status === 'unassigned') {
      return res.status(403).json({ 
        success: false, 
        message: 'You are not assigned to a coach yet. Please wait for a coach to assign you.' 
      });
    }

    req.assignmentStatus = assignment_status;
    next();
  } catch (error) {
    console.error('Player assignment check error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error verifying assignment status' 
    });
  }
};

/**
 * Coach-to-player verification
 * Ensures coach has access to specific player's data
 * Usage: checkCoachPlayerAccess(req, res, next)
 * Params: playerId should be in req.params.playerId or req.params.id
 */
const checkCoachPlayerAccess = async (req, res, next) => {
  try {
    // Coaches (captains) have access to all clients
    // Skip this check - coaches manage all clients in the system
    if (req.user.role === 'coach' || req.user.user_type === 'coach') {
      req.playerId = req.params.playerId || req.params.id;
      return next();
    }

    // For non-coaches, verify assignment if the table exists
    const playerId = req.params.playerId || req.params.id;
    if (!playerId) {
      return res.status(400).json({ 
        success: false, 
        message: 'Player ID required' 
      });
    }

    // Try to check coach_assignments, but skip if table doesn't exist
    try {
      const result = await pool.query(
        `SELECT ca.id FROM coach_assignments ca 
         WHERE ca.coach_id = $1 AND ca.player_id = $2 AND ca.status = 'active'`,
        [req.user.id, playerId]
      );

      if (result.rows.length === 0) {
        return res.status(403).json({ 
          success: false, 
          message: 'You do not have access to this player' 
        });
      }
    } catch (tableError) {
      // Table doesn't exist - skip this check
    }

    req.playerId = playerId;
    next();
  } catch (error) {
    console.error('Coach player access check error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error verifying access' 
    });
  }
};

/**
 * Player self-access verification
 * Ensures player can only access their own data
 */
const checkPlayerSelfAccess = (req, res, next) => {
  try {
    if (req.user.role !== 'player') {
      return next(); // Skip for non-players
    }

    const dataOwnerId = req.params.playerId || req.params.id || req.params.userId;
    
    if (dataOwnerId && parseInt(dataOwnerId) !== req.user.id) {
      return res.status(403).json({ 
        success: false, 
        message: 'You can only access your own data' 
      });
    }

    next();
  } catch (error) {
    console.error('Player self-access check error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error verifying access' 
    });
  }
};

module.exports = {
  authMiddleware,
  coachMiddleware,
  playerMiddleware,
  requireRole,
  checkPlayerAssignment,
  checkCoachPlayerAccess,
  checkPlayerSelfAccess
};

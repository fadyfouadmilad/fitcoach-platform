const authService = require('../services/authService');
const { sendSuccess, sendError } = require('../utils/response');

const register = async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      firstName,
      lastName,
      email,
      username,
      password,
      phone,
      gender,
      age,
      country,
      city
    } = req.body;

    const user = await authService.registerUser({
      firstName: firstName || first_name,
      lastName: lastName || last_name,
      email,
      username,
      password,
      phone,
      gender,
      age,
      country,
      city
    });
    const onboardingToken = user?.id ? require('../middleware/onboardingAuth').signOnboardingToken(user) : undefined;
    return sendSuccess(res, { ...user, onboardingToken }, 'Registration successful', 201);
  } catch (error) {
    console.error('Controller register error:', error);
    return sendError(res, error.message || 'Registration failed', error.statusCode || 500);
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const data = await authService.loginUser(email, password);

    // Set cookie for web compatibility
    res.cookie('auth_token', data.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });

    // Save session variables for flask/express fallback compatibility
    req.session.userId = data.user.id;
    req.session.email = data.user.email;
    req.session.firstName = data.user.first_name;
    req.session.lastName = data.user.last_name;

    return sendSuccess(res, data, 'Login successful');
  } catch (error) {
    if (error.onboardingToken) {
      // pending account: limited token for the onboarding questionnaire and payment
      return res.status(403).json({ success: false, code: error.code, message: error.message, onboardingToken: error.onboardingToken, data: null });
    }
    console.error('Controller login error:', error);
    return sendError(res, error.message || 'Login failed', error.statusCode || 401);
  }
};

const logout = (req, res) => {
  res.clearCookie('auth_token');
  req.session.destroy((err) => {
    if (err) {
      return sendError(res, 'Logout session clearing failed', 500);
    }
    return sendSuccess(res, null, 'Logged out successfully');
  });
};

const me = async (req, res) => {
  try {
    const userId = req.user?.id || req.session?.userId;
    if (!userId) {
      return sendError(res, 'Not authenticated', 401);
    }

    const user = await authService.getUserProfile(userId);
    const captainEmail = authService.getCaptainEmail();
    const role = (String(user.email || '').toLowerCase() === captainEmail) ? 'coach' : 'client';

    return sendSuccess(res, { user, role }, 'Current user profile retrieved');
  } catch (error) {
    return sendError(res, error.message || 'Failed to get profile', error.statusCode || 500);
  }
};

const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    const result = await authService.verifyUserEmail(token);
    return sendSuccess(res, result, 'Email verified successfully');
  } catch (error) {
    return sendError(res, error.message || 'Verification failed', error.statusCode || 400);
  }
};

module.exports = {
  register,
  login,
  logout,
  me,
  verifyEmail
};

const progressService = require('../services/progressService');
const { sendSuccess, sendError } = require('../utils/response');

const getWeightHistory = async (req, res) => {
  try {
    const { clientId } = req.params;
    const data = await progressService.getWeightHistory(clientId);
    return sendSuccess(res, data, 'Weight history retrieved successfully');
  } catch (error) {
    console.error('Controller getWeightHistory error:', error);
    return sendError(res, 'Failed to retrieve weight history', 500);
  }
};

const logWeight = async (req, res) => {
  try {
    const clientId = req.user.id;
    const { 
      coachId, coach_id,
      weight, 
      bodyFat, body_fat_percentage,
      muscles, muscles_percentage,
      water, water_percentage,
      notes 
    } = req.body;

    const data = await progressService.logWeight({
      clientId,
      coachId: coachId || coach_id,
      weight: parseFloat(weight),
      bodyFat: bodyFat !== undefined ? parseFloat(bodyFat) : (body_fat_percentage !== undefined ? parseFloat(body_fat_percentage) : null),
      muscles: muscles !== undefined ? parseFloat(muscles) : (muscles_percentage !== undefined ? parseFloat(muscles_percentage) : null),
      water: water !== undefined ? parseFloat(water) : (water_percentage !== undefined ? parseFloat(water_percentage) : null),
      notes
    });

    return sendSuccess(res, data, 'Weight logged successfully', 201);
  } catch (error) {
    console.error('Controller logWeight error:', error);
    return sendError(res, error.message || 'Failed to log weight', error.statusCode || 500);
  }
};

const getMyOverview = async (req, res) => {
  try {
    const data = await progressService.getClientOverview(req.user.id);
    return sendSuccess(res, data, 'Overview retrieved successfully');
  } catch (error) {
    console.error('Controller getMyOverview error:', error);
    return sendError(res, 'Failed to load overview', 500);
  }
};

const getClientProfile = async (req, res) => {
  try {
    const { clientId } = req.params;
    const user = await progressService.getClientProfile(clientId);
    return sendSuccess(res, user, 'Client profile retrieved successfully');
  } catch (error) {
    console.error('Controller getClientProfile error:', error);
    return sendError(res, error.message || 'Failed to retrieve profile', error.statusCode || 500);
  }
};

const updateClientProfile = async (req, res) => {
  try {
    const { clientId } = req.params;
    const { first_name, last_name, phone, facebook_profile } = req.body;

    const user = await progressService.updateClientProfile(clientId, {
      first_name,
      last_name,
      phone,
      facebook_profile
    });

    return sendSuccess(res, user, 'Client profile updated successfully');
  } catch (error) {
    console.error('Controller updateClientProfile error:', error);
    return sendError(res, error.message || 'Failed to update profile', error.statusCode || 500);
  }
};

const getClientsList = async (req, res) => {
  try {
    const data = await progressService.getClientsList();
    return sendSuccess(res, data, 'Clients list retrieved successfully');
  } catch (error) {
    console.error('Controller getClientsList error:', error);
    return sendError(res, 'Failed to retrieve clients list', 500);
  }
};

const getClientDetails = async (req, res) => {
  try {
    const { clientId } = req.params;
    const data = await progressService.getClientDetails(clientId);
    return sendSuccess(res, data, 'Client details retrieved successfully');
  } catch (error) {
    console.error('Controller getClientDetails error:', error);
    return sendError(res, error.message || 'Failed to retrieve client details', error.statusCode || 500);
  }
};

const deactivateCoachAccount = async (req, res) => {
  try {
    const coachId = req.user.id || req.userId;
    const { email } = req.body;
    await progressService.deactivateCoachAccount(coachId, email);
    return sendSuccess(res, null, 'Coach account deactivated successfully');
  } catch (error) {
    console.error('Controller deactivateCoachAccount error:', error);
    return sendError(res, error.message || 'Failed to deactivate account', error.statusCode || 500);
  }
};

module.exports = {
  getWeightHistory,
  getMyOverview,
  logWeight,
  getClientProfile,
  updateClientProfile,
  getClientsList,
  getClientDetails,
  deactivateCoachAccount
};
